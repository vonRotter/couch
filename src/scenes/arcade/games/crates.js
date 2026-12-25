import * as THREE from 'three';
import { t } from '../../../core/i18n.js';
import { Character } from '../../../core/character.js';
import { markA11y } from '../../../core/outline.js';
import { PLAYER_COLORS } from '../../../core/palette.js';
import { M, BOX, CYL, CONE, glow, cx, cz } from './util.js';
import { CRATE_LEVELS, CRATE_PAR, parseCrates, shove, boxAt, allDone } from './cratelevels.js';

// Crate Shove (box pushing): push every crate onto a glowing spot on the dock. Crates can only be pushed, never
// pulled, so a crate in a corner is stuck: think first, then push. [A] takes a move back (as often as you like),
// [B] twice starts the level again. From level 11 there is ice (a shoved crate slides on), from 16 holes (a crate
// fills one), and then both. The levels and the rules are in cratelevels.js. Teaches planning ahead, and that undo is a tool, not a failure. The levels
// were made for this game and checked with a solver (tests/arcade); a level done counts, best = levels cleared.
// Puzzle: one level of its own (puzzles.js).

export { CRATE_LEVELS, parseCrates };

export class CratesGame {
  constructor(kit) {
    this.kit = kit;
    const P = kit.puzzle;
    this.level = Math.min(kit.level || 0, CRATE_LEVELS.length - 1);
    this.levelCount = CRATE_LEVELS.length;
    this.L = parseCrates(P?.crates || CRATE_LEVELS[this.level]);
    const L = this.L;
    this.w = L.W; this.h = L.H;
    const root = kit.root;
    const X = (c) => cx(c, L.W), Z = (r) => cz(r, L.H);
    for (const n of L.floor) {
      const c = n % L.W, r = Math.floor(n / L.W), odd = (c + r) % 2;
      if (L.isHole.has(n)) { // dark water between the planks, with a pale rim
        root.add(M(BOX(1, 0.06, 1), 0xf3e2c0, X(c), -0.03, Z(r)), M(BOX(0.84, 0.06, 0.84), 0x16324f, X(c), -0.005, Z(r)));
        continue;
      }
      const ice = L.isIce.has(n);
      root.add(M(BOX(0.98, 0.1, 0.98), ice ? (odd ? 0xbfeaff : 0xaee0fa) : odd ? 0xd8a874 : 0xcf9d68, X(c), -0.02, Z(r)));
      if (ice) for (const k of [-0.16, 0.12]) { const m = M(BOX(0.05, 0.02, 0.42), 0xffffff, X(c) + k, 0.04, Z(r) + k * 0.6); m.rotation.y = -0.7; root.add(m); }
    }
    for (const [c, r] of L.wall) {
      const g = new THREE.Group();
      g.add(M(BOX(1, 0.8, 1), 0x8a8fa8), M(BOX(0.7, 0.12, 0.7), 0x9fa5c0, 0, 0.44, 0));
      g.position.set(X(c), 0.4, Z(r));
      root.add(g);
    }
    this.spots = L.goals.map(([c, r]) => {
      const s = new THREE.Group();
      s.add(M(CYL(0.4, 0.4, 0.06, 20), glow(0x3ddc97, 0x0e5a38)), M(CYL(0.22, 0.22, 0.08, 16), 0xffffff, 0, 0.01, 0));
      s.position.set(X(c), 0.05, Z(r));
      root.add(s);
      return s;
    });
    this.crateM = L.boxes.map(() => {
      const g = new THREE.Group();
      const body = M(BOX(0.82, 0.78, 0.82), 0xc68a52);
      g.add(body);
      for (const s of [-1, 1]) { const b = M(BOX(0.95, 0.1, 0.12), 0x8a5a32); b.rotation.y = s * Math.PI / 4; b.position.y = 0.4; g.add(b); }
      const star = M(CONE(0.22, 0.14, 5), glow(0xffd23f, 0x6a5000), 0, 0.5, 0); // on a spot: a star on top (not colour only)
      g.add(star);
      g.userData = { body, star };
      markA11y(g, 'item', [body]);
      root.add(g);
      return g;
    });
    const p = kit.p;
    this.bean = new Character(p?.color ?? PLAYER_COLORS[0].hex, { hat: p?.hat ?? 0 });
    this.bean.group.scale.setScalar(0.62);
    root.add(this.bean.group);
    this.reset();
  }

  reset() {
    const L = this.L;
    this.pos = [...L.p];
    this.from = [...L.p];
    this.boxes = L.boxes.map((b) => [...b]);
    this.boxFrom = this.boxes.map((b) => [...b]);
    this.sunk = this.boxes.map(() => false);
    this.hist = [];
    this.moves = 0;
    this.undos = 0;
    this.restarts = this.restarts || 0;
    this.k = 1;
    this.state = 'play';
    this.tryT = 0;
    this.again = 0;
    this.place();
  }

  get S() { return { p: this.pos, boxes: this.boxes, sunk: this.sunk }; }
  onGoal(c, r) { return this.L.goals.some(([x, y]) => x === c && y === r); }
  get done() { return allDone(this.L, this.S); }

