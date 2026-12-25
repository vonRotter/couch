import * as THREE from 'three';
import { t } from '../../../core/i18n.js';
import { markA11y } from '../../../core/outline.js';
import { M, SPH, CONE, BOX, CYL, TOR, glow, toon, checker, eyes, cx, cz } from './util.js';

// Wiggle Worm (the snake game): steer a worm round the garden bed, eat berries, grow longer; bump into the fence
// or your own tail and the game is over. Teaches reacting in time and planning ahead (where will my tail be?).
// The garden changes as you eat (STAGES): molehills (in at one, out at the other), stones that push up, a beetle on its
// walk. Every sixth berry two treats come up at once, for a short while, and only one can be had: a golden berry (points,
// and no longer tail) or a clover (half the tail gone). Holding [A] makes the worm dash: a berry reached that way counts
// double.
// Help me play: game speed slows the steps; forgiving timing gives a moment's grace before a bump (the worm stops,
// wobbles, and waits for a turn); turns are buffered (two ahead). Puzzle: eat N berries.

const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
// eaten berries -> what comes up in the garden
const STAGES = { 4: 'moles', 9: 'stones', 14: 'beetle', 19: 'stones', 24: 'moles', 29: 'stones', 34: 'beetle', 40: 'stones' };
const TREAT = 7.5; // seconds a treat stays
const BODY = 0x8ac926, BODY2 = 0x6aa82a, HEAD = 0xa8e04a;

export class SnakeGame {
  constructor(kit) {
    this.kit = kit;
    const P = kit.puzzle;
    this.cols = P?.cols || 15;
    this.rows = P?.rows || 13;
    this.w = this.cols; this.h = this.rows;
    this.goal = P?.goal?.eat || 0;
    this.base = P ? P.pace || 0.24 : 0.2;
    const root = kit.root;
    const floor = checker(this.cols, this.rows, '#9fdc6a', '#8fd05a');
    floor.position.y = -0.02;
    root.add(floor);
    this.segs = [];
    this.headM = new THREE.Group();
    this.headM.add(M(SPH(0.48), HEAD));
    const e = eyes(1.4, 0.17);
    e.position.set(0, 0.22, 0.3);
    this.headM.add(e);
    this.headM.add(M(SPH(0.07, 8, 6), 0xff7eb6, -0.28, 0.02, 0.33), M(SPH(0.07, 8, 6), 0xff7eb6, 0.28, 0.02, 0.33));
    markA11y(this.headM, 'player');
    root.add(this.headM);
    this.berry = new THREE.Group();
    this.berry.add(M(SPH(0.34), 0xff3b5c), M(CONE(0.12, 0.2, 5), 0x3a9a3a, 0, 0.36, 0), M(SPH(0.06, 6, 4), 0xffffff, 0.12, 0.16, 0.22));
    markA11y(this.berry, 'target');
    root.add(this.berry);
    // the treats: a golden berry, and a clover of four leaves
    const gold = new THREE.Group();
    gold.add(M(SPH(0.36), glow(0xffd23f, 0x7a5a00)), M(CONE(0.12, 0.2, 5), 0x3a9a3a, 0, 0.38, 0), M(TOR(0.48, 0.04), 0xffffff, 0, -0.1, 0).rotateX(Math.PI / 2));
    const clover = new THREE.Group();
    for (let i = 0; i < 4; i++) clover.add(M(CYL(0.19, 0.19, 0.1, 12), 0x2fae4a, Math.cos(i * Math.PI / 2 + 0.78) * 0.21, 0.05, Math.sin(i * Math.PI / 2 + 0.78) * 0.21));
    clover.add(M(SPH(0.08, 8, 6), 0xd8ffd0, 0, 0.12, 0), M(TOR(0.48, 0.04), 0xffffff, 0, -0.1, 0).rotateX(Math.PI / 2));
    this.treatM = { gold, clover };
    for (const g of [gold, clover]) { g.visible = false; markA11y(g, 'item'); root.add(g); }
    this.gardenG = new THREE.Group();
    root.add(this.gardenG);
    // grass and little flowers, flat on the ground (they are no obstacle)
    let q = 5;
    const r0 = () => { q = (q * 16807) % 2147483647; return q / 2147483647; };
    for (let i = 0; i < 26; i++) {
      const x = (r0() - 0.5) * (this.cols - 1), z = (r0() - 0.5) * (this.rows - 1);
      if (i % 3) for (const d of [-0.1, 0, 0.1]) root.add(M(CONE(0.045, 0.16, 4), 0x74b848, x + d, 0.05, z + Math.abs(d) * 0.4));
      else root.add(M(CYL(0.09, 0.09, 0.03, 6), [0xffffff, 0xffe08a, 0xffb3d1][i % 9 / 3], x, 0.01, z));
    }
    this.bump = M(BOX(0.18, 0.7, 0.18), 0xffd23f);
    this.bump.visible = false;
    root.add(this.bump);
    this.reset();
  }

