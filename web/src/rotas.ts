/**
 * Resolução centralizada de rotas do painel.
 *
 * Garante que todos os redirecionamentos internos ("Voltar ao mapa", "Convênios",
 * "Tomada de Contas", "Prestação de Contas", "Visão Geral", menu lateral e links de detalhe)
 * funcionem tanto na raiz (`/`) quanto quando o painel é montado sob um prefixo de subcaminho
 * (por exemplo `/gioconvenios/*` no ecossistema GIO).
 */

export type ChaveRota =
  | 'raiz'
  | 'municipios'
  | 'convenios'
  | 'prestacaoContas'
  | 'tomadaContas'
  | 'convenio'
  | 'cargas'
  | 'login'

const CAMINHO_BASE: Record<ChaveRota, string> = {
  raiz: '/',
  municipios: '/municipios',
  convenios: '/convenios',
  prestacaoContas: '/prestacao-de-contas',
  tomadaContas: '/tomada-de-contas',
  convenio: '/convenio',
  cargas: '/cargas',
  login: '/login',
}

const ROTULO_ROTA: Record<ChaveRota, string> = {
  raiz: 'Visão Geral',
  municipios: 'Municípios',
  convenios: 'Convênios',
  prestacaoContas: 'Prestação de Contas',
  tomadaContas: 'Tomada de Contas',
  convenio: 'Convênios',
  cargas: 'Cargas',
  login: 'Convênios',
}

const REGEX_PREFIXO_ANTES_DE_SEGMENTO =
  /^(\/[^/]+)\/(municipios|convenios|prestacao-de-contas|tomada-de-contas|convenio|cargas|login)(?:\/|$)/

function normalizarPrefixo(prefixo: string | undefined): string {
  if (!prefixo) return ''
  const limpo = prefixo.trim().replace(/\/+$/, '')
  if (!limpo || limpo === '/') return ''
  return limpo.startsWith('/') ? limpo : `/${limpo}`
}

/** Prefixo explícito definido via variável de ambiente (ou teste). */
export function prefixoExplicito(): string {
  const env = import.meta.env as Record<string, string | undefined>
  if (import.meta.env.VITEST && env.VITE_CONVENIOS_PREFIXO_TESTE !== undefined) {
    return normalizarPrefixo(env.VITE_CONVENIOS_PREFIXO_TESTE)
  }
  return normalizarPrefixo(env.VITE_CONVENIOS_PREFIXO)
}

/**
 * Extrai o prefixo ativo a partir da `pathname` atual
 * (ex.: `/gioconvenios/convenio` → `/gioconvenios`; `/convenio` → `''`).
 */
export function extrairPrefixo(pathname?: string): string {
  const explicito = prefixoExplicito()
  if (explicito) return explicito
  if (!pathname) return ''

  const normalizada = pathname.replace(/\/+$/, '') || '/'
  if (normalizada === '/gioconvenios' || normalizada.startsWith('/gioconvenios/')) {
    return '/gioconvenios'
  }
  const match = normalizada.match(REGEX_PREFIXO_ANTES_DE_SEGMENTO)
  return match ? match[1] : ''
}

/** Monta o caminho absoluto de uma tela preservando o prefixo ativo. */
export function rota(chave: ChaveRota, pathnameAtual?: string): string {
  const prefixo = extrairPrefixo(pathnameAtual)
  if (chave === 'raiz') return prefixo || '/'
  return `${prefixo}${CAMINHO_BASE[chave]}`
}

/** Mapa de rotas resolvidas para a `pathname` atual. */
export function rotas(pathnameAtual?: string) {
  return {
    raiz: rota('raiz', pathnameAtual),
    municipios: rota('municipios', pathnameAtual),
    convenios: rota('convenios', pathnameAtual),
    prestacaoContas: rota('prestacaoContas', pathnameAtual),
    tomadaContas: rota('tomadaContas', pathnameAtual),
    convenio: rota('convenio', pathnameAtual),
    cargas: rota('cargas', pathnameAtual),
    login: rota('login', pathnameAtual),
  } as const
}

/**
 * Verifica se a `pathname` informada corresponde à tela alvo,
 * funcionando tanto na raiz (`/convenios`) quanto sob prefixo (`/gioconvenios/convenios`).
 */
export function ehRota(pathname: string, chave: ChaveRota): boolean {
  const normalizada = pathname.replace(/\/+$/, '') || '/'
  const prefixo = extrairPrefixo(normalizada)
  const relativa =
    prefixo && normalizada.startsWith(prefixo) ? normalizada.slice(prefixo.length) || '/' : normalizada
  return relativa === CAMINHO_BASE[chave]
}

/**
 * Resolve e valida uma rota de origem (vinda de `state` ou `?origem=`),
 * preservando o prefixo ativo e evitando redirecionamentos para rotas inexistentes.
 */
export function resolverRotaRetorno(
  origem: string | null | undefined,
  pathnameAtual: string,
  padrao: ChaveRota = 'convenios',
): { chave: ChaveRota; caminho: string; rotulo: string } {
  let chave: ChaveRota = padrao
  if (origem) {
    const limpa = origem.trim()
    if (limpa === 'mapa') {
      chave = 'municipios'
    } else {
      const comBarra = limpa.startsWith('/') ? limpa : `/${limpa}`
      const semBarraFinal = comBarra.replace(/\/+$/, '') || '/'
      const prefixoOrigem = extrairPrefixo(semBarraFinal)
      const relativa =
        prefixoOrigem && semBarraFinal.startsWith(prefixoOrigem)
          ? semBarraFinal.slice(prefixoOrigem.length) || '/'
          : semBarraFinal

      if (relativa === '/') chave = 'raiz'
      else if (relativa === '/municipios') chave = 'municipios'
      else if (relativa === '/convenios') chave = 'convenios'
      else if (relativa === '/prestacao-de-contas') chave = 'prestacaoContas'
      else if (relativa === '/tomada-de-contas') chave = 'tomadaContas'
      else if (relativa === '/cargas') chave = 'cargas'
    }
  }

  return {
    chave,
    caminho: rota(chave, pathnameAtual),
    rotulo: ROTULO_ROTA[chave],
  }
}
