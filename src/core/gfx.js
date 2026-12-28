// Simple graphics: this device's choice (a slow device is slow for everyone). The island (its own repo) has more to choose
// from and keeps it in the same place, so what is there already is kept.

const KEY = 'couch.gfx';

function saved() {
  try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
}

export const simpleGraphics = () => saved().simple === true;

export function setSimpleGraphics(simple) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...saved(), simple, auto: false })); } catch { /* storage unavailable */ }
}