  reset() {
    const r = Math.floor(this.rows / 2), c = Math.floor(this.cols / 2) - 2;
    this.body = [{ c, r }, { c: c - 1, r }, { c: c - 2, r }];
    this.prev = this.body.map((s) => ({ ...s }));
    this.dir = [1, 0];
    this.queue = [];
    this.timer = 0;
    this.score = 0;
    this.eaten = 0;
    this.stones = []; this.moles = []; this.beetles = []; this.coming = [];
    this.treat = null;
    this.dash = false;
    this.gardenG.clear();
    this.state = 'play';
    this.grace = 0;
    this.graceUsed = false;
    this.wob = 0;
    this.wave = 0;
    this.food = null;
    this.endTreat();
    this.placeBerry();
    this.draw(1);
  }

  get interval() { return Math.max(0.11, this.base - this.eaten * 0.0032); }

  /** What stands in the garden on this cell (not the worm). */
  thing(c, r) {
    const at = (l) => l.some((o) => o.c === c && o.r === r);
    return at(this.stones) ? 'stone' : at(this.beetles) ? 'beetle' : at(this.moles) ? 'mole' : at(this.coming) ? 'coming' : null;
  }

  /** A free cell at least `far` steps from the worm's head (and `edge` from the fence), or null. */
  spot(far = 3, edge = 0, ok = null) {
    const free = [];
    const head = this.body[0];
    for (let r = edge; r < this.rows - edge; r++) for (let c = edge; c < this.cols - edge; c++) {
      if (this.body.some((s) => s.c === c && s.r === r) || this.thing(c, r)) continue;
      if (Math.abs(c - head.c) + Math.abs(r - head.r) < far) continue;
      if (this.food && this.food.c === c && this.food.r === r) continue;
      if (this.treat?.at.some((o) => o.c === c && o.r === r)) continue;
      if (ok && !ok(c, r)) continue;
      free.push({ c, r });
    }
    return free[Math.floor(this.kit.rng() * free.length)] || null;
  }

  /** The garden grows: something new comes up (stones show a heap of earth first, so nothing stops you out of nowhere). */
  grow(what) {
    const near = (l, c, r, d) => l.some((o) => Math.max(Math.abs(o.c - c), Math.abs(o.r - r)) < d);
    const put = (g, o) => { g.position.set(cx(o.c, this.cols), 0, cz(o.r, this.rows)); this.gardenG.add(g); return g; };
    if (what === 'moles') {
      const a = this.spot(4, 1, (c, r) => !near(this.stones, c, r, 2) && !near(this.moles, c, r, 3));
      const b = a && this.spot(4, 1, (c, r) => Math.abs(c - a.c) + Math.abs(r - a.r) > 7 && !near(this.stones, c, r, 2) && !near(this.moles, c, r, 3));
      if (!b) return;
      const col = this.moles.length ? 0xffc93c : 0x4cc9f0; // (a pair has one colour, and one or two dots)
      const two = this.moles.length > 0;
      for (const o of [a, b]) {
        const g = new THREE.Group();
        g.add(M(CYL(0.36, 0.52, 0.16, 16), 0x8a5a32, 0, 0.06, 0), M(CYL(0.3, 0.3, 0.04, 16), 0x241408, 0, 0.14, 0), M(TOR(0.36, 0.05), col, 0, 0.15, 0).rotateX(Math.PI / 2));
        for (const x of two ? [-0.1, 0.1] : [0]) g.add(M(CYL(0.05, 0.05, 0.03, 8), col, x, 0.17, 0.47));
        o.m = put(g, o);
      }
      a.to = b; b.to = a;
      this.moles.push(a, b);
    } else if (what === 'stones') {
      for (let i = 0; i < 3; i++) {
        const o = this.spot(5, 2, (c, r) => !near(this.stones, c, r, 3) && !near(this.moles, c, r, 2) && !near(this.coming, c, r, 3));
        if (!o) break;
        const g = new THREE.Group();
        g.add(M(CONE(0.42, 0.22, 8), 0x8a5a32, 0, 0.08, 0));
        this.coming.push({ ...o, t: 2.2, m: put(g, o) });
      }
    } else {
      const o = this.spot(6, 0, (c, r) => !near(this.stones, c, r, 2));
      if (!o) return;
      const g = new THREE.Group();
      const shell = M(SPH(0.36, 12, 8), 0x5b4fd8, 0, 0.26, -0.04);
      shell.scale.set(1, 0.75, 1.15);
      const e = eyes(0.8, 0.12);
      e.position.set(0, 0.32, 0.42);
      g.add(shell, M(BOX(0.03, 0.05, 0.7), 0x2b2340, 0, 0.52, -0.04), M(SPH(0.2, 10, 8), 0x2b2340, 0, 0.22, 0.36), e);
      markA11y(g, 'enemy', [shell]);
      this.beetles.push({ ...o, from: { ...o }, d: this.kit.rng() < 0.5 ? [1, 0] : [0, 1], t: 0, m: put(g, o) });
    }
    this.kit.toast?.(t(`arc.snake.g.${what}`));
    this.kit.sfx('pop');
  }

