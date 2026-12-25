import * as THREE from 'three';
import { t } from '../../../core/i18n.js';
import { Character } from '../../../core/character.js';
import { markA11y } from '../../../core/outline.js';
import { seeded } from '../../../core/world.js';
import { PLAYER_COLORS } from '../../../core/palette.js';
import { mazeExtras } from './mazeextras.js';
import { M, BOX, SPH, CYL, CONE, TOR, glow, eyes, cx, cz } from './util.js';

// Tunnel Trek (a maze): walk your own bean through dark tunnels to the lantern at the far end. Only what your
// little light shows can be seen, but tunnels you have walked stay drawn (a map in your head, and on the
// screen); [B] lights up the whole map for a moment (three peeks a level). Teaches finding a way and reading a
// map. The mazes are the same every time (made from the level number), so a hard one can be learned. No timer;
// bumping into a wall only counts a bump (a maze without a bump is Coach's trial). Later mazes have crystals, gates
// with keys, loops, and moles that blow out your lamp (mazeextras.js): then the map you had drawn is gone.
// Puzzle: one maze of its own.

export const MAZE_LEVELS = 20;
const GATES = [0x4cc9f0, 0xff8fc8]; // the round one and the square one
const MOLE_STEP = 0.46;
const LIGHT = 2.6;
const PEEK = 2.5;

/** Rooms (w x h) for a level: 4x4, 5x4, 5x5, 6x5 ... up to 10x8. */
export function mazeSize(n) { return { w: Math.min(10, 4 + Math.ceil(n / 2)), h: Math.min(8, 4 + Math.floor(n / 2)) }; }

/** A maze as tiles (1 wall, 0 tunnel) of (2w+1) x (2h+1): a backtracker on rooms, seeded. Start top-left, end bottom-right. */
export function makeMaze(w, h, seed) {
  const rnd = seeded(seed);
  const W = w * 2 + 1, H = h * 2 + 1;
  const g = Array.from({ length: H }, () => Array(W).fill(1));
  const seen = new Set();
  const stack = [[0, 0]];
  seen.add('0,0');
  g[1][1] = 0;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const next = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => [x + dx, y + dy, dx, dy]).filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < w && ny < h && !seen.has(`${nx},${ny}`));
    if (!next.length) { stack.pop(); continue; }
    const [nx, ny, dx, dy] = next[Math.floor(rnd() * next.length)];
    g[y * 2 + 1 + dy][x * 2 + 1 + dx] = 0;
    g[ny * 2 + 1][nx * 2 + 1] = 0;
    seen.add(`${nx},${ny}`);
    stack.push([nx, ny]);
  }
  return { g, W, H, start: { c: 1, r: 1 }, end: { c: W - 2, r: H - 2 } };
}

export class MazeGame {
  constructor(kit) {
    this.kit = kit;
    const P = kit.puzzle;
    this.level = kit.level || 0;
    this.levelCount = MAZE_LEVELS;
    const size = P?.maze || mazeSize(this.level);
    const mz = makeMaze(size.w, size.h, P ? (P.seed || 77) : 4100 + this.level * 13);
    Object.assign(this, mz);
    this.X = P ? { crystals: [], gates: [], moles: [] } : mazeExtras(mz, this.level, 4100 + this.level * 13);
    this.sight = !P && this.level >= 14 ? 2.1 : LIGHT;
    this.w = this.W; this.h = this.H;
    const root = kit.root;
    root.add(M(BOX(this.W, 0.1, this.H), 0x1f1830, 0, -0.06, 0));
    this.tiles = [];
    for (let r = 0; r < this.H; r++) for (let c = 0; c < this.W; c++) {
      const wall = this.g[r][c] === 1;
      const m = wall ? M(BOX(1, 0.9, 1), (r + c) % 3 ? 0x9a6440 : 0x8a5a32, cx(c, this.W), 0.45, cz(r, this.H)) : M(BOX(0.98, 0.06, 0.98), (r + c) % 2 ? 0xe8c99a : 0xdcb987, cx(c, this.W), 0.0, cz(r, this.H));
      m.visible = false;
      root.add(m);
      this.tiles.push({ c, r, m, wall, seen: false });
    }
    // the lantern at the end
    const L = new THREE.Group();
    L.add(M(CYL(0.08, 0.1, 0.9, 8), 0x5a4a3a, 0, 0.45, 0), M(BOX(0.4, 0.45, 0.4), glow(0xffd23f, 0x806000), 0, 1.05, 0), M(CONE(0.3, 0.22, 4), 0x2b2340, 0, 1.38, 0));
    L.position.set(cx(this.end.c, this.W), 0, cz(this.end.r, this.H));
    markA11y(L, 'target');
    root.add(L);
    this.lantern = L;
    this.makeExtras(root);
    const p = kit.p;
    this.bean = new Character(p?.color ?? PLAYER_COLORS[0].hex, { hat: p?.hat ?? 0 });
    this.bean.group.scale.setScalar(0.62);
    root.add(this.bean.group);
    this.light = new THREE.PointLight(0xffe8b0, 1.2, 6);
    root.add(this.light);
    this.reset();
  }