  walk(dx, dy) {
    const [c, r] = this.pos;
    this.bean.face(dx, dy);
    const m = shove(this.L, this.S, dx, dy);
    if (!m) { this.kit.sfx('bump'); return; }
    const { p: n, bi, to: b2 } = m;
    this.boxFrom = this.boxes.map((b) => [...b]);
    if (bi >= 0) {
      this.hist.push({ p: [c, r], bi, b: [...this.boxes[bi]] });
      this.boxes[bi] = b2;
      this.sunk[bi] = m.sinks;
      this.slide = Math.abs(b2[0] - n[0]) + Math.abs(b2[1] - n[1]);
      this.kit.sfx(m.sinks ? 'splat' : this.slide > 1 ? 'whoosh' : 'dash');
      if (m.sinks) this.kit.puff(cx(b2[0], this.L.W), cz(b2[1], this.L.H), 0x8fd8ff);
      this.kit.did('push');
      if (this.onGoal(...b2)) { this.kit.tone(79, 0.18); this.kit.puff(cx(b2[0], this.L.W), cz(b2[1], this.L.H), 0x3ddc97); }
    } else this.hist.push({ p: [c, r], bi: -1 });
    this.from = [c, r];
    this.pos = n;
    this.k = 0;
    this.moves++;
    this.kit.did('walk');
    if (this.done) { this.state = this.kit.puzzle ? 'won' : 'level'; this.kit.sfx('star'); }
  }

  undo() {
    const h = this.hist.pop();
    if (!h) { this.kit.sfx('bump'); return; }
    this.boxFrom = this.boxes.map((b) => [...b]);
    this.from = [...this.pos];
    this.pos = h.p;
    if (h.bi >= 0) { this.boxes[h.bi] = h.b; this.sunk[h.bi] = false; }
    this.k = 0.4;
    this.moves = Math.max(0, this.moves - 1);
    this.undos++;
    this.kit.sfx('select');
    this.kit.did('undo');
  }

  update(dt, I) {
    if (!this.told) { // what is new on this level, once
      this.told = true;
      const first = !this.kit.puzzle && ({ 10: 'ice', 15: 'hole', 18: 'both' })[this.level];
      if (first) this.kit.toast(t(`arc.crates.${first}`));
    }
    this.tryT += dt;
    if (this.tryT > (this.kit.puzzle ? 30 : 60)) { this.tryT = 0; this.kit.fail('any'); }
    if (this.again > 0) this.again -= dt;
    if (I.aPressed) this.undo();
    else if (I.bPressed) {
      if (this.again > 0) { this.restarts++; this.kit.fail('any'); this.reset(); this.kit.sfx('whoosh'); this.kit.did('restart'); return; }
      this.again = 2;
      this.kit.sfx('select');
    } else if (this.k >= 1) {
      if (I.repX) this.walk(I.repX, 0);
      else if (I.repY) this.walk(0, -I.repY);
    }
    this.k = Math.min(1, this.k + dt * 9);
    this.place(dt);
  }

  place(dt = 0) {
    const L = this.L, k = this.k;
    const X = (c) => cx(c, L.W), Z = (r) => cz(r, L.H);
    this.bean.group.position.set(X(this.from[0] + (this.pos[0] - this.from[0]) * k), 0.05, Z(this.from[1] + (this.pos[1] - this.from[1]) * k));
    this.bean.update(dt, { moving: k < 1 ? 1 : 0, grounded: true });
    this.boxes.forEach(([c, r], i) => {
      const f = this.boxFrom[i] || [c, r];
      const g = this.crateM[i];
      const far = Math.abs(c - f[0]) + Math.abs(r - f[1]) > 1.5; // on the ice: a longer way in the same time, easing out
      const e = far ? 1 - (1 - k) * (1 - k) : k;
      g.position.set(X(f[0] + (c - f[0]) * e), this.sunk[i] ? 0.4 - 0.76 * Math.max(0, k * 2 - 1) : 0.4, Z(f[1] + (r - f[1]) * e));
      const on = !this.sunk[i] && this.onGoal(c, r);
      g.userData.star.visible = on;
      g.userData.body.material = on ? glow(0x9be36a, 0x204a10) : glow(0xc68a52, 0x000000);
    });
  }

  idle(dt) { this.place(dt); }

  hud() {
    const h = [[t('arc.crates.moves'), this.moves]];
    if (!this.kit.puzzle) h.unshift([t('arc.level'), this.level + 1]);
    if (!this.kit.puzzle) h.push([t('arc.lights.par'), CRATE_PAR[this.level]]);
    if (this.again > 0) h.push([t('arc.crates.again'), '']);
    return h;
  }
  goalText() { const n = this.L.goals.filter(([c, r]) => boxAt(this.S, c, r) >= 0).length; return t('arc.crates.goal', { got: n, n: this.L.goals.length }); }
  keys() { return 'arc.crates.keys'; }
  levelText() {
    const par = CRATE_PAR[this.level], s = this.undos ? t('arc.crates.doneUndo', { n: this.moves }) : t('arc.crates.doneClean', { n: this.moves });
    return `${s} ${this.moves <= par ? t('arc.crates.fewest') : t('arc.crates.par', { n: par })}`;
  }

  steps() {
    return [
      { key: 'arc.crates.t1', on: 'push' },
      { key: 'arc.crates.t2', on: 'undo' },
      { key: 'arc.crates.t3', time: 5 },
    ];
  }

  stats() {
    const clean = this.undos === 0 && this.restarts === 0;
    return { bonus: this.moves <= CRATE_PAR[this.level] ? 1 : 0, mastery: [2, 5, 8].filter((n) => this.level >= n).map((n) => `lv${n + 1}`), trials: this.level >= 3 && clean && !this.kit.puzzle ? ['crates.noundo'] : [] };
  }
}
