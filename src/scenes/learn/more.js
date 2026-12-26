import * as THREE from 'three';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { makeGrumble } from '../../core/critters.js';
import { addStrings, t } from '../../core/i18n.js';

// What the learning games share beyond "find the answer":
//  - rows: three right answers in a row give a bonus point, and the next tasks get a twist (each game has its own);
//    a wrong one only breaks the row, it never takes a point away
//  - the answer thief: a masked grumble that sneaks in, grabs an answer and runs for the fence. Catch it for a point.
// The learning games are in Norwegian in both languages (they teach Norwegian).

const S = {
  'learn.row': '{n} på rad! +1',
  'learn.thief': 'Svartyven! Løp og ta den før den når gjerdet!',
  'learn.caught': 'Tatt! +1',
  'learn.away': 'Svartyven slapp unna!',
};
addStrings({ en: S, no: S });

/** The stars for a learning game with a last act: five for winning it. On a child's own island only a win gives stars. */
export const actStars = (scene, won) => (won ? 5 : scene.game.solo ? 0 : 3);
/** The star on the best player's card: together it goes to the best score, on a child's own island only to a win. */
export const actCrown = (scene, won) => !!won || !scene.game.solo;

/** A right answer: the row grows. Returns true when it earns the bonus point (every third). */
export function rowUp(e) {
  e.row = (e.row || 0) + 1;
  e.bestRow = Math.max(e.bestRow || 0, e.row);
  e.step = Math.floor(e.row / 3);
  return e.row % 3 === 0;
}

/** A wrong answer: the row starts over, and the tasks step down one notch, not all the way. */
export function rowBreak(e) {
  e.step = Math.max(0, (e.step || 0) - 1);
  e.row = e.step * 3;
}

/** Three small stars on a player's card: how far the row has come. */
export function rowStars(e) {
  const n = (e.row || 0) % 3 || (e.row && e.doneT > 0 ? 3 : 0);
  return `<span class="edu-row">${[0, 1, 2].map((i) => `<i class="${i < n ? 'on' : ''}">★</i>`).join('')}</span>`;
}

function makeThief() {
  const g = makeGrumble(0x5a5470);
  // a burglar's mask and a sack
  const mask = new THREE.Mesh(sharedGeo('ltMask', () => new THREE.TorusGeometry(0.4, 0.085, 8, 24)), toon(COLORS.ink));
  mask.rotation.x = Math.PI / 2;
  mask.position.y = 0.6;
  mask.scale.set(1, 1, 1.1);
  const cap = new THREE.Mesh(sharedGeo('ltCap', () => new THREE.SphereGeometry(0.33, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), toon(0xff5d73));
  cap.position.y = 0.76;
  const sack = new THREE.Mesh(sharedGeo('ltSack', () => new THREE.SphereGeometry(0.28, 12, 10)), toon(0xd9a066));
  sack.position.set(0, 0.5, -0.5);
  sack.castShadow = true;
  g.add(mask, cap, sack);
  g.scale.setScalar(1.35);
  return g;
}

/**
 * The answer thief. host: { ents, HW, HD, parent, items(), take(item) (off the field, its mesh comes along),
 * drop(value, x, z), caught(e), say(text), audio, burst(x, z) }.
 */
export class AnswerThief {
  constructor(host, first = 14) {
    this.host = host;
    this.wait = first;
    this.state = 'away';
    this.g = makeThief();
    this.g.visible = false;
    host.parent.add(this.g);
    this.time = 0;
    this.visits = 0;
  }

  enter() {
    const H = this.host;
    this.side = Math.random() < 0.5 ? -1 : 1;
    this.x = this.side * (H.HW + 1.5);
    this.z = (Math.random() - 0.5) * H.HD;
    this.state = 'sneak';
    this.target = null;
    this.g.visible = true;
    this.visits++;
    H.audio.play('emoteLaugh');
    if (this.visits === 1) H.say(t('learn.thief'));
  }

  leave() {
    this.state = 'away';
    this.g.visible = false;
    this.wait = 15 + Math.random() * 9;
    if (this.load) { this.load.mesh.removeFromParent(); this.load = null; }
  }

  /** Off the field for good (the finale starts). */
  stop() {
    this.leave();
    this.wait = Infinity;
  }

  walk(tx, tz, speed, dt) {
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz) || 1;
    this.x += (dx / d) * Math.min(d, speed * dt);
    this.z += (dz / d) * Math.min(d, speed * dt);
    this.g.rotation.y = Math.atan2(dx, dz);
    return d < 0.35;
  }

  update(dt, playing) {
    const H = this.host;
    this.time += dt;
    if (this.state === 'away') {
      if (playing) this.wait -= dt;
      if (this.wait <= 0 && H.items().length > 4) this.enter();
      return;
    }
    if (this.state === 'dizzy') {
      this.dizzy -= dt;
      this.g.rotation.y += dt * 14;
      this.g.position.y = Math.max(0, Math.sin((1 - this.dizzy) * Math.PI) * 0.9);
      if (this.dizzy <= 0) { H.burst(this.x, this.z); this.leave(); }
      return;
    }
    if (this.state === 'sneak') {
      if (!this.target || !H.items().includes(this.target)) {
        const list = H.items();
        this.target = list[Math.floor(Math.random() * list.length)];
        if (!this.target) return;
      }
      if (this.walk(this.target.x, this.target.z, 3.1, dt)) {
        const it = this.target;
        this.target = null;
        H.take(it);
        this.load = it;
        this.g.add(it.mesh);
        it.mesh.position.set(0, 1.75, -0.1);
        it.mesh.scale.setScalar((it.w || 1.7) > 2.5 ? 0.42 : 0.62);
        it.mesh.rotation.set(0.5, 0, 0);
        this.state = 'run';
        this.exit = this.x > 0 ? -1 : 1; // the long way: there is time to catch it
        H.audio.play('whoosh');
      }
    } else if (this.state === 'run') {
      // it dodges sideways when somebody is close
      let near = null, nd = 3.2;
      for (const e of H.ents) { const d = Math.hypot(e.x - this.x, e.z - this.z); if (d < nd) { nd = d; near = e; } }
      const dodge = near ? Math.sign(this.z - near.z || 1) * (3.4 - nd) * 1.6 : Math.sin(this.time * 2) * 0.8;
      const tz = THREE.MathUtils.clamp(this.z + dodge, -H.HD + 0.7, H.HD - 1.6);
      this.walk(this.x + this.exit * 3, tz, 4.5, dt);
      if (Math.abs(this.x) > H.HW + 1.4) { H.audio.play('bump'); if (this.visits < 3) H.say(t('learn.away')); this.leave(); return; }
    }
    // over the fence with a hop
    const over = Math.max(0, 1 - Math.abs(Math.abs(this.x) - H.HW - 0.4));
    this.g.position.set(this.x, over * 0.9 + Math.abs(Math.sin(this.time * 11)) * 0.16, this.z);
    if (playing) {
      for (const e of H.ents) {
        if (Math.hypot(e.x - this.x, e.z - this.z) > 1.05) continue;
        if (this.load) { const v = this.load.value; this.load.mesh.removeFromParent(); this.load = null; H.drop(v, this.x, this.z); }
        this.state = 'dizzy';
        this.dizzy = 1;
        H.caught(e, this.x, this.z);
        break;
      }
    }
  }
}

/** A round, flat red stripe on the field: something is about to roll along here. */
export function makeStripe(w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: 0xff3b54, transparent: true, opacity: 0.35, depthWrite: false }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  return m;
}

