Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$dir = Join-Path $env:USERPROFILE 'Pictures\Screenshots'
New-Item -ItemType Directory -Path $dir -Force | Out-Null
$file = Join-Path $dir ("Voice-" + (Get-Date -Format 'yyyyMMdd-HHmmss') + '.png')

$bounds = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
$bmp = New-Object System.Drawing.Bitmap($bounds.Width, $bounds.Height)
$graphics = [System.Drawing.Graphics]::FromImage($bmp)
try {
  $graphics.CopyFromScreen($bounds.Location, [System.Drawing.Point]::Empty, $bounds.Size)
  $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
  $graphics.Dispose()
  $bmp.Dispose()
}

Write-Output $file
