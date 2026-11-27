import { expect, test } from '@playwright/test'
import { credencial, entrar } from './fixtures/auth'

test('S01 redireciona para login ao abrir atividades sem sessão', async ({ page }) => {
    await page.goto('/atividades')
    await expect(page).toHaveURL(/\/login\/?$/)
    await expect(page.getByRole('heading', { name: 'Entrar' })).toBeVisible()
})

test('S01 exibe erro para senha incorreta', async ({ page }) => {
    await page.goto('/login')
    await entrar(page, credencial('E2E_ALUNO_CARTAO'), 'senha-incorreta-e2e')
    await expect(page.getByText('Número de cartão ou senha inválidos.')).toBeVisible()
    await expect(page).toHaveURL(/\/login\/?$/)
})

for (const perfil of ['PROFESSOR', 'ALUNO'] as const) {
    test(`S01 ${perfil} entra e encerra a sessão`, { tag: '@video' }, async ({ page }) => {
        await page.goto('/login')
        await entrar(page, credencial(`E2E_${perfil}_CARTAO`), credencial(`E2E_${perfil}_SENHA`))
        await expect(page).toHaveURL(/\/atividades\/?$/)
        await page.getByRole('button', { name: 'Sair', exact: true }).click()
        await expect(page).toHaveURL(/\/login\/?$/)
        await page.goto('/atividades')
        await expect(page).toHaveURL(/\/login\/?$/)
    })
}
