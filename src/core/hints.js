import { tFor } from './i18n.js';
import { esc } from './ui.js';
import { tipsOn } from './tutorial.js';

// A line over somebody's own head, with their own buttons in it: what to do right now, one thing at a time, until they have done it.
// (Not with tutorials and tips off: Help me play.)

/** The same line as HTML for a screen that is shared out in cells (Kart Party, Space Race): at the bottom of the player's own. */
export function cellHint(scene, e, key) {
  return key && tipsOn(scene.game) ? `<div class="cell-hint"><span class="own-hint">${esc(tFor(e.p, key))}</span></div>` : '';
}

/** Keeps a hint inside the picture, and above the hint of somebody standing right beside them. */
function tidy(scene, e, at, width) {
  const half = e.hintW / 2 + 6;
  at.x = Math.max(half, Math.min(width - half, at.x));
  at.y = Math.max(e.hintH + 4, at.y);
  for (const o of scene.hinted) {
    if (o === e) break; // (the one who came first stays put)
    if (o.hintEl && o.hintAt && Math.abs(o.hintAt.x - at.x) < (o.hintW + e.hintW) / 2 + 4 && Math.abs(o.hintAt.y - at.y) < e.hintH + 3) at.y = o.hintAt.y - e.hintH - 4;
  }
  return (e.hintAt = at);
}

/** e: whoever it is for ({ p, css, hintKey, hintEl }); key: the text, or null for nothing; pos: where (THREE.Vector3). */
export function ownHint(scene, e, key, pos, vars) {
  if (!tipsOn(scene.game)) key = null;
  if (key !== e.hintKey) {
    e.hintKey = key;
    e.hintEl?.remove();
    e.hintEl = e.hintW = e.hintH = null;
    if (key) {
      e.hintEl = scene.game.ui.label('label own-hint');
      e.hintEl.style.cssText = `--c:${e.css || e.p.css}`;
      e.hintEl.textContent = tFor(e.p, key, vars);
    }
  }
  e.hintAt = null;
  if (!e.hintEl) return;
  (scene.hinted ??= new Set()).add(e);
  e.hintW ||= e.hintEl.offsetWidth; e.hintH ||= e.hintEl.offsetHeight;
  scene.game.ui.place(e.hintEl, pos, scene.camera, false, (at, w) => tidy(scene, e, at, w));
}

/** All of them away: the game is over, or everybody travels on. */
export function clearHints(scene) {
  for (const e of scene.hinted || []) { e.hintEl?.remove(); e.hintEl = e.hintKey = e.hintAt = null; }
}
