import * as THREE from 'three';
import { t } from '../../../core/i18n.js';
import { markA11y } from '../../../core/outline.js';
import { seeded } from '../../../core/world.js';
import { M, SPH, CYL, CONE, BOX, TOR, toon, glow, cx, cz } from './util.js';

// Sleepy Lanterns (a "lights out" puzzle): the lanterns on the square are wide awake; put every one to sleep.
// Tapping a lantern turns it and its four neighbours over (awake <-> asleep). Teaches logic: what does one
// tap change, and which order helps? Awake lanterns glow with a sun on top, sleeping ones are dark with a moon
// (never colour alone). Stick (or arrow keys) and [A], or click a lantern; [B] takes the last tap back.
// Levels grow from 3x3 to 5x5 and are the same every time; each can be done in "par" taps or fewer (Coach's
// trial: a 5x5 square in par). From level 13 the squares have shapes, then lanterns that turn others over: a cross
// lantern its diagonal neighbours, a line lantern its whole row. Rings show which ones a tap will turn over.
// There is a way that always works on the plain squares, and levels 4 and 7 teach it: from the top, put a lantern to
// sleep by tapping the one right below it, row by row (rows that sleep get a blanket). On a 4x4 that is enough. On a 5x5
// some may be left in the last row: then fireflies sit on the lanterns of the top row to tap, and one goes down row by row
// once more. That is many more taps than par, so par is still a puzzle.
// Puzzle: a square of its own.

export const LIGHT_LEVELS = 24;
const FIRST_SHAPE = 12, FLIES = 6;
const SHAPES = [
  ['#####', '#####', '## ##', '#####', '#####'], // a hole in the middle
  [' # # ', '#####', '#####', ' ### ', '  #  '], // a heart
  ['##  #', '#### ', ' ####', '#### ', '##  #'], // a fish
];

/** A level: { n, on: [bool], par } made from taps on a sleeping square (so it can always be solved). */
export function lightsLevel(level, seed = 900) {
  const n = level < 3 ? 3 : level < 6 ? 4 : 5;
  const taps = Math.min(n * n - 2, 2 + level);
  const rnd = seeded(seed + level * 31);
  const cells = [...Array(n * n).keys()];
  for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
  const on = Array(n * n).fill(false);
  for (const c of cells.slice(0, taps)) flip(on, n, c % n, Math.floor(c / n));
  if (on.every((x) => !x)) flip(on, n, 0, 0);
  return { n, on, par: taps };
}

/** Which lanterns a tap turns over: kind 'x' its diagonal neighbours, 'line' its whole row, else the four beside it. */
export function reach(L, c, r) {
  const { n, gone = [], kinds = [] } = L, kind = kinds[r * n + c];
  const cells = kind === 'x' ? [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, y]) => [c + x, r + y])
    : kind === 'line' ? [...Array(n).keys()].map((x) => [x, r])
      : [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => [c + x, r + y]);
  return cells.filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n && !gone[y * n + x]).map(([x, y]) => y * n + x);
}

/** The fewest taps that put a level to sleep (linear algebra over on/off), or -1. */
export function fewest(L) {
  const N = L.n * L.n, rows = [];
  for (let i = 0; i < N; i++) if (!L.gone?.[i]) { // one equation per lantern: these taps turn it over
    let m = 0;
    for (let j = 0; j < N; j++) if (!L.gone?.[j] && reach(L, j % L.n, Math.floor(j / L.n)).includes(i)) m |= 1 << j;
    rows.push([m, L.on[i] ? 1 : 0]);
  }
  const pivots = [];
  let at = 0;
  for (let j = 0; j < N; j++) {
    const k = rows.findIndex((q, i) => i >= at && q[0] >> j & 1);
    if (k < 0) continue;
    [rows[at], rows[k]] = [rows[k], rows[at]];
    rows.forEach((q, i) => { if (i !== at && q[0] >> j & 1) { q[0] ^= rows[at][0]; q[1] ^= rows[at][1]; } });
    pivots.push(j);
    at++;
  }
  if (rows.some((q) => !q[0] && q[1])) return -1;
  const free = [...Array(N).keys()].filter((j) => !L.gone?.[j] && !pivots.includes(j));
  let best = Infinity;
  for (let f = 0; f < 1 << free.length; f++) {
    let taps = 0;
    free.forEach((j, i) => { if (f >> i & 1) taps |= 1 << j; });
    let count = 0;
    pivots.forEach((j, i) => { let v = rows[i][1], m = rows[i][0] & taps; while (m) { v ^= 1; m &= m - 1; } if (v) count++; });
    for (let m = taps; m; m &= m - 1) count++;
    best = Math.min(best, count);
  }
  return best;
}

