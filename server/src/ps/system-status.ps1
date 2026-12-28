$ErrorActionPreference = 'Stop'
$os = Get-CimInstance Win32_OperatingSystem
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$disk = Get-CimInstance Win32_LogicalDisk -Filter "DeviceID='C:'" | Select-Object -First 1
$battery = Get-CimInstance Win32_Battery | Select-Object -First 1
$wifi = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -match '^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)' } |
  Select-Object -First 1 -ExpandProperty IPAddress

@{
  computer = $env:COMPUTERNAME
  os = "$($os.Caption) $($os.Version)"
  uptimeMinutes = [int]((Get-Date) - $os.LastBootUpTime).TotalMinutes
  cpuPercent = if ($cpu) { [int]$cpu.LoadPercentage } else { $null }
  ramFreePercent = [int](($os.FreePhysicalMemory / $os.TotalVisibleMemorySize) * 100)
  diskFreePercent = if ($disk -and $disk.Size -gt 0) { [int](($disk.FreeSpace / $disk.Size) * 100) } else { $null }
  batteryPercent = if ($battery) { [int]$battery.EstimatedChargeRemaining } else { $null }
  ip = $wifi
} | ConvertTo-Json -Compress
