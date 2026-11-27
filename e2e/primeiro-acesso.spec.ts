import { execFileSync } from 'node:child_process'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { contaSintetica, entrarComo, type Conta } from './fixtures/dados'

async function lerCodigo(request: APIRequestContext, email: string) {
    const mailpit = 'http://127.0.0.1:8125/api/v1'
    let id: string | undefined
    await expect.poll(async () => {
        const resposta = await request.get(mailpit + '/search', { params: { query: 'to:"' + email + '"' } })
        expect(resposta.status()).toBe(200)
        const resultado = await resposta.json() as { messages?: { ID: string }[] }
        id = resultado.messages?.[0]?.ID
        return id
    }).toBeTruthy()

    const resposta = await request.get(mailpit + '/message/' + id)
    expect(resposta.status()).toBe(200)
    const { HTML } = await resposta.json() as { HTML: string }
    const codigo = HTML.match(/>\s*([0-9]{6})\s*</)?.[1]
    if (!codigo) throw new Error('Código de verificação ausente na mensagem do Mailpit.')
    return codigo
}

async function solicitarCodigo(page: Page, conta: Conta) {
    await page.goto('/primeiro-acesso')
    await page.getByLabel('Nome completo').fill('Aluno Primeiro Acesso')
    await page.getByLabel('E-mail institucional').fill(conta.email)
    await page.getByLabel('Número do cartão').fill(conta.cardNumber)
    await page.getByRole('button', { name: 'Enviar código' }).click()
    await expect(page.getByRole('heading', { name: 'Verifique seu e-mail' })).toBeVisible()
}

async function registrar(page: Page, codigo: string, senha: string) {
    await page.getByPlaceholder('000000', { exact: true }).fill(codigo)
    await page.getByRole('button', { name: 'Continuar' }).click()
    await page.getByLabel('Senha', { exact: true }).fill(senha)
    await page.getByLabel('Confirmar senha', { exact: true }).fill(senha)
    await page.getByRole('button', { name: 'Criar conta' }).click()
}

test('S07 rejeita o código incorreto, aceita o código do Mailpit e permite login', async ({ page, request }) => {
    const conta = contaSintetica()
    await solicitarCodigo(page, conta)
    const codigo = await lerCodigo(request, conta.email)
    await registrar(page, codigo === '111111' ? '222222' : '111111', conta.password)
    await expect(page.getByText('Código incorreto.', { exact: true })).toBeVisible()
    await registrar(page, codigo, conta.password)
    await expect(page).toHaveURL(/\/atividades\/?$/)
    await page.getByRole('button', { name: 'Sair', exact: true }).click()
    await expect(page).toHaveURL(/\/login\/?$/)
    await entrarComo(page, conta)
})

test('S07 recusa código expirado e a conta continua sem acesso', async ({ page, request }) => {
    const conta = contaSintetica()
    await solicitarCodigo(page, conta)
    const codigo = await lerCodigo(request, conta.email)
    const resultado = execFileSync('docker', [
        'compose', '--file', '../backend/compose.e2e.yml', 'exec', '-T', 'postgres',
        'psql', '-U', 'odonto_e2e', '-d', 'odonto_e2e', '-v', 'ON_ERROR_STOP=1',
        '-v', 'email=' + conta.email, '-f', '-',
    ], {
        input: "UPDATE email_verification_codes SET expires_at = TIMESTAMP '2000-01-01 00:00:00' WHERE email = :'email' AND current_database() = 'odonto_e2e';",
        encoding: 'utf8',
    })
    expect(resultado).toContain('UPDATE 1')

    await registrar(page, codigo, conta.password)
    await expect(page.getByText('Código expirado. Solicite um novo código.', { exact: true })).toBeVisible()
    const login = await request.post('http://localhost:8190/api/auth/login', {
        data: { cardNumber: conta.cardNumber, password: conta.password },
    })
    expect(login.status()).toBe(401)
})