/** Levels 13 and on: a shape, then cross lanterns, line lanterns, and all of it. Always made from taps, par is the true fewest. */
export function oddLevel(level, seed = 900) {
  const n = 5, step = level - FIRST_SHAPE, part = Math.floor(step / 3);
  for (let tryNo = 0; ; tryNo++) {
    const rnd = seeded(seed + level * 31 + tryNo * 977);
    const shape = part === 0 || part === 3 ? SHAPES[step % 3] : null;
    const gone = Array.from({ length: 25 }, (_, i) => !!shape && shape[Math.floor(i / 5)][i % 5] !== '#');
    const cells = [...Array(25).keys()].filter((i) => !gone[i]);
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    const kinds = Array(25).fill(null);
    if (part) cells.slice(0, 4 + (step % 3) * 2).forEach((i, k) => { kinds[i] = part === 1 ? 'x' : part === 2 ? 'line' : k % 2 ? 'x' : 'line'; });
    const L = { n, on: Array(25).fill(false), gone, kinds };
    for (let i = cells.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cells[i], cells[j]] = [cells[j], cells[i]]; }
    const want = 5 + (step % 3) + (part === 3 ? 2 : 0);
    for (const i of cells.slice(0, want + 1)) for (const k of reach(L, i % 5, Math.floor(i / 5))) L.on[k] = !L.on[k];
    L.par = fewest(L);
    if (L.par >= want - 1) return L;
  }
}

/**
 * Everything but the last row sleeps: which lanterns of the top row to tap so that going down row by row once more puts
 * every one to sleep (the fewest there are), or null when that is not where we are.
 */
export function fireflies(L, on) {
  const { n } = L;
  if (L.gone?.some(Boolean) || L.kinds?.some(Boolean) || on.slice(0, n * (n - 1)).some(Boolean) || !on.some(Boolean)) return null;
  let best = null;
  for (let f = 1; f < 1 << n; f++) {
    const top = [...Array(n).keys()].filter((c) => f >> c & 1), q = [...on];
    if (best && top.length >= best.length) continue;
    for (const c of top) flip(q, n, c, 0);
    for (let r = 1; r < n; r++) for (let c = 0; c < n; c++) if (q[(r - 1) * n + c]) flip(q, n, c, r);
    if (!q.some(Boolean)) best = top;
  }
  return best;
}

/** A lantern that belongs to a way with the fewest taps (for whoever has aim help on). */
export function rightOne(L, on) {
  const left = fewest({ ...L, on });
  for (let i = 0; left > 0 && i < on.length; i++) {
    if (L.gone?.[i]) continue;
    const q = [...on];
    for (const k of reach(L, i % L.n, Math.floor(i / L.n))) q[k] = !q[k];
    if (fewest({ ...L, on: q }) === left - 1) return i;
  }
  return -1;
}

export function flip(on, n, c, r) {
  for (const [dc, dr] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = c + dc, y = r + dr;
    if (x >= 0 && y >= 0 && x < n && y < n) on[y * n + x] = !on[y * n + x];
  }
}

