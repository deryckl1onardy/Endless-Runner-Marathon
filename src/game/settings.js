// Small persisted settings store (localStorage): sound and haptics toggles.
const KEY = 'laritrus.settings.v1';
const defaults = { haptics: true, sound: true };

function load() {
  try { return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch (e) { return { ...defaults }; }
}

export const settings = load();

export function setSetting(k, v) {
  settings[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) { /* storage unavailable */ }
}