  updateGarden(dt) {
    const BEAT = 0.55;
    for (const o of this.coming) {
      o.t -= dt;
      o.m.position.y = Math.sin(o.t * 26) * 0.03;
      if (o.t > 0) continue;
      if (this.body.some((s) => s.c === o.c && s.r === o.r) || this.berryAt(o.c, o.r)) { o.t = 0.4; continue; } // (waits until the worm is off it)
      const g = o.m;
      const top = M(SPH(0.44, 7, 5), 0xa9aec4, 0, 0.24, 0);
      top.scale.y = 0.8;
      top.rotation.y = o.c;
      g.add(top);
      g.position.y = 0;
      this.kit.puff(g.position.x, g.position.z, 0x8a5a32, { count: 8 });
      this.stones.push({ c: o.c, r: o.r, m: g });
      o.done = true;
    }
    this.coming = this.coming.filter((o) => !o.done);
    // the beetle walks up and down its row or column, and turns at anything in its way
    for (const b of this.beetles) {
      b.t += dt;
      if (b.t >= BEAT) {
        b.t -= BEAT;
        const free = (c, r) => c >= 0 && r >= 0 && c < this.cols && r < this.rows && !this.body.some((s) => s.c === c && s.r === r) && !this.thing(c, r) && !this.berryAt(c, r);
        b.from = { c: b.c, r: b.r };
        // (never into the cell right before the worm's head: a bump is always yours)
        const h = this.body[0], n1 = [h.c + this.dir[0], h.r + this.dir[1]];
        const ok = ([dx, dy]) => free(b.c + dx, b.r + dy) && !(b.c + dx === n1[0] && b.r + dy === n1[1]);
        if (!ok(b.d)) b.d = [-b.d[0], -b.d[1]];
        if (ok(b.d)) { b.c += b.d[0]; b.r += b.d[1]; }
      }
      const k = b.t / BEAT;
      b.m.position.set(cx(b.from.c + (b.c - b.from.c) * k, this.cols), Math.abs(Math.sin(b.t * 18)) * 0.03, cz(b.from.r + (b.r - b.from.r) * k, this.rows));
      b.m.rotation.y = Math.atan2(b.d[0], b.d[1]);
    }
    const T = this.treat;
    if (T) {
      T.t -= dt;
      for (const o of T.at) { const m = this.treatM[o.kind]; m.rotation.y += dt * 1.5; m.scale.setScalar(T.t < 2.5 ? 0.6 + 0.4 * Math.abs(Math.sin(T.t * 5)) : 1); }
      if (T.t <= 0) this.endTreat();
    }
  }

  berryAt(c, r) { return (this.food.c === c && this.food.r === r) || !!this.treat?.at.some((o) => o.c === c && o.r === r); }

  /** Two treats, one on each side of the worm if there is room: the worm can have only one. */
  offerTreat() {
    const a = this.spot(5);
    const b = a && this.spot(5, 0, (c, r) => Math.abs(c - a.c) + Math.abs(r - a.r) > 6);
    if (!b) return;
    this.treat = { t: TREAT, at: [{ ...a, kind: 'gold' }, { ...b, kind: 'clover' }] };
    for (const o of this.treat.at) { const m = this.treatM[o.kind]; m.position.set(cx(o.c, this.cols), o.kind === 'gold' ? 0.4 : 0.18, cz(o.r, this.rows)); m.visible = true; }
    if (!this.toldTreat) { this.toldTreat = true; this.kit.toast?.(t('arc.snake.g.treat')); }
    this.kit.tone(84, 0.2, { type: 'sine', vol: 0.1 });
  }