export class LightsGame {
  constructor(kit) {
    this.kit = kit;
    const P = kit.puzzle;
    this.level = kit.level || 0;
    this.levelCount = LIGHT_LEVELS;
    const L = P?.lights ? (() => { const on = Array(P.lights.n * P.lights.n).fill(false); for (const [c, r] of P.lights.taps) flip(on, P.lights.n, c, r); return { n: P.lights.n, on, par: P.lights.taps.length }; })() : this.level >= FIRST_SHAPE ? oddLevel(this.level) : lightsLevel(this.level);
    this.L = L;
    this.n = L.n;
    const S = 1.25; // spacing
    this.S = S;
    this.w = this.n * S + 0.4; this.h = this.n * S + 0.4;
    const root = kit.root;
    root.add(M(BOX(this.w, 0.12, this.h), 0x3a3160, 0, -0.08, 0));
    this.lamps = [];
    for (let r = 0; r < this.n; r++) for (let c = 0; c < this.n; c++) {
      // a round paper lantern seen from above: its glow, a rim, and a sun (awake) or a moon (asleep) on top
      const g = new THREE.Group();
      g.add(M(CYL(0.5, 0.54, 0.12, 20), 0x2b2340, 0, 0.0, 0));
      const mat = toon(0xffd23f, { emissive: 0x000000 }).clone();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.42, 20), mat);
      body.position.y = 0.27;
      g.add(body, M(TOR(0.45, 0.04), 0x5a4a3a, 0, 0.48, 0).rotateX(Math.PI / 2), M(TOR(0.45, 0.04), 0x5a4a3a, 0, 0.08, 0).rotateX(Math.PI / 2));
      const sun = new THREE.Group();
      sun.add(M(CYL(0.13, 0.13, 0.05, 14), 0xffffff));
      for (let i = 0; i < 8; i++) { const ray = M(BOX(0.06, 0.04, 0.12), 0xffffff, Math.cos(i * 0.785) * 0.24, 0, Math.sin(i * 0.785) * 0.24); ray.rotation.y = -i * 0.785 + Math.PI / 2; sun.add(ray); }
      sun.position.y = 0.5;
      const moon = new THREE.Group();
      moon.add(M(CYL(0.17, 0.17, 0.04, 16), 0xdfe6ff), M(CYL(0.15, 0.15, 0.05, 16), 0x2b3a70, 0.08, 0.005, -0.04));
      moon.add(M(SPH(0.03, 6, 4), 0xdfe6ff, -0.26, 0.02, -0.18), M(SPH(0.025, 6, 4), 0xdfe6ff, 0.22, 0.02, 0.24));
      moon.position.y = 0.5;
      const i = r * this.n + c;
      if (L.gone?.[i]) { this.lamps.push(null); mat.dispose(); body.geometry.dispose(); continue; }
      if (L.kinds?.[i]) { // four little arms: slanted for a cross lantern, two long ones for a line lantern
        const x = L.kinds[i] === 'x';
        for (const a of x ? [1, 3, 5, 7] : [0, 4]) {
          const w = a * Math.PI / 4, arm = M(CONE(0.13, 0.26, 4), x ? 0xff8fc8 : 0x5fe0b0, Math.cos(w) * 0.6, 0.3, Math.sin(w) * 0.6);
          arm.rotation.set(0, -w, -Math.PI / 2, 'YXZ');
          g.add(arm);
        }
      }
      const ring = M(TOR(0.56, 0.045), 0xffffff, 0, 0.12, 0).rotateX(Math.PI / 2);
      ring.visible = false;
      g.add(ring);
      g.add(sun, moon);
      g.position.set((c - (this.n - 1) / 2) * S, 0, (r - (this.n - 1) / 2) * S);
      markA11y(g, 'target', [body]);
      root.add(g);
      this.lamps.push({ g, mat, body, sun, moon, ring, glow: 0 });
    }
    // a blanket for every row that sleeps (from the top), and fireflies for the top row
    this.blankets = [];
    if (!L.kinds) for (let r = 0; r < this.n; r++) {
      const b = M(BOX(this.w - 0.15, 0.05, S * 0.97), 0x3f6fc4, 0, 0.0, (r - (this.n - 1) / 2) * S);
      b.visible = false; root.add(b); this.blankets.push(b);
    }
    this.flies = [...Array(this.n).keys()].map(() => {
      const f = new THREE.Group();
      f.add(M(SPH(0.13, 10, 8), 0xc8ff5a), M(SPH(0.09, 8, 6), 0x2b2340, 0.13, 0.03, 0));
      for (const z of [-1, 1]) { const w = M(SPH(0.11, 8, 5), 0xffffff, -0.02, 0.12, z * 0.12); w.scale.set(0.7, 0.25, 1); f.add(w); }
      f.children[0].material = glow(0xc8ff5a);
      f.scale.setScalar(1.8);
      const halo = M(TOR(0.33, 0.045), 0xc8ff5a, 0, -0.3, 0).rotateX(Math.PI / 2); halo.material = f.children[0].material; f.add(halo); // (a green ring round the lantern it sits on)
      f.visible = false; root.add(f); return f;
    });
    this.cursor = new THREE.Group();
    this.cursor.add(M(TOR(0.62, 0.07), 0xffffff).rotateX(Math.PI / 2));
    this.cursor.add(M(CONE(0.16, 0.3, 4), 0xff5d73, 0, 1.5, 0).rotateX(Math.PI));
    root.add(this.cursor);
    this.reset();
  }

  reset() {
    this.on = [...this.L.on];
    this.cur = { c: Math.floor(this.n / 2), r: Math.floor(this.n / 2) };
    this.moves = 0;
    this.hist = [];
    this.state = 'play';
    this.tryT = 0;
    this.rows = 0; this.sits = []; this.look();
    this.nextFail = this.L.par * 3;
    for (const [i, l] of this.lamps.entries()) if (l) l.glow = this.on[i] ? 1 : 0;
    if (!this.lamps[this.cur.r * this.n + this.cur.c]) this.cur = { c: 1, r: 1 };
  }

  tap(c, r, { undo = false } = {}) {
    for (const i of reach(this.L, c, r)) this.on[i] = !this.on[i];
    if (!undo) { this.hist.push([c, r]); this.moves++; } else this.moves = Math.max(0, this.moves - 1);
    this.kit.tone(undo ? 67 : 72 + ((c + r) % 4) * 2, 0.16, { type: 'sine', vol: 0.12 });
    this.kit.did(undo ? 'undo' : 'flip');
    this.sits = this.sits.filter((i) => i !== r * this.n + c || undo);
    this.look();
    if (this.moves >= this.nextFail) { this.nextFail += this.L.par * 2; this.kit.fail('any'); }
    if (this.on.every((x) => !x)) { this.state = this.kit.puzzle ? 'won' : 'level'; this.kit.sfx('star'); }
  }

  /** How many rows sleep from the top, and where fireflies sit. */
  look() {
    const n = this.n, was = this.rows;
    let k = 0;
    while (k < n && !this.on.slice(k * n, k * n + n).some(Boolean)) k++;
    this.rows = k;
    if (this.moves && k > was && k < n && this.blankets.length) this.kit.tone(55 + k * 3, 0.3, { type: 'triangle', vol: 0.1 });
    if (this.kit.puzzle) return;
    const f = this.level >= FLIES && this.moves ? fireflies(this.L, this.on) : null;
    if (f) { this.sits = f; if (!this.saidFlies) { this.saidFlies = true; this.kit.toast(t('arc.lights.flies')); } }
    // (aim help: one always sits on a lantern that is right)
    if (this.kit.aim?.()) { const i = rightOne(this.L, this.on); this.sits = i < 0 ? [] : [i]; }
  }

  /** The ring moves to the next lantern that way (over a gap; it stays when there is none). */
  move(dx, dy) {
    let { c, r } = this.cur;
    do { c += dx; r += dy; } while (c >= 0 && r >= 0 && c < this.n && r < this.n && !this.lamps[r * this.n + c]);
    if (c >= 0 && r >= 0 && c < this.n && r < this.n) this.cur = { c, r };
    else if (this.L.gone) { // nothing straight ahead: the nearest lantern on that side
      const o = this.cur, best = this.lamps.map((l, i) => l && { c: i % this.n, r: Math.floor(i / this.n) }).filter((q) => q && ((q.c - o.c) * dx > 0 || (q.r - o.r) * dy > 0)).sort((a, b) => Math.hypot(a.c - o.c, a.r - o.r) - Math.hypot(b.c - o.c, b.r - o.r))[0];
      if (best) this.cur = best;
    }
    this.kit.sfx('select');
    this.kit.did('move');
  }

  update(dt, I) {
    if (!this.told) {
      this.told = true;
      const first = !this.kit.puzzle && ({ 3: 'rows', 6: 'flies', 12: 'shape', 15: 'x', 18: 'line', 21: 'all' })[this.level];
      if (first) this.kit.toast(t(`arc.lights.new.${first}`));
    }
    this.tryT += dt;
    if (this.tryT > (this.kit.puzzle ? 30 : 60)) { this.tryT = 0; this.kit.fail('any'); }
    if (I.repX) this.move(I.repX, 0);
    if (I.repY) this.move(0, -I.repY);
    const m = I.mouse;
    if (m?.fresh) {
      const c = Math.round(m.x / this.S + (this.n - 1) / 2), r = Math.round(m.z / this.S + (this.n - 1) / 2);
      if (c >= 0 && r >= 0 && c < this.n && r < this.n && this.lamps[r * this.n + c] && Math.hypot(m.x - (c - (this.n - 1) / 2) * this.S, m.z - (r - (this.n - 1) / 2) * this.S) < 0.6) {
        if (c !== this.cur.c || r !== this.cur.r) this.kit.did('move');
        this.cur = { c, r };
        if (m.pressed) this.tap(c, r);
      }
    }
    if (I.aPressed) this.tap(this.cur.c, this.cur.r);
    if (I.bPressed) { const h = this.hist.pop(); if (h) this.tap(h[0], h[1], { undo: true }); else this.kit.sfx('bump'); }
    this.draw(dt);
  }

  draw(dt) {
    const calm = this.kit.calm();
    const turns = this.L.kinds ? reach(this.L, this.cur.c, this.cur.r) : [];
    this.lamps.forEach((l, i) => {
      if (!l) return;
      l.ring.visible = turns.includes(i);
      l.glow += ((this.on[i] ? 1 : 0) - l.glow) * Math.min(1, dt * (calm ? 4 : 10));
      l.mat.color.setHex(0x2b3a70).lerp(new THREE.Color(0xffd23f), l.glow);
      l.mat.emissive.setHex(0x8a6a00).multiplyScalar(l.glow * 0.9);
      l.sun.visible = this.on[i];
      l.moon.visible = !this.on[i];
    });
    this.blankets.forEach((b, r) => { b.visible = r < this.rows; });
    this.flies.forEach((f, k) => {
      const i = this.sits[k];
      f.visible = i != null && this.state === 'play';
      if (!f.visible) return;
      const a = calm ? 0 : (this.kit.time || 0) * 5 + k * 1.7;
      f.position.set((i % this.n - (this.n - 1) / 2) * this.S + Math.cos(a) * 0.1, 0.95 + Math.sin(a * 1.3) * 0.06, (Math.floor(i / this.n) - (this.n - 1) / 2) * this.S + Math.sin(a) * 0.08);
    });
    const S = this.S;
    this.cursor.position.set((this.cur.c - (this.n - 1) / 2) * S, 0.08, (this.cur.r - (this.n - 1) / 2) * S);
    this.cursor.children[1].position.y = 1.5 + Math.sin((this.kit.time || 0) * 4) * 0.08;
  }

  idle(dt) { this.draw(dt); }

  hud() {
    const h = [[t('arc.lights.taps'), this.moves], [t('arc.lights.par'), this.L.par], [t('arc.lights.awake'), this.on.filter(Boolean).length]];
    if (!this.kit.puzzle) h.unshift([t('arc.level'), this.level + 1]);
    return h;
  }
  goalText() { return t('arc.lights.goal'); }
  keys() { return 'arc.lights.keys'; }
  levelText() { return this.moves <= this.L.par ? t('arc.lights.donePar', { n: this.moves }) : t('arc.lights.done', { n: this.moves, par: this.L.par }); }

  steps() {
    return [
      { key: 'arc.lights.t1', on: 'move' },
      { key: 'arc.lights.t2', on: 'flip' },
      { key: 'arc.lights.t3', time: 5 },
    ];
  }

  stats() {
    return { bonus: this.moves <= this.L.par ? 1 : 0, mastery: [2, 5, 8].filter((n) => this.level >= n).map((n) => `lv${n + 1}`), trials: this.n === 5 && this.moves <= this.L.par && !this.kit.puzzle ? ['lights.par'] : [] };
  }

  dispose() { for (const l of this.lamps) if (l) { l.mat.dispose(); l.body.geometry.dispose(); } }
}
