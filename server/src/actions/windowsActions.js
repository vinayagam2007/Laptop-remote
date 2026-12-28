const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { INTENT_LIST } = require('../ai/intentSchema');

const MUSIC_EXTENSIONS = new Set(['.mp3', '.wav', '.m4a', '.flac', '.aac', '.ogg', '.wma']);
const PS_DIR = path.join(__dirname, '..', 'ps');

// Fixed targets only — spoken text is NEVER interpolated into a command.
const APP_TARGETS = {
  OPEN_CHROME: { exe: 'chrome.exe', fallback: 'https://www.google.com' },
  OPEN_VS_CODE: { exe: 'code', fallback: 'https://code.visualstudio.com' },
  OPEN_NOTEPAD: { exe: 'notepad.exe' },
  OPEN_CALCULATOR: { exe: 'calc.exe' },
  OPEN_TASK_MANAGER: { exe: 'taskmgr.exe' },
  OPEN_SETTINGS: { uri: 'ms-settings:' },
  OPEN_COMMAND_PROMPT: { exe: 'cmd.exe' },
  OPEN_TERMINAL: { exe: 'wt.exe', fallback: 'cmd.exe' },
  OPEN_SPOTIFY: { uri: 'spotify:', fallback: 'https://open.spotify.com' },
  OPEN_PAINT: { exe: 'mspaint.exe' },
  OPEN_WORD: { exe: 'winword.exe', fallback: 'https://www.office.com' },
  OPEN_EXCEL: { exe: 'excel.exe', fallback: 'https://www.office.com' },
  OPEN_POWERPOINT: { exe: 'powerpnt.exe', fallback: 'https://www.office.com' },
  OPEN_OUTLOOK: { exe: 'outlook.exe', fallback: 'https://outlook.office.com' },
  OPEN_FILE_EXPLORER: { exe: 'explorer.exe' },
};

const SITE_TARGETS = {
  OPEN_YOUTUBE: 'https://www.youtube.com',
  OPEN_GOOGLE: 'https://www.google.com',
  OPEN_GMAIL: 'https://mail.google.com',
  OPEN_GITHUB: 'https://github.com',
  OPEN_NETFLIX: 'https://www.netflix.com',
  OPEN_WHATSAPP: 'https://web.whatsapp.com',
};

const FOLDER_TARGETS = {
  OPEN_DOWNLOADS: 'Downloads',
  OPEN_DOCUMENTS: 'Documents',
  OPEN_PICTURES: 'Pictures',
  OPEN_DESKTOP: 'Desktop',
};

function launchDetached(command, args, windowsHide = true) {
  const child = spawn(command, args, {
    detached: true,
    stdio: 'ignore',
    windowsHide,
    shell: false,
  });
  child.on('error', (err) => console.error('Launch error:', err.message));
  child.unref();
}

function psQuote(value) {
  return `'${String(value).replace(/'/g, "''")}'`;
}

function runPs(script, args = [], timeout = 10000) {
  return execFileSync(
    'powershell.exe',
    ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(PS_DIR, script), ...args],
    { encoding: 'utf8', timeout }
  ).trim();
}

function reply(intent, message, data = null, ok = true) {
  const def = INTENT_LIST[intent] || {};
  return { ok, intent, message, messageTa: message ? (def.replyTa || message) : '', data };
}