  endTreat() {
    this.treat = null;
    this.treatM.gold.visible = this.treatM.clover.visible = false;
  }

  takeTreat(o) {
    const x = cx(o.c, this.cols), z = cz(o.r, this.rows);
    if (o.kind === 'gold') { this.score += 5; this.kit.sfx('coin'); this.kit.puff(x, z, 0xffd23f, { count: 18 }); }
    else {
      const keep = Math.max(3, Math.ceil(this.body.length / 2));
      for (const s of this.body.slice(keep)) this.kit.puff(cx(s.c, this.cols), cz(s.r, this.rows), 0x8ac926, { count: 4 });
      this.body.length = keep;
      this.prev.length = Math.min(this.prev.length, keep);
      this.kit.sfx('whoosh');
    }
    this.endTreat();
  }

  placeBerry() {
    this.food = null;
    this.food = this.spot(3) || this.spot(1) || { c: 0, r: 0 };
    this.berry.position.set(cx(this.food.c, this.cols), 0.35, cz(this.food.r, this.rows));
  }

  /** Turn: up/down/left/right (no turning back on yourself). */
  turn(name) {
    const d = DIRS[name];
    const last = this.queue.length ? this.queue[this.queue.length - 1] : this.dir;
    if ((d[0] === -last[0] && d[1] === -last[1]) || (d[0] === last[0] && d[1] === last[1])) return;
    if (this.queue.length < 2) this.queue.push(d);
    this.kit.did('turn');
  }

  /** The cell a step from (c, r) in direction d leads to (a molehill leads on to its other end, unless the worm is still there). */
  ahead(c, r, d) {
    const n = { c: c + d[0], r: r + d[1] };
    const m = this.moles.find((o) => o.c === n.c && o.r === n.r);
    return m && !this.body.some((s) => s.c === m.to.c && s.r === m.to.r) ? { c: m.to.c, r: m.to.r, hole: true } : n;
  }

  crashAt(c, r) {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return true;
    const th = this.thing(c, r);
    if (th === 'stone' || th === 'beetle') return true;
    const growing = c === this.food.c && r === this.food.r;
    const n = this.body.length - (growing ? 0 : 1); // the tail moves away this step
    for (let i = 0; i < n; i++) if (this.body[i].c === c && this.body[i].r === r) return true;
    return false;
  }

  update(dt, I) {
    if (I.stepY > 0 || (I.repY > 0)) this.turn('up');
    else if (I.stepY < 0 || I.repY < 0) this.turn('down');
    else if (I.stepX < 0 || I.repX < 0) this.turn('left');
    else if (I.stepX > 0 || I.repX > 0) this.turn('right');
    this.dash = !!I.a && !this.kit.puzzle;
    this.updateGarden(dt);
    if (this.grace > 0) {
      // forgiving timing: stopped at a bump, waiting for a turn
      this.grace -= dt;
      this.wob += dt;
      const d = this.queue[0] || this.dir;
      const h = this.body[0];
      const to = this.ahead(h.c, h.r, d);
      if (!this.crashAt(to.c, to.r)) { this.grace = 0; this.timer = this.interval; }
      else if (this.grace <= 0) { this.die(); return; }
      this.draw(1);
      return;
    }
    this.timer += dt * (this.dash ? 1.9 : 1);
    if (this.dash) this.kit.did('dash');
    if (this.timer >= this.interval) {
      this.timer -= this.interval;
      this.step();
    }
    this.wave += dt * (this.dash ? 16 : 8);
    this.draw(Math.min(1, this.timer / this.interval));
  }

  step() {
    if (this.queue.length) this.dir = this.queue.shift();
    const h = this.body[0];
    const n = this.ahead(h.c, h.r, this.dir);
    if (this.crashAt(n.c, n.r)) {
      if (this.kit.timing() > 1 && !this.graceUsed) { this.grace = 0.45 * this.kit.timing(); this.graceUsed = true; this.wob = 0; this.kit.sfx('bump'); return; }
      this.die();
      return;
    }
    this.graceUsed = false;
    this.prev = this.body.map((s) => ({ ...s }));
    this.body.unshift({ c: n.c, r: n.r });
    if (n.hole) { this.kit.sfx('dash'); this.kit.puff(cx(n.c, this.cols), cz(n.r, this.rows), 0x8a5a32, { count: 8 }); }
    const T = this.treat?.at.find((o) => o.c === n.c && o.r === n.r);
    if (n.c === this.food.c && n.r === this.food.r) {
      this.eaten++;
      this.score += this.dash ? 2 : 1;
      this.kit.did('eat');
      this.kit.tone(72 + (this.eaten % 8) * 2, 0.12, { type: 'square', vol: 0.06 });
      this.kit.puff(this.berry.position.x, this.berry.position.z, 0xff3b5c, this.dash ? { count: 22, speed: 5 } : {});
      this.prev.push({ ...this.prev[this.prev.length - 1] });
      if (this.goal && this.eaten >= this.goal) { this.state = 'won'; this.draw(1); return; }
      this.placeBerry();
      if (!this.kit.puzzle) {
        if (STAGES[this.eaten]) this.grow(STAGES[this.eaten]);
        if (this.eaten % 6 === 0 && !this.treat) this.offerTreat();
      }
    } else this.body.pop();
    if (T) this.takeTreat(T);
  }

