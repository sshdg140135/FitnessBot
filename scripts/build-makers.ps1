$ErrorActionPreference = 'Stop'
$taskProjectRoot = Split-Path -Parent $PSScriptRoot
$taskCli = Join-Path $taskProjectRoot '.tools/makers-cli/node_modules/@edgeone/makers/makers-bin/makers.js'
if (-not (Test-Path -LiteralPath $taskCli)) { throw 'Install the official Makers CLI under .tools/makers-cli first.' }
$taskSavedToken = $env:MAKERS_API_TOKEN
$taskSavedSource = $env:PAGES_SOURCE
Push-Location $taskProjectRoot
try {
    $env:MAKERS_API_TOKEN = $null
    $env:PAGES_SOURCE = 'skills'
    & node $taskCli build --mode prod --json
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
    & node $taskCli generate-routes --json
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    $taskRoutes = Get-Content -LiteralPath '.edgeone/routes.json' | ConvertFrom-Json
    $taskFunction = Get-Content -LiteralPath '.edgeone/cloud-functions/api-python/config.json' | ConvertFrom-Json
    $taskApi = @($taskRoutes.routes | Where-Object { $_.'server-name' -eq 'api-python' -and $_.src -eq '^/api(?:/.*)?$' })
    $taskRewrite = @($taskRoutes.conf.rewrites | Where-Object { $_.source -eq '/system' -and $_.destination -eq '/index.html' })
    if ($taskApi.Count -ne 1 -or $taskFunction.runtime -ne 'python' -or $taskFunction.'server-name' -ne 'api-python') {
        throw 'Expected one registered Python API function.'
    }
    if ($taskRewrite.Count -ne 1 -or @($taskRoutes.conf.rewrites).Count -ne 1) {
        throw 'Expected only the exact /system page rewrite.'
    }
    Write-Output 'Makers artifact check passed: Python API registered; exact /system rewrite.'
} finally {
    $env:MAKERS_API_TOKEN = $taskSavedToken
    $env:PAGES_SOURCE = $taskSavedSource
    $taskSavedToken = $null
    Pop-Location
}
