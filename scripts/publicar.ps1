[CmdletBinding(DefaultParameterSetName = 'NovoCommit')]
param(
    [Parameter(Mandatory, ParameterSetName = 'NovoCommit')]
    [ValidateNotNullOrEmpty()]
    [string[]] $Arquivos,

    [Parameter(Mandatory, ParameterSetName = 'NovoCommit')]
    [ValidateNotNullOrEmpty()]
    [string] $Mensagem,

    [Parameter(Mandatory, ParameterSetName = 'Retomar')]
    [switch] $Retomar,

    [ValidatePattern('^[a-zA-Z0-9-]+$')]
    [string] $UsuarioGitHub,

    [ValidateRange(15, 1800)]
    [int] $LimiteDeploySegundos = 300
)

$ErrorActionPreference = 'Stop'
$gitOptions = @('--literal-pathspecs')
if ($UsuarioGitHub) {
    $gitOptions += @('-c', "credential.https://github.com.username=$UsuarioGitHub")
}

function Invoke-Git([string[]] $GitArguments) {
    & git @gitOptions @GitArguments
    if ($LASTEXITCODE -ne 0) {
        throw "Falha em git $($GitArguments[0]) (código $LASTEXITCODE)."
    }
}

function Wait-VercelDeployment([string] $Repositorio, [string] $Commit) {
    $headers = @{ Accept = 'application/vnd.github+json'; 'Cache-Control' = 'no-cache' }
    $token = if ($env:GH_TOKEN) { $env:GH_TOKEN } else { $env:GITHUB_TOKEN }
    if ($token) { $headers.Authorization = "Bearer $token" }

    $endpoint = "https://api.github.com/repos/$Repositorio/commits/$Commit/status"
    $timer = [Diagnostics.Stopwatch]::StartNew()
    $lastCheckError = $null
    while ($timer.Elapsed.TotalSeconds -lt $LimiteDeploySegundos) {
        $result = $null
        try {
            $result = Invoke-RestMethod -Uri $endpoint -Headers $headers -TimeoutSec 10
            $lastCheckError = $null
        } catch {
            $lastCheckError = $_.Exception.Message
        }

        $deploy = $result.statuses | Where-Object { $_.context -eq 'Vercel' } | Select-Object -First 1
        if ($deploy.state -eq 'success') {
            Write-Host "Publicação confirmada na Vercel para $Commit."
            if ($deploy.target_url) { Write-Host $deploy.target_url }
            return
        }
        if ($deploy.state -in @('failure', 'error')) {
            throw "A Vercel retornou $($deploy.state) para $Commit. $($deploy.description) $($deploy.target_url)"
        }
        Start-Sleep -Seconds 10
    }

    if ($lastCheckError) { Write-Warning $lastCheckError }
    throw "O push foi concluído. A Vercel ainda não confirmou a publicação de $Commit. Use -Retomar para verificar de novo."
}

Push-Location -LiteralPath (Join-Path $PSScriptRoot '..')
try {
    $branch = Invoke-Git @('branch', '--show-current')
    if ($branch -ne 'main') { throw 'Execute a publicação na branch main.' }
    $remoteUrl = Invoke-Git @('remote', 'get-url', '--push', 'origin')
    if ($remoteUrl -notmatch '^(?:https://github\.com/|git@github\.com:|ssh://git@github\.com/)([\w.-]+/[\w.-]+?)(?:\.git)?/?$') {
        throw 'O remoto origin precisa apontar para um repositório do GitHub.'
    }
    $repository = $Matches[1]
    Invoke-Git @('fetch', '--no-tags', 'origin', 'main')
    $remoteCommit = Invoke-Git @('rev-parse', 'FETCH_HEAD')
    $commit = Invoke-Git @('rev-parse', 'HEAD')

    if ($Retomar) {
        & git merge-base --is-ancestor $remoteCommit $commit
        if ($LASTEXITCODE -ne 0) { throw 'A main local está atrás ou divergiu do remoto. Sincronize antes de retomar.' }
    } else {
        if ($commit -ne $remoteCommit) { throw 'A main local difere do remoto. Sincronize a branch ou use -Retomar para publicar commits locais.' }
        if ([string]::IsNullOrWhiteSpace($Mensagem)) { throw 'Informe a mensagem do commit.' }

        Invoke-Git (@('add', '--') + $Arquivos)
        Invoke-Git (@('diff', '--cached', '--check', '--') + $Arquivos)
        Invoke-Git (@('commit', '--only', '-m', $Mensagem, '--') + $Arquivos)
        $commit = Invoke-Git @('rev-parse', 'HEAD')
    }

    $migrationChanges = Invoke-Git @('diff', '--name-only', 'HEAD', '--', 'db/migrations', 'scripts/db-migrate.ts', 'package.json')
    $untrackedMigrations = (Invoke-Git @('ls-files', '--others', '--', 'db/migrations')) | Where-Object { $_ -like '*.sql' }
    if ($migrationChanges -or $untrackedMigrations) {
        throw 'Há alterações locais nas migrações ou no comando que as executa. Inclua as mudanças desejadas em um commit antes de publicar.'
    }

    Write-Host 'Aplicando as migrações do banco configurado.'
    & npm run db:migrate
    if ($LASTEXITCODE -ne 0) { throw 'As migrações falharam. Corrija o erro e use -Retomar para publicar o commit existente.' }

    Invoke-Git @('push', 'origin', "${commit}:refs/heads/main")
    Write-Host "Aguardando a Vercel para $commit."
    Wait-VercelDeployment -Repositorio $repository -Commit $commit
} finally {
    Pop-Location
}
