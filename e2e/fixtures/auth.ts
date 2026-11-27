import type { Page } from '@playwright/test'

export function credencial(nome: string) {
    const valor = process.env[nome]
    if (!valor) throw new Error(`Defina ${nome} com a credencial da conta sintética de E2E.`)
    return valor
}

export async function entrar(page: Page, cartao: string, senha: string) {
    await page.getByLabel('Número do cartão').fill(cartao)
    await page.getByLabel('Senha', { exact: true }).fill(senha)
    await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}
