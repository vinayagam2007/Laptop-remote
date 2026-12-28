$ErrorActionPreference = 'Stop'

$mongod = 'C:\Users\vinay\mongodb-extract\MongoDB\Server\9.0\bin\mongod.exe'
$data = Join-Path $PSScriptRoot 'data\db'
$log = Join-Path $PSScriptRoot 'data\log\mongod.log'

if (-not (Test-NetConnection 127.0.0.1 -Port 27017 -InformationLevel Quiet)) {
  New-Item -ItemType Directory -Force -Path $data, (Split-Path $log) | Out-Null
  $args = @(
    "--dbpath `"$data`"",
    "--logpath `"$log`"",
    '--bind_ip', '127.0.0.1',
    '--port', '27017'
  )
  Start-Process -FilePath $mongod -ArgumentList $args -WindowStyle Hidden
  Write-Host 'MongoDB started on 127.0.0.1:27017'
} else {
  Write-Host 'MongoDB already running on 127.0.0.1:27017'
}
