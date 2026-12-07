// navigator.vibrate wrapper. Browsers block it until the page has had a user gesture (and log an
// intervention error), so we only call it once userActivation says the user has interacted.
import { settings } from '../game/settings.js';

export function vibrate(ms) {
  if (!settings.haptics) return;
  try {
    if (typeof navigator === 'undefined' || !navigator.vibrate) return;
    if (!navigator.userActivation || !navigator.userActivation.hasBeenActive) return;
    navigator.vibrate(ms);
  } catch (e) { /* unsupported or blocked */ }
}

// Haptics follow game events (hit 40ms, pickup 10ms, lane change 8ms).
export function bindHaptics(run) {
  run.on('hit', () => vibrate(40));
  run.on('pickup', () => vibrate(10));
  run.on('laneChange', () => vibrate(8));
  run.on('paceUp', () => vibrate([12, 40, 12]));
}
