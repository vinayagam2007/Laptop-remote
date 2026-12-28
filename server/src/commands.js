// Backwards-compatible shim. The real intent dictionary lives in ai/intentSchema.js
// and the Windows actions live in actions/windowsActions.js.
const { matchLocalIntent, normalize, INTENT_LIST } = require('./ai/intentSchema');
const { executeIntent } = require('./actions/windowsActions');
const { createPendingAction } = require('./confirmations');

const WAKE_WORD = /^(?:(?:hey|hi|hello|ok|okay)\s+)?(?:laptop|computer|assistant)[\s,.:!-]*/i;

function stripWakeWord(text) {
  return String(text || '').replace(WAKE_WORD, '').replace(/^[\s,.:!-]+/, '').trim();
}

function parseCommand(text, deviceId = null) {
  const match = matchLocalIntent(text);
  if (match.intent === 'UNKNOWN') return null;
  if (match.requiresConfirmation) {
    const actionId = deviceId ? createPendingAction(deviceId, match.intent) : null;
    return {
      action: match.intent.toLowerCase(),
      intent: match.intent,
      requiresConfirmation: true,
      actionId,
      message: match.intent === 'SHUTDOWN_LAPTOP'
        ? 'Are you sure you want to shut down your laptop?'
        : 'Are you sure you want to restart your laptop?',
      run: () => {},
    };
  }
  let result = null;
  return {
    action: match.intent.toLowerCase(),
    intent: match.intent,
    requiresConfirmation: false,
    get message() {
      return result ? result.message : (INTENT_LIST[match.intent].reply || 'Command sent');
    },
    get messageTa() {
      return result ? result.messageTa : (INTENT_LIST[match.intent].replyTa || '');
    },
    run: () => {
      result = executeIntent(match.intent);
      return result;
    },
  };
}

module.exports = { parseCommand, stripWakeWord, normalize, matchLocalIntent };
