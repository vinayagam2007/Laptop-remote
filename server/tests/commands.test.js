const test = require('node:test');
const assert = require('node:assert/strict');
const {
  ALLOWED_INTENTS,
  CORE_INTENTS,
  CONFIRMATION_INTENTS,
  matchLocalIntent,
  isValidIntent,
} = require('../src/ai/intentSchema');

test('strict allowlist contains 24 core intents and only shutdown/restart need confirmation', () => {
  assert.equal(CORE_INTENTS.length, 24);
  assert.equal(new Set(ALLOWED_INTENTS).size, ALLOWED_INTENTS.length);
  assert.deepEqual(CONFIRMATION_INTENTS, ['SHUTDOWN_LAPTOP', 'RESTART_LAPTOP']);
});

test('all 24 core commands match English phrases', () => {
  const samples = {
    OPEN_CHROME: 'Open Chrome',
    OPEN_YOUTUBE: 'Open YouTube',
    PLAY_MUSIC: 'Play music',
    SHUTDOWN_LAPTOP: 'Shutdown laptop',
    RESTART_LAPTOP: 'Restart laptop',
    OPEN_VS_CODE: 'Open VS Code',
    VOLUME_UP: 'Increase volume',
    VOLUME_DOWN: 'Decrease volume',
    VOLUME_MUTE: 'Mute volume',
    VOLUME_UNMUTE: 'Unmute volume',
    TAKE_SCREENSHOT: 'Take screenshot',
    OPEN_DOWNLOADS: 'Open Downloads',
    OPEN_DOCUMENTS: 'Open Documents',
    OPEN_PICTURES: 'Open Pictures',
    OPEN_DESKTOP: 'Open Desktop',
    OPEN_FILE_EXPLORER: 'Open File Explorer',
    OPEN_NOTEPAD: 'Open Notepad',
    OPEN_CALCULATOR: 'Open Calculator',
    OPEN_SETTINGS: 'Open Settings',
    LOCK_LAPTOP: 'Lock laptop',
    CHECK_BATTERY: 'Check battery percentage',
    CHECK_LAPTOP_STATUS: 'Check laptop status',
    BRIGHTNESS_UP: 'Increase brightness',
    BRIGHTNESS_DOWN: 'Decrease brightness',
  };
  for (const [intent, phrase] of Object.entries(samples)) {
    const result = matchLocalIntent(phrase);
    assert.equal(result.intent, intent, `${phrase} -> ${intent}`);
    assert.equal(result.requiresConfirmation, CONFIRMATION_INTENTS.includes(intent));
    assert.ok(isValidIntent(result.intent));
  }
});

test('Tamil, Tanglish and natural variations match', () => {
  const samples = [
    ['Chrome open pannu', 'OPEN_CHROME'],
    ['Chrome ah open sei', 'OPEN_CHROME'],
    ['YouTube open pannu', 'OPEN_YOUTUBE'],
    ['Volume increase pannu', 'VOLUME_UP'],
    ['Laptop lock pannu', 'LOCK_LAPTOP'],
    ['Screenshot edu', 'TAKE_SCREENSHOT'],
    ['Hey Laptop, Open Chrome', 'OPEN_CHROME'],
    ['க்ரோம் திற', 'OPEN_CHROME'],
    ['ஒலி அதிகரி', 'VOLUME_UP'],
    ['படி', 'TAKE_SCREENSHOT'],
    ['இசை', 'PLAY_MUSIC'],
    ['பேட்டரி', 'CHECK_BATTERY'],
  ];
  for (const [phrase, intent] of samples) {
    assert.equal(matchLocalIntent(phrase).intent, intent, `${phrase} -> ${intent}`);
  }
});

test('unknown and destructive phrases fall back safely', () => {
  for (const phrase of ['random conversation', 'close chrome', 'delete my files', 'uninstall something', '', 'x'.repeat(300)]) {
    const result = matchLocalIntent(phrase);
    assert.equal(result.intent, 'UNKNOWN', phrase);
    assert.equal(result.requiresConfirmation, false);
  }
});
