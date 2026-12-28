$ErrorActionPreference = 'Stop'

& (Join-Path $PSScriptRoot 'start-mongo.ps1')

$serverDir = Join-Path $PSScriptRoot 'server'
Set-Location $serverDir
if (-not (Test-Path '.env')) {
  Copy-Item '.env.example' '.env'
}
npm start
