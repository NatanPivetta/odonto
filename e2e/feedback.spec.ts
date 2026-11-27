import { expect, test } from '@playwright/test'
import { entrarComo, prepararDados } from './fixtures/dados'

test('S05 professor publica feedback visível apenas ao titular', { tag: '@video' },
    async ({ page, browser, request }) => {
        const dados = await prepararDados(request)
        const aluno = await dados.criarAluno()
        const outroAluno = await dados.criarAluno()
        const turmaId = await dados.matricular(aluno)
        const atividade = await dados.criarAtividade(aluno, turmaId)
        const url = '/atividades/' + atividade.id
        const texto = 'Revisar o registro ' + atividade.prontuario

        await entrarComo(page, dados.professor)
        await page.goto(url)
        await page.getByPlaceholder('Adicionar feedback...').fill(texto)
        await page.getByRole('button', { name: 'Adicionar feedback', exact: true }).click()
        await expect(page.getByText(texto, { exact: true })).toBeVisible()

        const titular = await browser.newContext()
        const outro = await browser.newContext()
        try {
            const abaTitular = await titular.newPage()
            await entrarComo(abaTitular, aluno)
            await abaTitular.goto(url)
            await expect(abaTitular.getByText(texto, { exact: true })).toBeVisible()

            const abaOutro = await outro.newPage()
            await entrarComo(abaOutro, outroAluno)
            await abaOutro.goto(url)
            await expect(abaOutro.getByText('Atividade não encontrada ou sem permissão de acesso.')).toBeVisible()
            await expect(abaOutro.getByText(texto, { exact: true })).toHaveCount(0)
        } finally {
            await titular.close()
            await outro.close()
        }
    })
