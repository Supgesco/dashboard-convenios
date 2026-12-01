import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

import App from './App'
import { ehRota, extrairPrefixo, resolverRotaRetorno, rota } from './rotas'
import { erro, ok, rotasPadrao, stubApi } from './teste/api'
import * as f from './teste/fixtures'
import { renderizar, urlAtual } from './teste/render'

vi.mock('./mapa/MapaMunicipios', async () => import('./teste/MapaFalso'))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

const moduloComPrefixo = (
  <Routes>
    <Route path="/gioconvenios/*" element={<App />} />
  </Routes>
)

describe('rotas.ts (resolução de prefixo e retorno)', () => {
  it('extrai prefixo apenas quando há subcaminho ativo', () => {
    expect(extrairPrefixo('/')).toBe('')
    expect(extrairPrefixo('/municipios')).toBe('')
    expect(extrairPrefixo('/convenios')).toBe('')
    expect(extrairPrefixo('/convenio')).toBe('')
    expect(extrairPrefixo('/gioconvenios')).toBe('/gioconvenios')
    expect(extrairPrefixo('/gioconvenios/')).toBe('/gioconvenios')
    expect(extrairPrefixo('/gioconvenios/municipios')).toBe('/gioconvenios')
    expect(extrairPrefixo('/gioconvenios/convenio')).toBe('/gioconvenios')
    expect(extrairPrefixo('/gioconvenios/nao-existe')).toBe('/gioconvenios')
    expect(extrairPrefixo('/outro-sub/convenio')).toBe('/outro-sub')
  })

  it('monta e reconhece rotas com e sem prefixo', () => {
    expect(rota('raiz', '/')).toBe('/')
    expect(rota('municipios', '/convenio')).toBe('/municipios')
    expect(rota('convenios', '/convenio')).toBe('/convenios')

    expect(rota('raiz', '/gioconvenios/convenio')).toBe('/gioconvenios')
    expect(rota('municipios', '/gioconvenios/convenio')).toBe('/gioconvenios/municipios')
    expect(rota('convenios', '/gioconvenios/convenio')).toBe('/gioconvenios/convenios')
    expect(rota('tomadaContas', '/gioconvenios/convenio')).toBe('/gioconvenios/tomada-de-contas')

    expect(ehRota('/gioconvenios', 'raiz')).toBe(true)
    expect(ehRota('/gioconvenios/', 'raiz')).toBe(true)
    expect(ehRota('/gioconvenios/municipios', 'municipios')).toBe(true)
    expect(ehRota('/gioconvenios/convenios', 'convenios')).toBe(true)
    expect(ehRota('/gioconvenios/convenio', 'convenios')).toBe(false)
    expect(ehRota('/gioconvenios/convenio', 'convenio')).toBe(true)
  })

  it('valida origem de retorno e evita redirecionamento para rota inválida', () => {
    expect(resolverRotaRetorno('mapa', '/gioconvenios/convenio')).toEqual({
      chave: 'municipios',
      caminho: '/gioconvenios/municipios',
      rotulo: 'Municípios',
    })
    expect(resolverRotaRetorno('/tomada-de-contas', '/gioconvenios/convenio')).toEqual({
      chave: 'tomadaContas',
      caminho: '/gioconvenios/tomada-de-contas',
      rotulo: 'Tomada de Contas',
    })
    expect(resolverRotaRetorno('/', '/gioconvenios/convenio')).toEqual({
      chave: 'raiz',
      caminho: '/gioconvenios',
      rotulo: 'Visão Geral',
    })
    expect(resolverRotaRetorno('/rota-invalida', '/gioconvenios/convenio')).toEqual({
      chave: 'convenios',
      caminho: '/gioconvenios/convenios',
      rotulo: 'Convênios',
    })
  })
})