  die() {
    this.state = 'over';
    this.kit.sfx('bump');
    this.kit.shake(0.6);
    const h = this.body[0];
    this.kit.puff(cx(h.c, this.cols), cz(h.r, this.rows), 0xffffff);
  }

  /** Draw the worm between its last step and this one (k 0..1): a ball per cell and one between each two. */
  draw(k) {
    const n = this.body.length;
    const at = (i) => {
      const a = this.prev[i] || this.body[i], b = this.body[i];
      const jump = Math.abs(a.c - b.c) + Math.abs(a.r - b.r) > 1; // (through a molehill)
      const f = jump ? (k < 0.5 ? 0 : 1) : k;
      return [cx(a.c + (b.c - a.c) * f, this.cols), cz(a.r + (b.r - a.r) * f, this.rows)];
    };
    const pts = [];
    for (let i = 0; i < n; i++) {
      const p = at(i), q = i && pts[pts.length - 1];
      if (q && Math.hypot(q[0] - p[0], q[1] - p[1]) < 1.5) pts.push([(q[0] + p[0]) / 2, (q[1] + p[1]) / 2, i - 0.5]);
      pts.push([p[0], p[1], i]);
    }
    while (this.segs.length < pts.length - 1) {
      const s = M(SPH(0.44), BODY);
      this.kit.root.add(s);
      this.segs.push(s);
    }
    const [hx, hz] = pts[0];
    const wob = this.grace > 0 ? Math.sin(this.wob * 30) * 0.08 : 0;
    this.headM.position.set(hx + wob, 0.45, hz);
    this.headM.rotation.y = Math.atan2(this.dir[0], this.dir[1]);
    this.headM.scale.setScalar(this.dash ? 1.1 : 1);
    for (let i = 0; i < this.segs.length; i++) {
      const s = this.segs[i], p = pts[i + 1];
      s.visible = !!p;
      if (!p) continue;
      const thin = 1 - Math.max(0, (p[2] - (n - 4)) / 4) * 0.45; // (the last cells taper off)
      s.position.set(p[0], 0.36 + Math.sin(p[2] * 1.3 - this.wave) * 0.035, p[1]);
      s.scale.set(thin, 0.85 * thin, thin);
      s.material = toon(Math.floor(p[2]) % 2 ? BODY2 : this.dash ? 0xc8f06a : BODY);
    }
    this.bump.visible = this.grace > 0;
    if (this.grace > 0) this.bump.position.set(hx + this.dir[0] * 0.6, 1.2 + Math.sin(this.wob * 8) * 0.1, hz + this.dir[1] * 0.6);
    this.berry.rotation.y += 0.02;
  }

  idle() { this.berry.rotation.y += 0.01; }

  hud() { return this.goal ? [[t('arc.snake.berries'), this.eaten]] : [[t('arc.score'), this.score], [t('arc.snake.berries'), this.eaten]]; }
  goalText() { return t('arc.snake.goal', { n: this.goal, got: this.eaten }); }
  keys() { return this.kit.puzzle ? 'arc.snake.keys' : 'arc.snake.keysDash'; }
  overText() { return t('arc.snake.again', { n: this.goal }); }

  steps() {
    return [
      { key: 'arc.snake.t1', on: 'turn' },
      { key: 'arc.snake.t2', on: 'eat' },
      { key: 'arc.snake.t3', time: 4 },
      ...(this.kit.puzzle ? [] : [{ key: 'arc.snake.t4', on: 'dash' }]),
    ];
  }

  stats() {
    const s = this.eaten;
    return { mastery: [10, 20, 30].filter((n) => s >= n).map((n) => `b${n}`), trials: s >= 20 ? ['snake.twenty'] : [] };
  }
}