  makeExtras(root) {
    const put = (g, p) => { g.position.set(cx(p.c, this.W), 0, cz(p.r, this.H)); root.add(g); return g; };
    const badge = (kind, y, s = 1) => { const m = kind ? M(BOX(0.34 * s, 0.1, 0.34 * s), glow(GATES[1], 0x601040)) : M(CYL(0.2 * s, 0.2 * s, 0.1, 16), glow(GATES[0], 0x104a70)); m.position.y = y; return m; };
    this.crystals = this.X.crystals.map((p) => {
      const g = new THREE.Group(), a = M(CONE(0.2, 0.36, 5), glow(0x9bf0e0, 0x1a8070), 0, 0.62, 0), b = M(CONE(0.2, 0.24, 5), glow(0x9bf0e0, 0x1a8070), 0, 0.32, 0);
      b.rotation.x = Math.PI;
      g.add(a, b);
      markA11y(g, 'item', [a]);
      return { ...p, m: put(g, p) };
    });
    this.gates = this.X.gates.map((p) => {
      const g = new THREE.Group(), side = this.open(p.c - 1, p.r) || this.open(p.c + 1, p.r);
      for (let i = -1; i <= 1; i++) g.add(M(CYL(0.07, 0.07, 0.85, 8), 0x5a4a3a, 0, 0.42, i * 0.32));
      g.add(M(BOX(0.12, 0.1, 0.96), 0x5a4a3a, 0, 0.78, 0), badge(p.kind, 0.92, 1.5));
      if (!side) g.rotation.y = Math.PI / 2;
      markA11y(g, 'target');
      const k = new THREE.Group();
      k.add(badge(p.kind, 0.5, 1.2), M(BOX(0.08, 0.08, 0.4), 0xffd23f, 0, 0.5, 0.36), M(BOX(0.18, 0.08, 0.07), 0xffd23f, 0.08, 0.5, 0.5));
      markA11y(k, 'item');
      return { ...p, m: put(g, p), keyM: put(k, p.key) };
    });
    this.moles = this.X.moles.map((p) => {
      const g = new THREE.Group(), body = M(SPH(0.34, 14, 10), 0x6a5570, 0, 0.32, 0), e = eyes(0.9, 0.13);
      e.position.set(0, 0.46, 0.27);
      g.add(body, M(SPH(0.1, 10, 8), 0xff8fa8, 0, 0.34, 0.36), e);
      for (const s of [-1, 1]) g.add(M(SPH(0.1, 8, 6), 0xffb3c0, s * 0.26, 0.12, 0.22));
      g.add(M(TOR(0.3, 0.07), 0x8a5a32, 0, 0.06, 0).rotateX(Math.PI / 2));
      markA11y(g, 'danger', [body]);
      return { home: p, pos: { ...p }, from: { ...p }, dir: null, k: 1, dizzy: 0, m: put(g, p) };
    });
  }

  resetExtras() {
    this.keysGot = this.keysGot || new Set();
    this.keysGot.clear();
    this.got = 0;
    for (const x of this.crystals) x.got = false;
    for (const g of this.gates) g.isOpen = false;
    for (const m of this.moles) Object.assign(m, { pos: { ...m.home }, from: { ...m.home }, dir: null, k: 1, dizzy: 0 });
  }

  /** A gate that is shut here. */
  shut(c, r) { return this.gates.find((g) => !g.isOpen && g.c === c && g.r === r); }

  pickUp() {
    const { c, r } = this.pos, X = cx(c, this.W), Z = cz(r, this.H);
    for (const g of this.gates) if (!this.keysGot.has(g.kind) && g.key.c === c && g.key.r === r) { this.keysGot.add(g.kind); this.kit.sfx('join'); this.kit.puff(X, Z, GATES[g.kind]); }
    for (const x of this.crystals) if (!x.got && x.c === c && x.r === r) { x.got = true; this.got++; this.kit.sfx('coin'); this.kit.tone(72 + this.got * 5, 0.3); this.kit.puff(X, Z, 0x9bf0e0); }
  }

