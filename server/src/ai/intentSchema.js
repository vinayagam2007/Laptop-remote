// Strict allowlist of intents. Gemini may ONLY return one of these strings;
// it never produces shell commands or file paths.
const INTENT_LIST = {
  // --- 24 core commands ---
  OPEN_CHROME: {
    patterns: [/\bchrome\b/, /க்ரோம்/],
    reply: 'Chrome successfully opened.', replyTa: 'Chrome வெற்றிகரமாக திறக்கப்பட்டது.',
  },
  OPEN_YOUTUBE: {
    patterns: [/\byou\s*tube\b|\byoutube\b/, /யூடியூப்/],
    reply: 'YouTube opened.', replyTa: 'YouTube திறக்கப்பட்டது.',
  },
  PLAY_MUSIC: {
    patterns: [/\bplay\s+(some\s+)?(music|song|songs)\b/, /\bmusic\s+(play\s+pannu|play\s+sei|open\s+pannu)\b/, /\bmusic\b/, /இசை/],
    reply: 'Playing music.', replyTa: 'இசை இயக்கப்படுகிறது.',
  },
  SHUTDOWN_LAPTOP: {
    patterns: [/\bshut\s*down\b/, /\blaptop\s+(shut\s*down|off)\b/, /அணை|அடை/],
    requiresConfirmation: true,
    reply: 'Shutdown confirmation requested.', replyTa: 'அணைப்பு உறுதிப்படுத்தல் கோரப்பட்டது.',
  },
  RESTART_LAPTOP: {
    patterns: [/\brestart\b|\breboot\b/, /மறுதொடக்கம்/],
    requiresConfirmation: true,
    reply: 'Restart confirmation requested.', replyTa: 'மறுதொடக்க உறுதிப்படுத்தல் கோரப்பட்டது.',
  },
  OPEN_VS_CODE: {
    patterns: [/\bvs\s*code\b|\bvisual\s+studio\s+code\b/, /வி\u200bஎஸ்\s*கோட்/],
    reply: 'VS Code opened.', replyTa: 'VS Code திறக்கப்பட்டது.',
  },
  VOLUME_UP: {
    patterns: [/\bvolume\s*(up|higher|louder|increase)\b/, /\b(increase|raise|turn\s+up)\s+(the\s+)?(volume|sound)\b/, /\bvolume\s+increase\s+pannu\b/, /\blouder\b/, /ஒலி\s*அதிகரி|ஒலி\s*கூட்டு/],
    reply: 'Volume increased.', replyTa: 'ஒலி அதிகரிக்கப்பட்டது.',
  },
  VOLUME_DOWN: {
    patterns: [/\bvolume\s*(down|lower|quieter|decrease)\b/, /\b(decrease|lower|turn\s+down)\s+(the\s+)?(volume|sound)\b/, /\bvolume\s+decrease\s+pannu\b/, /\bquieter\b/, /ஒலி\s*குறை|ஒலி\s*குறைக்கு/],
    reply: 'Volume decreased.', replyTa: 'ஒலி குறைக்கப்பட்டது.',
  },
  VOLUME_MUTE: {
    patterns: [/\bmute\s+(the\s+)?(volume|sound|laptop)?\b/, /\b(sound|volume)\s+mute\s+pannu\b/, /ஒலி\s*நிறுத்து|ஊன்மூட்டு/],
    reply: 'Volume muted.', replyTa: 'ஒலி அணைக்கப்பட்டது.',
  },
  VOLUME_UNMUTE: {
    patterns: [/\bunmute\b/, /\bun\s*mute\b/, /\b(unmute|volume\s+unmute)\b/, /ஒலி\s*மீண்டும்\s*இயக்கு|ஒலி\s*திற/],
    reply: 'Volume unmuted.', replyTa: 'ஒலி மீண்டும் இயக்கப்பட்டது.',
  },
  TAKE_SCREENSHOT: {
    patterns: [/\b(screen\s*shot|screenshot|screen\s+capture)\b/, /\bscreenshot\s+edu\b/, /படி|புகைப்படம்\s*எடு/],
    reply: 'Screenshot saved to Pictures.', replyTa: 'புகைப்படம் Pictures கோப்புறையில் சேமிக்கப்பட்டது.',
  },
  OPEN_DOWNLOADS: {
    patterns: [/\bdownloads?\b/, /பதிவிறக்கங்கள்/],
    reply: 'Downloads folder opened.', replyTa: 'பதிவிறக்கங்கள் கோப்புறை திறக்கப்பட்டது.',
  },
  OPEN_DOCUMENTS: {
    patterns: [/\bdocuments?\b/, /ஆவணங்கள்/],
    reply: 'Documents folder opened.', replyTa: 'ஆவணங்கள் கோப்புறை திறக்கப்பட்டது.',
  },
  OPEN_PICTURES: {
    patterns: [/\bpictures\b/, /படங்கள்/],
    reply: 'Pictures folder opened.', replyTa: 'படங்கள் கோப்புறை திறக்கப்பட்டது.',
  },
  OPEN_DESKTOP: {
    patterns: [/\bdesktop\b/, /டெஸ்க்டாப்/],
    reply: 'Desktop opened.', replyTa: 'டெஸ்க்டாப் திறக்கப்பட்டது.',
  },
  OPEN_FILE_EXPLORER: {
    patterns: [/\bfile\s+explorer\b|\bexplorer\b|\bmy\s+files\b/, /கோப்பு\s*நிர்வாகி/],
    reply: 'File Explorer opened.', replyTa: 'கோப்பு நிர்வாகி திறக்கப்பட்டது.',
  },
  OPEN_NOTEPAD: {
    patterns: [/\bnotepad\b|\btext\s+editor\b/, /நோட்பேட்/],
    reply: 'Notepad opened.', replyTa: 'Notepad திறக்கப்பட்டது.',
  },
  OPEN_CALCULATOR: {
    patterns: [/\bcalculator\b|\bcalc\b/, /கணக்கி/],
    reply: 'Calculator opened.', replyTa: 'கணக்கி திறக்கப்பட்டது.',
  },
  OPEN_SETTINGS: {
    patterns: [/\bsettings\b/, /அமைப்புகள்/],
    reply: 'Settings opened.', replyTa: 'அமைப்புகள் திறக்கப்பட்டது.',
  },
  LOCK_LAPTOP: {
    patterns: [/\block\b/, /லேப்டாப்\s*லாக்|பூட்டு/],
    reply: 'Laptop locked.', replyTa: 'லேப்டாப் பூட்டப்பட்டது.',
  },
  CHECK_BATTERY: {
    patterns: [/\bbattery\b|\bcharge\s+level\b/, /பேட்டரி/],
    reply: 'Checking battery.', replyTa: 'பேட்டரி நிலை பார்க்கப்படுகிறது.',
  },
  CHECK_LAPTOP_STATUS: {
    patterns: [/\blaptop\s+status\b|\bsystem\s+status\b|\bstatus\b|\bhow\s+is\s+the\s+laptop\b/, /லேப்டாப்\s*நிலை/],
    reply: 'Checking laptop status.', replyTa: 'லேப்டாப் நிலை பார்க்கப்படுகிறது.',
  },
  BRIGHTNESS_UP: {
    patterns: [/\bbrightness\s*(up|higher|increase)\b/, /\b(increase|raise)\s+(the\s+)?brightness\b/, /பிரகாசம்\s*அதிகரி|ஒளி\s*கூட்டு/],
    reply: 'Brightness increased.', replyTa: 'பிரகாசம் அதிகரிக்கப்பட்டது.',
  },
  BRIGHTNESS_DOWN: {
    patterns: [/\bbrightness\s*(down|lower|decrease)\b/, /\b(decrease|lower)\s+(the\s+)?brightness\b/, /பிரகாசம்\s*குறை|ஒளி\s*குறை/],
    reply: 'Brightness decreased.', replyTa: 'பிரகாசம் குறைக்கப்பட்டது.',
  },

  // --- Preserved extra intents from the existing working app ---
  OPEN_TASK_MANAGER: { patterns: [/\btask\s+manager\b/], reply: 'Task Manager opened.', replyTa: 'Task Manager திறக்கப்பட்டது.' },
  OPEN_COMMAND_PROMPT: { patterns: [/\bcommand\s+prompt\b|\bcmd\b/], reply: 'Command Prompt opened.', replyTa: 'Command Prompt திறக்கப்பட்டது.' },
  OPEN_TERMINAL: { patterns: [/\bterminal\b/], reply: 'Terminal opened.', replyTa: 'Terminal திறக்கப்பட்டது.' },
  OPEN_SPOTIFY: { patterns: [/\bspotify\b/], reply: 'Spotify opened.', replyTa: 'Spotify திறக்கப்பட்டது.' },
  OPEN_PAINT: { patterns: [/\bpaint\b/], reply: 'Paint opened.', replyTa: 'Paint திறக்கப்பட்டது.' },
  OPEN_WORD: { patterns: [/\bword\b/], reply: 'Word opened.', replyTa: 'Word திறக்கப்பட்டது.' },
  OPEN_EXCEL: { patterns: [/\bexcel\b/], reply: 'Excel opened.', replyTa: 'Excel திறக்கப்பட்டது.' },
  OPEN_POWERPOINT: { patterns: [/\bpower\s*point\b|\bpowerpoint\b/], reply: 'PowerPoint opened.', replyTa: 'PowerPoint திறக்கப்பட்டது.' },
  OPEN_OUTLOOK: { patterns: [/\boutlook\b/], reply: 'Outlook opened.', replyTa: 'Outlook திறக்கப்பட்டது.' },
  OPEN_GOOGLE: { patterns: [/\bgoogle\b(?!\s*(drive|news|chrome))/], reply: 'Google opened.', replyTa: 'Google திறக்கப்பட்டது.' },
  OPEN_GMAIL: { patterns: [/\b(gmail|mail)\b/], reply: 'Gmail opened.', replyTa: 'Gmail திறக்கப்பட்டது.' },
  OPEN_GITHUB: { patterns: [/\bgit\s*hub\b|\bgithub\b/], reply: 'GitHub opened.', replyTa: 'GitHub திறக்கப்பட்டது.' },
  OPEN_NETFLIX: { patterns: [/\bnetflix\b/], reply: 'Netflix opened.', replyTa: 'Netflix திறக்கப்பட்டது.' },
  OPEN_WHATSAPP: { patterns: [/\bwhatsapp\b/], reply: 'WhatsApp Web opened.', replyTa: 'WhatsApp Web திறக்கப்பட்டது.' },
  SLEEP_LAPTOP: { patterns: [/\b(sleep|hibernate)\b/, /உறங்கு/], reply: 'Putting the laptop to sleep.', replyTa: 'லேப்டாப் உறக்கநிலைக்கு மாற்றப்படுகிறது.' },
  MEDIA_NEXT: { patterns: [/\bnext\s+(song|track|video)\b|\bskip\s+(song|track)\b/], reply: 'Skipping to next track.', replyTa: 'அடுத்த பாடல் தொடங்குகிறது.' },
  MEDIA_PREVIOUS: { patterns: [/\b(previous|prev)\s+(song|track|video)\b/], reply: 'Going to previous track.', replyTa: 'முந்தைய பாடல் தொடங்குகிறது.' },
  MEDIA_PLAY_PAUSE: { patterns: [/\b(pause|play|resume)\s+(the\s+)?(music|song|video|media|playback)\b/], reply: 'Toggling playback.', replyTa: 'இசை இயக்கம் மாற்றப்பட்டது.' },
  WHAT_TIME: { patterns: [/\bwhat\s+time\b|\btime\b/, /நேரம்/], reply: 'Checking time.', replyTa: 'நேரம் பார்க்கப்படுகிறது.' },
  WHAT_DATE: { patterns: [/\bwhat\s+date\b|\btoday\b|\bdate\b/, /தேதி/], reply: 'Checking date.', replyTa: 'தேதி பார்க்கப்படுகிறது.' },
};

