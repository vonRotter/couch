import { Character } from './character.js';
import { makeGrumble } from './critters.js';
import { snap } from './snap.js';

const MADE = new Map(); // look -> data URL

/** A small picture of a player as they look now, with their hat on; without a player: a grumble in that colour. */
export function portrait(renderer, p, css) {
  const key = p ? `${p.animal}|${p.color}|${p.hat}` : css;
  if (!MADE.has(key)) {
    let obj;
    if (p) { const ch = new Character(p.color, { hat: p.hat, animal: p.animal }); ch.group.rotation.y = -0.3; obj = ch.group; } else obj = makeGrumble(css);
    MADE.set(key, snap(renderer, obj, { tilt: 0.16, fill: 0.92, size: 240 }));
  }
  return MADE.get(key);
}
