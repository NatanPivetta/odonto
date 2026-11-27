import { randomInt, randomUUID } from 'node:crypto'
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { credencial, entrar } from './auth'

const api = 'http://localhost:8190/api'

export type Conta = { cardNumber: string; password: string; email: string }
type Usuario = Conta & { id: number }
type Atividade = { id: number; prontuario: string; nomePaciente: string }

export function contaSintetica(): Conta {
    const cardNumber = String(randomInt(80000000, 90000000))
    return { cardNumber, password: 'OdontoE2E-2026', email: 'vvs-' + randomUUID() + '@example.invalid' }
}

export function hojeIso() {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(new Date())
}

export async function entrarComo(page: Page, conta: Pick<Conta, 'cardNumber' | 'password'>) {
    await page.goto('/login')
    await entrar(page, conta.cardNumber, conta.password)
    await expect(page).toHaveURL(/\/atividades\/?$/)
}

export function professorE2E() {
    return { cardNumber: credencial('E2E_PROFESSOR_CARTAO'), password: credencial('E2E_PROFESSOR_SENHA') }
}

export async function prepararDados(request: APIRequestContext) {
    const professor = professorE2E()
    const login = await request.post(api + '/auth/login', { data: professor })
    expect(login.status()).toBe(200)
    const { token } = await login.json() as { token: string }
    const headers = { Authorization: 'Bearer ' + token }
    const docentes = await request.get(api + '/v1/professores?size=100', { headers })
    expect(docentes.status()).toBe(200)
    const { content } = await docentes.json() as { content: { id: number; cardNumber: string }[] }
    const orientador = content.find(usuario => usuario.cardNumber === professor.cardNumber)
    if (!orientador) throw new Error('Professor sintético ausente na listagem do ambiente E2E.')
    const orientadorId = orientador.id

    async function criarAluno(): Promise<Usuario> {
        const conta = contaSintetica()
        const resposta = await request.post(api + '/v1/users', {
            headers, data: { ...conta, name: 'Aluno ' + conta.cardNumber, role: 'ALUNO' },
        })
        expect(resposta.status()).toBe(201)
        const { id } = await resposta.json() as { id: number }
        return { ...conta, id }
    }

    async function matricular(aluno: Usuario) {
        const codigo = 'VVS-' + randomUUID().slice(0, 8)
        const turma = await request.post(api + '/v1/turmas', {
            headers, data: { name: 'Turma ' + codigo, codigoTurma: codigo, disciplina: 'ODO99012', semester: '2026/2' },
        })
        expect(turma.status()).toBe(201)
        const { id } = await turma.json() as { id: number }
        const resposta = await request.post(api + '/v1/turmas/' + id + '/alunos/' + aluno.id, { headers })
        expect(resposta.status()).toBe(200)
        return id
    }

    async function criarAtividade(aluno: Usuario, turmaId: number, status = 'PENDENTE'): Promise<Atividade> {
        const prontuario = 'VVS-' + randomUUID().slice(0, 8)
        const resposta = await request.post(api + '/v1/atividades', {
            headers,
            data: {
                data: hojeIso(), prontuario, nomePaciente: 'Paciente ' + prontuario, tipo: 'ATF',
                status, alunoId: aluno.id, turmaId, professorOrientadorId: orientadorId,
            },
        })
        expect(resposta.status()).toBe(201)
        return resposta.json()
    }

    return { criarAluno, matricular, criarAtividade, professor }
}
