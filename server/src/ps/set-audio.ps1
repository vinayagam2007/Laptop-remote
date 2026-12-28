param(
  [ValidateSet('up', 'down', 'mute', 'unmute')][string]$Action = 'up'
)

$ErrorActionPreference = 'Stop'

$cs = @'
using System;
using System.Runtime.InteropServices;

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice {
  int Activate(ref Guid iid, int dwClsCtx, IntPtr pActivationParams, out IntPtr ppInterface);
}

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator {
  int EnumAudioEndpoints(int dataFlow, int dwStateMask, out IntPtr ppDevices);
  int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice ppDevice);
}

[Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioEndpointVolume {
  int RegisterControlChangeNotify(IntPtr pNotify);
  int UnregisterControlChangeNotify(IntPtr pNotify);
  int GetChannelCount(out int pnChannelCount);
  int SetMasterVolumeLevel(float fLevelDB, ref Guid pguidEventContext);
  int SetMasterVolumeLevelScalar(float fLevel, ref Guid pguidEventContext);
  int GetMasterVolumeLevel(out float pfLevelDB);
  int GetMasterVolumeLevelScalar(out float pfLevel);
  int SetChannelVolumeLevel(uint nChannel, float fLevelDB, ref Guid pguidEventContext);
  int SetChannelVolumeLevelScalar(uint nChannel, float fLevel, ref Guid pguidEventContext);
  int GetChannelVolumeLevel(uint nChannel, out float pfLevelDB);
  int GetChannelVolumeLevelScalar(uint nChannel, out float pfLevel);
  int SetMute(bool bMute, ref Guid pguidEventContext);
  int GetMute(out bool pbMute);
}

public static class VoiceAudio {
  public static void Apply(string action) {
    var enumerator = (IMMDeviceEnumerator)new MMDeviceEnumerator();
    IMMDevice device;
    enumerator.GetDefaultAudioEndpoint(0, 0, out device);
    Guid iid = new Guid("5CDF2C82-841E-4546-9722-0CF74078229A");
    IntPtr ptr;
    device.Activate(ref iid, 23, IntPtr.Zero, out ptr);
    var volume = (IAudioEndpointVolume)Marshal.GetObjectForIUnknown(ptr);
    Guid ctx = Guid.Empty;
    float current;
    switch (action) {
      case "mute": volume.SetMute(true, ref ctx); break;
      case "unmute": volume.SetMute(false, ref ctx); break;
      case "up":
        volume.GetMasterVolumeLevelScalar(out current);
        volume.SetMasterVolumeLevelScalar((float)Math.Min(1.0, current + 0.1), ref ctx);
        volume.SetMute(false, ref ctx);
        break;
      case "down":
        volume.GetMasterVolumeLevelScalar(out current);
        volume.SetMasterVolumeLevelScalar((float)Math.Max(0.0, current - 0.1), ref ctx);
        break;
    }
    Marshal.Release(ptr);
  }
}

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
public class MMDeviceEnumerator {}
'@

try {
  if (-not ('VoiceAudio' -as [type])) {
    Add-Type -TypeDefinition $cs
  }
  [VoiceAudio]::Apply($Action)
  Write-Output "OK:$Action"
} catch {
  # Fallback to Windows media keys when Core Audio COM is unavailable.
  Add-Type -TypeDefinition 'using System; using System.Runtime.InteropServices; public class VoiceFallback { [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo); }'
  $key = switch ($Action) {
    'up' { 0xAE }
    'down' { 0xAF }
    default { 0xAD }
  }
  [VoiceFallback]::keybd_event([byte]$key, 0, 0, [UIntPtr]::Zero)
  [VoiceFallback]::keybd_event([byte]$key, 0, 2, [UIntPtr]::Zero)
  Write-Output "FALLBACK:$Action"
}
