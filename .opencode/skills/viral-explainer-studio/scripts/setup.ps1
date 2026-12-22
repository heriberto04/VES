param([string]$Project)
& python (Join-Path $PSScriptRoot 'check_environment.py')
exit $LASTEXITCODE
