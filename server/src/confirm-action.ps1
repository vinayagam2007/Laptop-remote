param(
  [ValidateSet('shutdown', 'restart')][string]$Action = 'shutdown',
  [int]$Timeout = 20
)

Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$verb = if ($Action -eq 'restart') { 'Restart' } else { 'Shut down' }
$script:remaining = $Timeout

$form = New-Object System.Windows.Forms.Form
$form.Text = "Voice Control - $verb confirmation"
$form.StartPosition = 'CenterScreen'
$form.TopMost = $true
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.MinimizeBox = $false
$form.ClientSize = New-Object System.Drawing.Size(430, 185)

$label = New-Object System.Windows.Forms.Label
$label.Location = New-Object System.Drawing.Point(20, 20)
$label.Size = New-Object System.Drawing.Size(390, 70)
$label.Font = New-Object System.Drawing.Font('Segoe UI', 11)
$label.Text = "$verb this laptop?`r`n`r`nRequested by voice. Auto-cancels in $script:remaining seconds."
$form.Controls.Add($label)

$yes = New-Object System.Windows.Forms.Button
$yes.Text = "$verb now"
$yes.DialogResult = [System.Windows.Forms.DialogResult]::Yes
$yes.Location = New-Object System.Drawing.Point(220, 120)
$yes.Size = New-Object System.Drawing.Size(180, 40)
$form.Controls.Add($yes)

$no = New-Object System.Windows.Forms.Button
$no.Text = 'Cancel'
$no.DialogResult = [System.Windows.Forms.DialogResult]::No
$no.Location = New-Object System.Drawing.Point(30, 120)
$no.Size = New-Object System.Drawing.Size(180, 40)
$form.Controls.Add($no)

$timer = New-Object System.Windows.Forms.Timer
$timer.Interval = 1000
$timer.Add_Tick({
  $script:remaining--
  if ($script:remaining -le 0) {
    $timer.Stop()
    $form.DialogResult = [System.Windows.Forms.DialogResult]::No
    $form.Close()
    return
  }
  $label.Text = "$verb this laptop?`r`n`r`nRequested by voice. Auto-cancels in $script:remaining seconds."
})
$timer.Start()

$form.AcceptButton = $yes
$form.CancelButton = $no
$result = $form.ShowDialog()
$timer.Stop()
$form.Dispose()

if ($result -eq [System.Windows.Forms.DialogResult]::Yes) {
  if ($Action -eq 'restart') {
    Start-Process -FilePath 'shutdown.exe' -ArgumentList '/r', '/t', '5'
  } else {
    Start-Process -FilePath 'shutdown.exe' -ArgumentList '/s', '/t', '5'
  }
}
