import { tFor } from './i18n.js';
import { tipsOn } from './tutorial.js';

// A line over somebody's own head, with their own buttons in it: what to do right now, one thing at a time, until they have done it.
// (Not with tutorials and tips off: Help me play.)

/** e: whoever it is for ({ p, css, hintKey, hintEl }); key: the text, or null for nothing; pos: where (THREE.Vector3). */
export function ownHint(scene, e, key, pos, vars) {
  if (!tipsOn(scene.game)) key = null;
  if (key !== e.hintKey) {
    e.hintKey = key;
    e.hintEl?.remove();
    e.hintEl = null;
    if (key) {
      e.hintEl = scene.game.ui.label('label own-hint');
      e.hintEl.style.cssText = `--c:${e.css}`;
      e.hintEl.textContent = tFor(e.p, key, vars);
    }
  }
  if (e.hintEl) scene.game.ui.place(e.hintEl, pos, scene.camera);
}