const ALLOWED_INTENTS = Object.keys(INTENT_LIST);
const CORE_INTENTS = ALLOWED_INTENTS.slice(0, 24);
const CONFIRMATION_INTENTS = ALLOWED_INTENTS.filter((name) => INTENT_LIST[name].requiresConfirmation);

const DESTRUCTIVE_GUARD = /\b(close|exit|quit|kill|uninstall|delete|format|erase|remove\s+file)\b|நீக்கு|மூடு/;
const WAKE_WORD = /^(?:(?:hey|hi|hello|ok|okay)\s+)?(?:laptop|computer|assistant)[\s,.:!-]*/i;

function normalize(text) {
  return String(text || '')
    .replace(WAKE_WORD, '')
    .toLowerCase()
    .replace(/[\u200b-\u200d]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Order matters: specific intents before general ones, and unmute before mute.
const MATCH_ORDER = [
  'VOLUME_UNMUTE', 'VOLUME_MUTE',
  'SHUTDOWN_LAPTOP', 'RESTART_LAPTOP', 'LOCK_LAPTOP', 'SLEEP_LAPTOP',
  'VOLUME_UP', 'VOLUME_DOWN',
  'BRIGHTNESS_UP', 'BRIGHTNESS_DOWN',
  'TAKE_SCREENSHOT',
  'CHECK_BATTERY', 'CHECK_LAPTOP_STATUS',
  'OPEN_DOWNLOADS', 'OPEN_DOCUMENTS', 'OPEN_PICTURES', 'OPEN_DESKTOP',
  'OPEN_FILE_EXPLORER', 'OPEN_VS_CODE', 'OPEN_CHROME', 'OPEN_YOUTUBE',
  'PLAY_MUSIC', 'MEDIA_NEXT', 'MEDIA_PREVIOUS', 'MEDIA_PLAY_PAUSE',
  'OPEN_NOTEPAD', 'OPEN_CALCULATOR', 'OPEN_SETTINGS', 'OPEN_TASK_MANAGER',
  'OPEN_COMMAND_PROMPT', 'OPEN_TERMINAL', 'OPEN_SPOTIFY', 'OPEN_PAINT',
  'OPEN_WORD', 'OPEN_EXCEL', 'OPEN_POWERPOINT', 'OPEN_OUTLOOK',
  'OPEN_GOOGLE', 'OPEN_GMAIL', 'OPEN_GITHUB', 'OPEN_NETFLIX', 'OPEN_WHATSAPP',
  'WHAT_TIME', 'WHAT_DATE',
];

function matchLocalIntent(text) {
  const phrase = normalize(text);
  if (!phrase || phrase.length > 200) {
    return { intent: 'UNKNOWN', confidence: 0, requiresConfirmation: false, source: 'local' };
  }
  if (DESTRUCTIVE_GUARD.test(phrase)) {
    return { intent: 'UNKNOWN', confidence: 0, requiresConfirmation: false, source: 'local' };
  }
  for (const intent of MATCH_ORDER) {
    const def = INTENT_LIST[intent];
    if (def.patterns.some((pattern) => pattern.test(phrase))) {
      return {
        intent,
        confidence: 0.95,
        requiresConfirmation: Boolean(def.requiresConfirmation),
        source: 'local',
      };
    }
  }
  return { intent: 'UNKNOWN', confidence: 0, requiresConfirmation: false, source: 'local' };
}

function isValidIntent(intent) {
  return typeof intent === 'string' && Object.prototype.hasOwnProperty.call(INTENT_LIST, intent);
}

module.exports = {
  INTENT_LIST,
  ALLOWED_INTENTS,
  CORE_INTENTS,
  CONFIRMATION_INTENTS,
  matchLocalIntent,
  isValidIntent,
  normalize,
};
