param(
  [ValidateSet('up', 'down')][string]$Action = 'up',
  [int]$Step = 10
)

$ErrorActionPreference = 'Stop'

try {
  $current = Get-CimInstance -Namespace root\wmi -ClassName WmiMonitorBrightness -ErrorAction Stop |
    Select-Object -First 1 -ExpandProperty CurrentBrightness
  if ($null -eq $current) { throw 'No WmiMonitorBrightness data' }

  $level = if ($Action -eq 'up') { [Math]::Min(100, $current + $Step) } else { [Math]::Max(0, $current - $Step) }
  Invoke-CimMethod -Namespace root\wmi -ClassName WmiMonitorBrightnessMethods `
    -MethodName WmiSetBrightness -Arguments @{ Timeout = 1; Brightness = [byte]$level } -ErrorAction Stop | Out-Null
  Write-Output "OK:$level"
} catch {
  Write-Output 'UNSUPPORTED'
}
