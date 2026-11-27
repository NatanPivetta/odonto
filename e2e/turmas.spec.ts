import { randomUUID } from 'node:crypto'
import { expect, test, type Page } from '@playwright/test'
import { credencial, entrar } from './fixtures/auth'

async function abrirSeletorDeAlunos(page: Page, cartao: string) {
    await page.getByRole('button', { name: 'Adicionar alunos' }).click()
    await page.getByPlaceholder('Buscar por nome, e-mail ou cartão...').fill(cartao)
    const aluno = page.getByText('aluno-e2e@example.invalid', { exact: true })
        .and(page.locator(':not(table *)'))
    await expect(aluno).toBeVisible()
    return aluno
}

test('S02 professor cria turma, matricula, remove e rematricula aluno', { tag: '@video' }, async ({ page }) => {
    const codigo = `E2E-${randomUUID().slice(0, 8)}`
    const nome = `Turma ${codigo}`
    const cartaoAluno = credencial('E2E_ALUNO_CARTAO')
    const matricular = page.getByRole('button', { name: 'Matricular aluno', exact: true })
    const vinculo = page.getByRole('row').filter({ hasText: cartaoAluno })

    await page.goto('/login')
    await entrar(page, credencial('E2E_PROFESSOR_CARTAO'), credencial('E2E_PROFESSOR_SENHA'))
    await expect(page).toHaveURL(/\/atividades\/?$/)

    await test.step('Criar a turma pela interface', async () => {
        await page.goto('/alunos/turmas')
        await page.getByRole('button', { name: /Nova turma/i }).click()
        await page.getByRole('combobox').selectOption('ODO99012')
        await page.getByLabel('Código da turma').fill(codigo)
        await page.getByLabel('Semestre').fill('2026/2')
        await page.getByLabel('Nome da turma').fill(nome)
        await page.getByRole('button', { name: 'Criar turma', exact: true }).click()
        await page.getByRole('heading', { name: nome, exact: true }).click()
        await expect(page).toHaveURL(/\/alunos\/turmas\/\d+\/?$/)
    })

    await test.step('Matricular e conferir a persistência', async () => {
        await (await abrirSeletorDeAlunos(page, cartaoAluno)).click()
        await matricular.click()
        await expect(vinculo).toBeVisible()
        await page.reload()
        await expect(vinculo).toBeVisible()
    })

    await test.step('Verificar que o aluno já matriculado não pode ser selecionado', async () => {
        await (await abrirSeletorDeAlunos(page, cartaoAluno)).click()
        await expect(page.getByText('já matriculado', { exact: true })).toBeVisible()
        await expect(matricular).toBeDisabled()
        await page.getByRole('button', { name: 'Cancelar', exact: true }).click()
    })

    await test.step('Remover e rematricular', async () => {
        await vinculo.getByRole('checkbox').check()
        await page.getByRole('button', { name: 'Remover aluno', exact: true }).click()
        await expect(page.getByText('Nenhum aluno matriculado', { exact: true })).toBeVisible()
        await (await abrirSeletorDeAlunos(page, cartaoAluno)).click()
        await matricular.click()
        await page.reload()
        await expect(vinculo).toBeVisible()
    })
})