function findFirstMusicFile(dir, depth = 0) {
  if (depth > 2) return null;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return null;
  }
  const files = entries
    .filter((entry) => entry.isFile() && MUSIC_EXTENSIONS.has(path.extname(entry.name).toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  if (files.length) return path.join(dir, files[0].name);
  for (const folder of entries.filter((e) => e.isDirectory() && !e.name.startsWith('.')).sort((a, b) => a.name.localeCompare(b.name))) {
    const found = findFirstMusicFile(path.join(dir, folder.name), depth + 1);
    if (found) return found;
  }
  return null;
}

function startProcessScript(target, fallback) {
  if (fallback) {
    return `try { Start-Process ${psQuote(target)} -ErrorAction Stop } catch { Start-Process ${psQuote(fallback)} }`;
  }
  return `Start-Process ${psQuote(target)}`;
}

function launchScript(script) {
  launchDetached('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script]);
}

function executeIntent(intent) {
  const def = INTENT_LIST[intent];
  if (!def) throw new Error('Unsupported intent');

  if (APP_TARGETS[intent]) {
    const target = APP_TARGETS[intent].exe || APP_TARGETS[intent].uri;
    launchScript(startProcessScript(target, APP_TARGETS[intent].fallback));
    return reply(intent, def.reply);
  }
  if (SITE_TARGETS[intent]) {
    launchScript(`Start-Process ${psQuote(SITE_TARGETS[intent])}`);
    return reply(intent, def.reply);
  }
  if (FOLDER_TARGETS[intent]) {
    const folder = path.join(os.homedir(), FOLDER_TARGETS[intent]);
    launchScript(`Start-Process -FilePath 'explorer.exe' -ArgumentList ${psQuote(`"${folder}"`)}`);
    return reply(intent, def.reply);
  }

  switch (intent) {
    case 'PLAY_MUSIC': {
      const musicFile = findFirstMusicFile(path.join(os.homedir(), 'Music'));
      const target = musicFile || 'https://music.youtube.com';
      launchScript(startProcessScript(target));
      return reply(intent, musicFile ? `Playing ${path.basename(musicFile)}` : 'Opening YouTube Music');
    }
    case 'VOLUME_UP':
    case 'VOLUME_DOWN':
    case 'VOLUME_MUTE':
    case 'VOLUME_UNMUTE': {
      const action = intent === 'VOLUME_UP' ? 'up'
        : intent === 'VOLUME_DOWN' ? 'down'
        : intent === 'VOLUME_MUTE' ? 'mute' : 'unmute';
      runPs('set-audio.ps1', ['-Action', action], 8000);
      return reply(intent, def.reply);
    }
    case 'TAKE_SCREENSHOT': {
      const output = runPs('screenshot.ps1', [], 15000);
      const file = output.split(/\r?\n/).pop().trim();
      return reply(intent, file ? `Screenshot saved: ${path.basename(file)}` : 'Screenshot saved to Pictures', { file });
    }
    case 'SHUTDOWN_LAPTOP':
      launchDetached('shutdown.exe', ['/s', '/t', '5']);
      return reply(intent, 'Shutting down in 5 seconds');
    case 'RESTART_LAPTOP':
      launchDetached('shutdown.exe', ['/r', '/t', '5']);
      return reply(intent, 'Restarting in 5 seconds');
    case 'LOCK_LAPTOP':
      launchDetached('rundll32.exe', ['user32.dll,LockWorkStation']);
      return reply(intent, def.reply);
    case 'SLEEP_LAPTOP':
      launchDetached('rundll32.exe', ['powrprof.dll,SetSuspendState', '0,1,0']);
      return reply(intent, def.reply);
    case 'CHECK_BATTERY': {
      const out = runPs('battery.ps1', [], 6000);
      const data = JSON.parse(out || '{}');
      if (!data.present) return reply(intent, 'No battery detected on this laptop', data, false);
      const message = `Battery is at ${data.percent} percent${data.charging ? ' and charging' : ''}`;
      return reply(intent, message, data);
    }
    case 'CHECK_LAPTOP_STATUS': {
      const out = runPs('system-status.ps1', [], 8000);
      const data = JSON.parse(out || '{}');
      const parts = [
        `${data.computer || 'Laptop'} is online`,
        data.batteryPercent !== null && data.batteryPercent !== undefined ? `battery ${data.batteryPercent} percent` : null,
        data.cpuPercent !== null && data.cpuPercent !== undefined ? `CPU ${data.cpuPercent} percent` : null,
        data.ramFreePercent !== null && data.ramFreePercent !== undefined ? `RAM ${data.ramFreePercent} percent free` : null,
        data.uptimeMinutes !== undefined ? `uptime ${data.uptimeMinutes} minutes` : null,
      ].filter(Boolean);
      return reply(intent, parts.join(', '), data);
    }
    case 'BRIGHTNESS_UP':
    case 'BRIGHTNESS_DOWN': {
      const out = runPs('set-brightness.ps1', ['-Action', intent === 'BRIGHTNESS_UP' ? 'up' : 'down'], 8000);
      if (out.includes('UNSUPPORTED')) {
        return reply(intent, 'Brightness control is not supported on this display', null, false);
      }
      return reply(intent, `${def.reply} (${out.replace('OK:', '')} percent)`);
    }
    case 'MEDIA_NEXT':
    case 'MEDIA_PREVIOUS':
    case 'MEDIA_PLAY_PAUSE': {
      const key = intent === 'MEDIA_NEXT' ? 'B1' : intent === 'MEDIA_PREVIOUS' ? 'B2' : 'B0';
      launchScript(
        'Add-Type -TypeDefinition ' +
        psQuote('using System; using System.Runtime.InteropServices; public class VoiceMedia { [DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo); }') +
        `; [VoiceMedia]::keybd_event(0x${key},0,0,[UIntPtr]::Zero); [VoiceMedia]::keybd_event(0x${key},0,2,[UIntPtr]::Zero)`
      );
      return reply(intent, def.reply);
    }
    case 'WHAT_TIME':
      return reply(intent, `It is ${new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`);
    case 'WHAT_DATE':
      return reply(intent, `Today is ${new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}`);
    default:
      throw new Error('Unsupported intent');
  }
}

module.exports = { executeIntent, APP_TARGETS, SITE_TARGETS, FOLDER_TARGETS, launchDetached, psQuote };
