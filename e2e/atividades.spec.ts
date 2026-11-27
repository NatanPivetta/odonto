import { expect, test } from '@playwright/test'
import { entrarComo, hojeIso, prepararDados } from './fixtures/dados'

test('S03 aluno registra e edita atividade com validação de turma, descrição e data', {
    tag: '@video',
}, async ({ page, request }) => {
    const dados = await prepararDados(request)
    const aluno = await dados.criarAluno()
    const prontuario = 'AT-' + aluno.cardNumber

    await entrarComo(page, aluno)
    await page.getByRole('button', { name: /Nova atividade/i }).click()
    const form = page.locator('form').filter({ has: page.getByRole('button', { name: 'Criar atividade' }) })
    await form.getByLabel('Data *', { exact: true }).fill(hojeIso())
    await form.getByLabel('Prontuário *', { exact: true }).fill(prontuario)
    await form.getByPlaceholder('Buscar tipo de atividade...').fill('Outros')
    await page.getByText('Outros (especificar)', { exact: true }).click()

    const descricao = form.getByLabel('Especifique o tipo *', { exact: true })
    await expect(descricao).toHaveAttribute('required', '')
    await form.getByRole('button', { name: 'Criar atividade' }).click()
    expect(await descricao.evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(true)
    await expect(form).toBeVisible()

    const orientador = form.locator('select[required]')
    await expect(orientador.getByRole('option', { name: 'Professor E2E', exact: true }),
        'O aluno deve poder selecionar o professor orientador para registrar a atividade').toBeAttached()
    await orientador.selectOption({ label: 'Professor E2E' })
    await descricao.fill('Procedimento de integração')
    await form.getByRole('button', { name: 'Criar atividade' }).click()
    await expect(form.getByText(/Aluno não possui turma ativa/)).toBeVisible()
    await dados.matricular(aluno)

    await form.getByLabel('Data de conclusão').fill('2099-01-01')
    await form.getByRole('button', { name: 'Criar atividade' }).click()
    await expect(form.getByText(/data de conclusão não pode ser uma data futura/i)).toBeVisible()

    await form.getByLabel('Data de conclusão').clear()
    await form.getByRole('button', { name: 'Criar atividade' }).click()
    await expect(form).toBeHidden()
    await page.getByText(prontuario, { exact: true }).click()
    await expect(page).toHaveURL(/\/atividades\/\d+\/?$/)
    await page.getByRole('button', { name: 'Editar', exact: true }).click()
    await page.locator('form textarea').fill('Observação atualizada pelo aluno')
    await page.getByRole('button', { name: 'Salvar', exact: true }).click()
    await expect(page.getByText('Observação atualizada pelo aluno', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByText('Observação atualizada pelo aluno', { exact: true })).toBeVisible()
})

test('S04 professor conclui e registra alta; aluno não tem a ação de alta', { tag: '@video' },
    async ({ page, browser, request }) => {
        const dados = await prepararDados(request)
        const aluno = await dados.criarAluno()
        const turmaId = await dados.matricular(aluno)
        const atividade = await dados.criarAtividade(aluno, turmaId)
        const url = '/atividades/' + atividade.id

        await entrarComo(page, dados.professor)
        await page.goto(url)
        await expect(page.getByRole('heading', { name: atividade.nomePaciente })).toBeVisible()
        await expect(page.getByRole('button', { name: 'Registrar alta' })).toHaveCount(0)
        await page.getByRole('button', { name: 'Concluir', exact: true }).click()
        await expect(page.getByRole('button', { name: 'Registrar alta' })).toBeVisible()

        const contextoAluno = await browser.newContext()
        try {
            const abaAluno = await contextoAluno.newPage()
            await entrarComo(abaAluno, aluno)
            await abaAluno.goto(url)
            await expect(abaAluno.getByText('Concluída', { exact: true })).toBeVisible()
            await expect(abaAluno.getByRole('button', { name: 'Registrar alta' })).toHaveCount(0)
        } finally {
            await contextoAluno.close()
        }

        await page.getByRole('button', { name: 'Registrar alta' }).click()
        await expect(page.getByText('Paciente com alta', { exact: true })).toBeVisible()
        await page.reload()
        await expect(page.getByText('Paciente com alta', { exact: true })).toBeVisible()
        await expect(page.getByRole('button', { name: /Concluir|Registrar alta/ })).toHaveCount(0)
    })

test('S06 filtra atividades, abre o detalhe e trata resultado vazio e ID ausente', async ({ page, request }) => {
    const dados = await prepararDados(request)
    const aluno = await dados.criarAluno()
    const turmaId = await dados.matricular(aluno)
    const pendente = await dados.criarAtividade(aluno, turmaId)
    const concluida = await dados.criarAtividade(aluno, turmaId, 'CONCLUIDA')

    await entrarComo(page, aluno)
    await expect(page.getByText(pendente.prontuario, { exact: true })).toBeVisible()
    await expect(page.getByText(concluida.prontuario, { exact: true })).toBeVisible()

    await page.getByRole('link', { name: 'Pacientes com alta', exact: true }).click()
    await expect(page.getByText('Nenhuma atividade encontrada.', { exact: true })).toBeVisible()
    await page.getByRole('link', { name: 'Pendentes', exact: true }).click()
    await expect(page.getByText(pendente.prontuario, { exact: true })).toBeVisible()
    await expect(page.getByText(concluida.prontuario, { exact: true })).toHaveCount(0)
    await page.getByText(pendente.prontuario, { exact: true }).click()
    await expect(page.getByRole('heading', { name: pendente.nomePaciente })).toBeVisible()

    await page.goto('/atividades/99999999')
    await expect(page.getByText('Atividade não encontrada ou sem permissão de acesso.')).toBeVisible()
})