  updateMoles(dt) {
    const step = MOLE_STEP * this.kit.timing();
    for (const m of this.moles) {
      if (m.dizzy > 0) { m.dizzy -= dt; continue; }
      m.k += dt / step;
      if (m.k >= 1) {
        m.from = { ...m.pos };
        const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([x, y]) => this.open(m.pos.c + x, m.pos.r + y) && !this.gates.some((g) => g.c === m.pos.c + x && g.r === m.pos.r + y));
        const on = ways.filter(([x, y]) => !m.dir || x !== -m.dir[0] || y !== -m.dir[1]);
        const d = (on.length ? on : ways)[Math.floor(this.kit.rng() * (on.length || ways.length))];
        if (d) { m.dir = d; m.pos = { c: m.pos.c + d[0], r: m.pos.r + d[1] }; }
        m.k = 0;
      }
      const at = this.spot(m), me = this.spot(this);
      if (Math.hypot(at.x - me.x, at.z - me.z) < 0.62) this.blowOut(m);
    }
  }

  /** The mole's sneeze: the lamp goes out, and with it the map drawn so far. The mole is dizzy for a while. */
  blowOut(m) {
    m.dizzy = 4;
    this.blown = (this.blown || 0) + 1;
    for (const tl of this.tiles) tl.seen = false;
    this.dark = 1.2;
    this.peekT = 0;
    this.see();
    this.kit.sfx('dizzy');
    this.kit.shake(0.35);
    const p = this.spot(this);
    this.kit.puff(p.x, p.z, 0x6a5570, { count: 18 });
    if (this.blown === 1) this.kit.toast(t('arc.maze.blown'));
  }

  spot(o) { return { x: cx(o.from.c + (o.pos.c - o.from.c) * Math.min(1, o.k), this.W), z: cz(o.from.r + (o.pos.r - o.from.r) * Math.min(1, o.k), this.H) }; }

  placeExtras(peek) {
    const T = this.time, near = (c, r, more = 0) => peek || Math.hypot(c - this.pos.c, r - this.pos.r) <= this.sight + more;
    const known = (o) => near(o.c, o.r) || this.tile(o.c, o.r).seen;
    for (const x of this.crystals) { x.m.visible = !x.got && known(x); x.m.rotation.y = T * 1.5; x.m.position.y = Math.sin(T * 3 + x.c) * 0.06; }
    for (const g of this.gates) {
      g.m.visible = known(g);
      g.m.position.y += ((g.isOpen ? -0.98 : 0) - g.m.position.y) * 0.15;
      g.keyM.visible = !this.keysGot.has(g.kind) && known(g.key);
      g.keyM.rotation.y = T * 1.2;
    }
    for (const m of this.moles) {
      const s = this.spot(m);
      m.m.visible = near(m.pos.c, m.pos.r, 1.4);
      m.m.position.set(s.x, m.dizzy > 0 ? 0 : Math.abs(Math.sin(T * 9)) * 0.07, s.z);
      m.m.rotation.y = m.dizzy > 0 ? T * 7 : m.dir ? Math.atan2(m.dir[0], m.dir[1]) : 0;
    }
  }

  reset() {
    this.resetExtras();
    this.dark = 0;
    this.blown = 0;
    this.pos = { ...this.start };
    this.from = { ...this.start };
    this.k = 1;
    this.bumps = 0;
    this.peeks = 3;
    this.peekT = 0;
    this.time = 0;
    this.tryT = 0;
    this.state = 'play';
    for (const tl of this.tiles) tl.seen = false;
    this.see();
    this.place();
  }

  tile(c, r) { return this.tiles[r * this.W + c]; }
  open(c, r) { return c >= 0 && r >= 0 && c < this.W && r < this.H && this.g[r][c] === 0; }

  see() {
    const { c, r } = this.pos;
    for (const tl of this.tiles) if (Math.hypot(tl.c - c, tl.r - r) <= this.sight) tl.seen = true;
  }

  walk(dx, dy) {
    const n = { c: this.pos.c + dx, r: this.pos.r + dy };
    this.bean.face(dx, dy);
    if (!this.open(n.c, n.r)) { this.bumps++; this.kit.sfx('bump'); this.bean.squash?.(0.3); this.kit.did('bump'); return; }
    const gate = this.shut(n.c, n.r);
    if (gate) {
      if (!this.keysGot.has(gate.kind)) { this.kit.sfx('bump'); this.bean.squash?.(0.3); this.kit.toast(t('arc.maze.locked')); return; }
      gate.isOpen = true;
      this.kit.sfx('pop');
      this.kit.puff(cx(n.c, this.W), cz(n.r, this.H), GATES[gate.kind]);
    }
    this.from = { ...this.pos };
    this.pos = n;
    this.k = 0;
    this.kit.did('walk');
    this.see();
    this.pickUp();
    if (n.c === this.end.c && n.r === this.end.r) {
      this.state = this.kit.puzzle ? 'won' : 'level';
      this.kit.sfx('star');
      this.kit.did('end');
    }
  }

  update(dt, I) {
    if (!this.told) {
      this.told = true;
      const first = !this.kit.puzzle && ({ 2: 'crystals', 4: 'gate', 6: 'mole', 8: 'loops', 12: 'gates', 14: 'dim' })[this.level];
      if (first) this.kit.toast(t(`arc.maze.new.${first}`));
    }
    this.time += dt;
    // stuck for a while: counts as a try (a skip is offered after a few: assist.js)
    this.tryT += dt;
    if (this.tryT > (this.kit.puzzle ? 30 : 75)) { this.tryT = 0; this.kit.fail('any'); }
    if (this.k >= 1) {
      if (I.repX) this.walk(I.repX, 0);
      else if (I.repY) this.walk(0, -I.repY);
    }
    if (I.bPressed && this.peeks > 0 && this.peekT <= 0) { this.peeks--; this.peekT = PEEK; this.kit.sfx('select'); this.kit.did('peek'); }
    if (this.peekT > 0) this.peekT -= dt;
    if (this.dark > 0) this.dark -= dt;
    if (!this.kit.teaching() && this.state === 'play') this.updateMoles(dt);
    this.k = Math.min(1, this.k + dt * 9);
    this.place(dt);
  }

  place(dt = 0) {
    const x = cx(this.from.c + (this.pos.c - this.from.c) * this.k, this.W);
    const z = cz(this.from.r + (this.pos.r - this.from.r) * this.k, this.H);
    this.bean.group.position.set(x, 0.05, z);
    this.bean.update(dt, { moving: this.k < 1 ? 1 : 0, grounded: true });
    this.light.position.set(x, 1.6, z);
    this.light.intensity = this.dark > 0 ? 0.15 : 1.2;
    const peek = this.peekT > 0;
    const { c, r } = this.pos;
    this.placeExtras(peek);
    for (const tl of this.tiles) {
      const near = Math.hypot(tl.c - c, tl.r - r) <= this.sight;
      tl.m.visible = tl.seen || peek;
      tl.m.scale.y = tl.wall && !near && !peek ? 0.45 : 1; // walls further away sink a little: a map
      if (tl.wall) tl.m.position.y = tl.m.scale.y * 0.45;
    }
    this.lantern.visible = true;
    this.lantern.rotation.y += dt;
  }

  idle(dt) { this.place(dt); }

  hud() {
    if (this.kit.puzzle) return [[t('arc.maze.peeks'), this.peeks]];
    const h = [[t('arc.level'), this.level + 1], [t('arc.maze.bumps'), this.bumps], [t('arc.maze.peeks'), this.peeks]];
    if (this.crystals.length) h.push([t('arc.maze.crystals'), `${this.got}/${this.crystals.length}`]);
    if (this.gates.length) h.push([t('arc.maze.keysHud'), `${this.keysGot.size}/${this.gates.length}`]);
    return h;
  }
  goalText() { return t('arc.maze.goal'); }
  keys() { return 'arc.maze.keys'; }
  levelText() {
    const s = this.bumps ? t('arc.maze.doneBumps', { n: this.bumps }) : t('arc.maze.doneClean'), all = this.crystals.length;
    return !all ? s : `${s} ${this.got === all ? t('arc.maze.all') : t('arc.maze.some', { n: this.got, all })}`;
  }

  steps() {
    return [
      { key: 'arc.maze.t1', on: 'walk' },
      { key: 'arc.maze.t2', on: 'peek' },
      { key: 'arc.maze.t3', time: 5 },
    ];
  }

  stats() {
    const mastery = [2, 5, 8].filter((n) => this.level >= n).map((n) => `lv${n + 1}`);
    return { bonus: this.crystals.length && this.got === this.crystals.length ? 1 : 0, mastery, trials: this.level >= 2 && this.bumps === 0 && !this.kit.puzzle ? ['maze.clean'] : [] };
  }

  dispose() { this.light.dispose?.(); }
}
