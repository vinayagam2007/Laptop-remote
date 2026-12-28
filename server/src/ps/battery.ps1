$ErrorActionPreference = 'Stop'
$battery = Get-CimInstance Win32_Battery | Select-Object -First 1
if ($null -eq $battery) {
  @{ present = $false; percent = $null; charging = $false } | ConvertTo-Json -Compress
} else {
  @{
    present = $true
    percent = [int]$battery.EstimatedChargeRemaining
    charging = ($battery.BatteryStatus -eq 2)
  } | ConvertTo-Json -Compress
}
