$ErrorActionPreference = 'Stop'
$taskMakersArguments = @($args)
$taskProjectRoot = Split-Path -Parent $PSScriptRoot
$taskMakersCli = Join-Path $taskProjectRoot '.tools/makers-cli/node_modules/@edgeone/makers/makers-bin/makers.js'
if (-not (Test-Path -LiteralPath $taskMakersCli)) {
    throw 'Install @edgeone/makers@1.0.2 under .tools/makers-cli first; see docs/operations/deployment.md.'
}

# Read persisted Windows environment; never copy tokens into project files.
$taskMakersToken = [Environment]::GetEnvironmentVariable('MAKERS_API_TOKEN', [EnvironmentVariableTarget]::User)
if (-not $taskMakersToken) {
    $taskMakersToken = [Environment]::GetEnvironmentVariable('MAKERS_API_TOKEN', [EnvironmentVariableTarget]::Machine)
}
if (-not $taskMakersToken) { $taskMakersToken = $env:MAKERS_API_TOKEN }
if (-not $taskMakersToken) { throw 'Configure MAKERS_API_TOKEN in the Windows environment first.' }

$env:MAKERS_API_TOKEN = $taskMakersToken
$env:PAGES_SOURCE = 'skills'
if (-not $taskMakersArguments) { $taskMakersArguments = @('--help') }
Push-Location $taskProjectRoot
try {
    & node $taskMakersCli @taskMakersArguments
    $taskExitCode = $LASTEXITCODE
} finally {
    Pop-Location
    $taskMakersToken = $null
}
exit $taskExitCode