describe('redirecionamentos sob o prefixo /gioconvenios', () => {
  it('Voltar ao mapa e Convênios no detalhe preservam /gioconvenios sem gerar 404', async () => {
    stubApi(await rotasPadrao())
    renderizar(moduloComPrefixo, '/gioconvenios/municipios?recorte=89')

    const mapa = await screen.findByRole('list', { name: 'Mapa (dublê)' })
    await userEvent.click(within(mapa).getByRole('button', { name: /^Paraty/ }))

    expect(urlAtual().pathname).toBe('/gioconvenios/convenio')
    expect(await screen.findByRole('heading', { name: /Convênio 901\/2020/ })).toBeInTheDocument()

    const id = screen.getByRole('region', { name: 'Identificação' })
    const linkVoltarMapa = within(id).getByRole('link', { name: 'Voltar ao mapa' })
    const linkConvenios = within(id).getByRole('link', { name: 'Convênios' })

    expect(linkVoltarMapa).toHaveAttribute('href', '/gioconvenios/municipios?recorte=89')
    expect(linkConvenios).toHaveAttribute('href', '/gioconvenios/convenios?recorte=89')

    await userEvent.click(linkVoltarMapa)
    expect(urlAtual().pathname).toBe('/gioconvenios/municipios')
    expect(urlAtual().searchParams.get('recorte')).toBe('89')
    expect(urlAtual().searchParams.has('municipio')).toBe(false)
    expect(await screen.findByRole('heading', { name: 'Municípios' })).toBeInTheDocument()

    const mapaNovamente = await screen.findByRole('list', { name: 'Mapa (dublê)' })
    await userEvent.click(within(mapaNovamente).getByRole('button', { name: /^Paraty/ }))
    expect(await screen.findByRole('heading', { name: /Convênio 901\/2020/ })).toBeInTheDocument()

    await userEvent.click(within(screen.getByRole('region', { name: 'Identificação' })).getByRole('link', { name: 'Convênios' }))
    expect(urlAtual().pathname).toBe('/gioconvenios/convenios')
    expect(urlAtual().searchParams.get('recorte')).toBe('89')
    expect(urlAtual().searchParams.has('municipio')).toBe(false)
    expect(await screen.findByRole('heading', { name: 'Convênios' })).toBeInTheDocument()
  })

  it('voltar para Convênios a partir do detalhe aberto na aba Convênios mantém o prefixo e filtros', async () => {
    stubApi(await rotasPadrao())
    renderizar(moduloComPrefixo, '/gioconvenios/convenios?recorte=89&municipio=Paraty')

    const linha = await screen.findByRole('row', { name: /901\/2020 de Paraty/ })
    await userEvent.click(linha)

    expect(urlAtual().pathname).toBe('/gioconvenios/convenio')
    expect(await screen.findByRole('heading', { name: /Convênio 901\/2020/ })).toBeInTheDocument()

    const linkVoltar = within(screen.getByRole('region', { name: 'Identificação' })).getByRole('link', { name: 'Convênios' })
    expect(linkVoltar).toHaveAttribute('href', '/gioconvenios/convenios?recorte=89&municipio=Paraty')

    await userEvent.click(linkVoltar)
    expect(urlAtual().pathname).toBe('/gioconvenios/convenios')
    expect(urlAtual().searchParams.get('recorte')).toBe('89')
    expect(urlAtual().searchParams.getAll('municipio')).toEqual(['Paraty'])
  })

  it('voltar a partir do Top 10 e da tela 404 do detalhe mantém o prefixo /gioconvenios', async () => {
    stubApi({
      ...(await rotasPadrao()),
      'GET /painel/convenio': (p) =>
        p.params.get('numero') === '999/1999' ? erro(404, 'Não encontrado') : ok(f.detalhe()),
    })

    renderizar(moduloComPrefixo, '/gioconvenios')
    const top = await screen.findByRole('region', { name: 'Top 10 municípios' })
    const [primeiro] = within(top).getAllByRole('listitem')
    await userEvent.click(primeiro)

    expect(urlAtual().pathname).toBe('/gioconvenios/convenio')
    const id = await screen.findByRole('region', { name: 'Identificação' })
    const linkGeral = within(id).getByRole('link', { name: 'Visão Geral' })
    expect(linkGeral).toHaveAttribute('href', '/gioconvenios')
    await userEvent.click(linkGeral)
    expect(urlAtual().pathname).toBe('/gioconvenios')
  })

  it('botão de retorno em convênio não encontrado (404) preserva o prefixo /gioconvenios', async () => {
    stubApi({
      ...(await rotasPadrao()),
      'GET /painel/convenio': () => erro(404, 'Nenhum convênio com essa chave'),
    })
    renderizar(moduloComPrefixo, '/gioconvenios/convenio?numero=999%2F1999&municipio=Paraty')
    expect(await screen.findByRole('heading', { name: 'Convênio não encontrado' })).toBeInTheDocument()
    const link = screen.getByRole('link', { name: 'Ir para a lista de convênios' })
    expect(link).toHaveAttribute('href', '/gioconvenios/convenios')
    await userEvent.click(link)
    expect(urlAtual().pathname).toBe('/gioconvenios/convenios')
  })
})
