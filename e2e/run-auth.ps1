param([switch]$Headed, [switch]$Video, [string]$Spec = 'e2e/auth.spec.ts')

$ErrorActionPreference = 'Stop'
$backend = Join-Path $PSScriptRoot '../../backend'
$compose = @('compose', '--file', (Join-Path $backend 'compose.e2e.yml'))

& docker @compose up --build --wait --wait-timeout 150
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Get-Content -Raw -LiteralPath (Join-Path $backend 'e2e/seed.sql') |
    & docker @compose exec -T postgres psql -U odonto_e2e -d odonto_e2e -f -
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$env:E2E_PROFESSOR_CARTAO = '99000001'
$env:E2E_PROFESSOR_SENHA = 'OdontoE2E-2026'
$env:E2E_ALUNO_CARTAO = '99000002'
$env:E2E_ALUNO_SENHA = 'OdontoE2E-2026'

Push-Location (Join-Path $PSScriptRoot '..')
try {
    $argumentos = if ($Video) {
        @('exec', '--', 'playwright', 'test', '--project=chromium-video', $Spec)
    } else {
        @('run', 'test:e2e', '--', $Spec)
    }
    if ($Headed) {
        $argumentos += '--headed'
        $env:E2E_SLOW_MO = '1'
    }
    & npm.cmd @argumentos
    $resultado = $LASTEXITCODE
} finally {
    Pop-Location
}
exit $resultado
