import * as THREE from 'three';
import { t } from '../../../core/i18n.js';
import { markA11y } from '../../../core/outline.js';
import { homeToward } from '../../../core/assist.js';
import { M, SPH, BOX, CYL, CONE, Dots, eyes, toon, checker } from './util.js';

// Brick Bonk (a breakout game): keep the ball bouncing with your paddle and bonk every brick out of the wall.
// Where the ball hits the paddle decides where it goes: the middle sends it straight up, the edges send it off
// at an angle. Teaches timing and angles. Stick, arrow keys or the mouse move the paddle; [A] (or a click)
// launches the ball. Three balls; a cleared wall brings the next one, a little faster.
// The walls are pictures (WALLS): plain bricks, stone ones (two bonks), boom ones (they take their neighbours along)
// and gift ones: the gift falls, and catching it means leaving the ball for a moment (a wider paddle, two more balls,
// a ball that goes through bricks, a ball more in hand). Every brick bonked before the ball is back on the paddle is
// worth more than the one before (so getting the ball in behind the wall pays). Every fourth wall is a brick grumble's:
// it walks about behind its bricks and throws mud, which makes the paddle small for a while: dodge it.
// Help me play: game speed; forgiving timing catches balls a little past the paddle's ends; aim help shows the
// ball's path ahead (a lot: further, and the ball leans toward the bricks). Puzzle: a small wall, no game over
// (a lost ball is just another try).

const W = 13, H = 17;
const PZ = 7.4; // the paddle's line
const BR = 0.24; // ball radius
const ROW_COLORS = [0xff5d73, 0xff9f1c, 0xffd23f, 0x3ddc97, 0x4cc9f0, 0x9b5de5];

// 1 plain, 2 stone (two bonks), G a gift, X boom, = steel (never breaks and need not), . nothing; BOSS: the grumble's
const BOSS = ['1111111111', '1G111111G1'];
export const WALLS = [
  ['1111111111', '11G1111G11', '1111111111', '1111111111', '1111111111'],
  ['1.1.1.1.1.', '.1.G.1.1.1', '1.1.X.1.G.', '.1.1.1.1.1', '1.1.1.1.1.'],
  ['....22....', '...1111...', '..11GG11..', '.11111111.', '1112112111'],
  BOSS,
  ['.11....11.', '1111..1111', '1111221111', '.1111G111.', '..1X11X1..', '...1111...', '....11....'],
  ['2222222222', '1111111111', '=.1G11G1.=', '1111111111', '2.2.22.2.2'],
  ['..111111..', '.1......1.', '1.2.GG.2.1', '1........1', '1.X....X.1', '1..1111..1', '.1......1.', '..111111..'],
  BOSS,
  ['1X1111X111', '1111X11111', '11G1111G11', '1111111X11', '1X11111111'],
  ['2121212121', '1.G....G.1', '1.=1111=.1', '1.=1XX1=.1', '1.111111.1', '2121212121'],
];
const LOOP = 4; // after the last wall it goes on from this one, faster

export function bonkWall(n, small = false, own = null) {
  const rows = own || (small ? ['111111', '111111'] : WALLS[n < WALLS.length ? n : LOOP + (n - WALLS.length) % (WALLS.length - LOOP)]);
  const out = [], cols = rows[0].length;
  rows.forEach((row, r) => [...row].forEach((ch, c) => {
    if (ch === '.') return;
    out.push({ c, r, x: (c - (cols - 1) / 2) * 1.2, z: -7 + (rows === BOSS ? r + 4 : r) * 0.7, hp: ch === '2' ? 2 : 1, kind: { 2: 'stone', G: 'gift', X: 'boom', '=': 'steel' }[ch] || 'plain' });
  }));
  out.boss = rows === BOSS;
  return out;
}

const GIFTS = {
  wide: { color: 0x3ddc97 }, balls: { color: 0x4cc9f0 }, through: { color: 0xff9f1c }, life: { color: 0xff7eb6 },
};
const WIDE = 14, THROUGH = 6, MUDDY = 5; // seconds
const BASE = 1.25; // half the paddle

export class BonkGame {
  constructor(kit) {
    this.kit = kit;
    this.puzzle = !!kit.puzzle;
    this.w = W; this.h = H;
    const root = kit.root;
    const floor = checker(13, 17, '#ffe7c4', '#fbdcb2');
    floor.position.y = -0.05;
    root.add(floor);
    this.paddle = new THREE.Group();
    const plank = M(BOX(1, 0.4, 0.5), 0x8a5a32);
    this.plank = plank;
    this.paddle.add(plank);
    const nose = M(SPH(0.28, 12, 8), 0xffd23f, 0, 0.35, 0);
    const e = eyes(0.9, 0.14);
    e.position.set(0, 0.42, 0.2);
    this.paddle.add(nose, e);
    markA11y(this.paddle, 'player', [plank]);
    root.add(this.paddle);
    this.ballM = M(SPH(BR, 14, 10), 0xffffff);
    this.ballM.add(M(SPH(BR * 0.45, 8, 6), 0xff5d73, 0, 0, BR * 0.75));
    markA11y(this.ballM, 'item');
    root.add(this.ballM);
    this.dots = new Dots(root, 0xffffff, 30, 0.07);
    this.brickG = new THREE.Group();
    root.add(this.brickG);
    this.fallG = new THREE.Group(); // gifts and mud on their way down
    root.add(this.fallG);
    this.extraM = [];
    this.bossM = this.makeBoss();
    root.add(this.bossM);
    this.livesM = [];
    for (let i = 0; i < 5; i++) { const s = M(SPH(0.18, 10, 8), 0xffffff, -5.9 + i * 0.5, 0.2, 8.1); this.livesM.push(s); root.add(s); }
    this.reset();
  }

  reset() {
    this.score = 0;
    this.walls = 0;
    this.lives = 3;
    this.state = 'play';
    this.px = 0;
    this.hw = BASE;
    this.speed = 9;
    this.lost = 0;
    this.wide = this.muddy = this.through = 0;
    this.chain = 0;
    this.beaten = 0;
    this.gifts = 0;
    this.buildWall();
    this.serve();
  }

  /** The first ball (there is only one, but for the 'more balls' gift). */
  get ball() { return this.balls[0]; }
  set ball(b) { this.balls = [b]; }

  buildWall() {
    this.brickG.clear();
    this.fallG.clear();
    this.falls = [];
    const wall = bonkWall(this.walls, this.puzzle, this.kit.puzzle?.wall);
    this.boss = wall.boss ? { x: 0, z: -6.1, w: 1.5, h: 0.75, hp: this.walls > 4 ? 12 : 8, of: this.walls > 4 ? 12 : 8, t: 0, throwT: 3, hurt: 0 } : null;
    this.bricks = wall.map((b) => {
      const m = new THREE.Group();
      const color = b.kind === 'stone' || b.kind === 'steel' ? (b.kind === 'steel' ? 0x5a6080 : 0xa9aec4) : ROW_COLORS[b.r % ROW_COLORS.length];
      m.add(M(BOX(1.08, 0.45, 0.58), color));
      // what is special about it is a shape on top, not only a colour
      if (b.kind === 'plain') m.add(M(BOX(0.8, 0.06, 0.3), 0xffffff, 0, 0.25, 0));
      else if (b.kind === 'stone') m.add(M(BOX(0.36, 0.08, 0.4), 0xc9cde0, -0.26, 0.25, 0), M(BOX(0.36, 0.08, 0.4), 0xc9cde0, 0.26, 0.25, 0));
      else if (b.kind === 'steel') for (const x of [-0.4, 0.4]) m.add(M(SPH(0.08, 8, 6), 0xdfe3f4, x, 0.24, 0));
      else if (b.kind === 'gift') m.add(M(BOX(0.16, 0.08, 0.6), 0xffffff, 0, 0.25, 0), M(BOX(1.1, 0.08, 0.14), 0xffffff, 0, 0.25, 0), M(SPH(0.13, 8, 6), 0xffffff, 0, 0.36, 0));
      else m.add(M(SPH(0.2, 12, 8), 0x2b2340, 0, 0.3, 0), M(CONE(0.07, 0.16, 6), 0xffd23f, 0, 0.55, 0));
      m.position.set(b.x, 0.22, b.z);
      markA11y(m, 'target', [m.children[0]]);
      this.brickG.add(m);
      return { ...b, m };
    });
    this.bossM.visible = !!this.boss;
  }

  /** The brick grumble: a grumpy heap of bricks with a frown. */
  makeBoss() {
    const g = new THREE.Group();
    const body = M(BOX(3, 1.0, 1.4), 0xb0483a, 0, 0.5, 0);
    g.add(body);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) g.add(M(BOX(0.62, 0.1, 0.5), r % 2 ? 0xd06a50 : 0xc85a44, -1.08 + c * 0.72 + (r ? 0.1 : -0.1), 1.02, -0.34 + r * 0.66));
    const e = eyes(2.4, 0.2);
    e.position.set(0, 1.16, 0.3);
    e.rotation.x = -0.7;
    g.add(e);
    for (const s of [-1, 1]) { const b = M(BOX(0.62, 0.14, 0.16), 0x4a1c18, s * 0.5, 1.5, 0.06); b.rotation.y = s * 0.42; g.add(b); }
    g.add(M(CONE(0.24, 0.5, 6), 0xffd23f, -1.2, 1.2, -0.3), M(CONE(0.24, 0.5, 6), 0xffd23f, 1.2, 1.2, -0.3));
    markA11y(g, 'target', [body]);
    g.userData.body = body;
    g.visible = false;
    return g;
  }

  serve() {
    this.held = true;
    this.chain = 0;
    this.ball = { x: this.px, z: PZ - 0.55, vx: 0, vz: 0 };
  }

  launch() {
    if (!this.held) return;
    this.held = false;
    const a = (this.kit.rng() - 0.5) * 0.6;
    this.ball.vx = Math.sin(a) * this.speed;
    this.ball.vz = -Math.cos(a) * this.speed;
    this.kit.sfx('jump');
    this.kit.did('launch');
  }

  update(dt, I) {
    // how wide the paddle is: a gift widens it, mud makes it small
    for (const k of ['wide', 'muddy', 'through']) this[k] = Math.max(0, this[k] - dt);
    this.hw += (BASE * (this.wide > 0 ? 1.5 : 1) * (this.muddy > 0 ? 0.62 : 1) - this.hw) * Math.min(1, dt * 12);
    // the paddle: the mouse (when it moved lately), else the stick
    const lim = W / 2 - this.hw - 0.05;
    const m = I.mouse;
    if (m?.fresh) this.px += (Math.max(-lim, Math.min(lim, m.x)) - this.px) * Math.min(1, dt * 20);
    else this.px = Math.max(-lim, Math.min(lim, this.px + I.x * 15 * dt));
    if (Math.abs(I.x) > 0.3 || (m?.fresh && m.down)) this.kit.did('move');
    if (I.aPressed || m?.pressed) this.launch();
    if (this.held) { this.ball.x = this.px; this.ball.z = PZ - 0.55; }
    else for (let i = 0; i < 4; i++) { this.physics(dt / 4); if (this.state !== 'play' || this.held) break; }
    if (this.state === 'play') { this.updateFalls(dt); if (this.boss && !this.held) this.updateBoss(dt); }
    this.draw(dt);
  }

  physics(dt) {
    for (const b of [...this.balls]) {
      this.move(b, dt);
      if (this.state !== 'play' || this.held) return;
    }
    if (this.balls.some((b) => b.gone)) {
      const left = this.balls.filter((b) => !b.gone);
      if (left.length) this.balls = left; else this.lose();
    }
  }

  move(b, dt) {
    if (this.kit.aim() >= 2 && b.vz < 0) {
      const v = { x: b.vx, y: b.vz };
      homeToward({ x: b.x, y: b.z }, v, this.bricks.filter((k) => k.hp > 0 && k.kind !== 'steel').map((k) => ({ x: k.x, y: k.z })), 1, dt, { range: 4 });
      b.vx = v.x; b.vz = v.y;
    }
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    if (b.x < -W / 2 + BR) { b.x = -W / 2 + BR; b.vx = Math.abs(b.vx); this.kit.sfx('land'); }
    if (b.x > W / 2 - BR) { b.x = W / 2 - BR; b.vx = -Math.abs(b.vx); this.kit.sfx('land'); }
    if (b.z < -H / 2 + BR) { b.z = -H / 2 + BR; b.vz = Math.abs(b.vz); this.kit.sfx('land'); }
    // the paddle (forgiving timing: a little past its ends still counts)
    const extra = this.kit.timing() > 1 ? 0.4 : 0;
    if (b.vz > 0 && b.z > PZ - 0.25 - BR && b.z < PZ + 0.3 && Math.abs(b.x - this.px) < this.hw + BR + extra) {
      const off = Math.max(-1, Math.min(1, (b.x - this.px) / this.hw));
      const a = off * 1.05; // up to 60 degrees
      // a little faster with every hit, until the wall is down or the ball lost
      const sp = Math.min(this.speed + 6, Math.hypot(b.vx, b.vz) + 0.22);
      b.vx = Math.sin(a) * sp;
      b.vz = -Math.cos(a) * sp;
      b.z = PZ - 0.25 - BR;
      this.kit.tone(64 + Math.round(off * 5), 0.1, { type: 'square', vol: 0.07 });
      this.kit.did(Math.abs(off) > 0.45 ? 'edge' : 'hit');
      this.paddle.scale.y = 0.6;
      this.chain = 0;
    }
    // bricks
    for (const k of this.bricks) {
      if (k.hp <= 0) continue;
      const dx = b.x - k.x, dz = b.z - k.z;
      const ox = 0.54 + BR - Math.abs(dx), oz = 0.29 + BR - Math.abs(dz);
      if (ox <= 0 || oz <= 0) continue;
      const soft = this.through > 0 && k.kind !== 'steel'; // (a 'through' ball flies on)
      if (!soft) { if (ox < oz) b.vx = Math.sign(dx) * Math.abs(b.vx); else b.vz = Math.sign(dz) * Math.abs(b.vz); }
      this.bonk(k, soft ? 2 : 1);
      if (this.held || this.state !== 'play') return;
      break;
    }
    // the brick grumble
    const B = this.boss;
    if (B && B.hurt <= 0) {
      const dx = b.x - B.x, dz = b.z - B.z, ox = B.w + BR - Math.abs(dx), oz = B.h + BR - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        if (ox < oz) b.vx = Math.sign(dx) * Math.abs(b.vx); else b.vz = Math.sign(dz) * Math.abs(b.vz);
        this.hitBoss(b);
        if (this.held || this.state !== 'play') return;
      }
    }
    // (never a ball that only goes from side to side)
    const v = Math.hypot(b.vx, b.vz), least = v * 0.22;
    if (Math.abs(b.vz) < least) { b.vz = (b.vz < 0 ? -1 : 1) * least; b.vx = Math.sign(b.vx || 1) * Math.sqrt(v * v - least * least); }
    if (b.z > H / 2 + 0.5) b.gone = true;
  }

  /** What a brick is worth now: more for every one bonked since the ball was last on the paddle. */
  points(k) {
    this.chain++;
    return 10 * (5 - Math.min(4, k.r)) * Math.min(5, 1 + Math.floor((this.chain - 1) / 3));
  }

  bonk(k, by = 1) {
    if (k.kind === 'steel') { this.kit.sfx('land'); return; }
    k.hp -= by;
    if (k.hp > 0) { // a stone brick cracks first
      this.kit.puff(k.x, k.z, 0xdfe3f4, { count: 5 });
      this.kit.tone(60, 0.08, { type: 'square', vol: 0.06 });
      k.m.children[1].position.set(-0.3, 0.25, 0.06); k.m.children[1].rotation.y = 0.35; k.m.children[2].position.set(0.28, 0.2, -0.05); k.m.children[2].rotation.y = -0.4;
      return;
    }
    k.hp = 0;
    k.m.visible = false;
    this.score += this.points(k);
    this.kit.puff(k.x, k.z, ROW_COLORS[k.r % ROW_COLORS.length], { count: 10 });
    this.kit.tone(72 + (k.r % 5) * 2 + Math.min(12, this.chain), 0.08, { type: 'square', vol: 0.06 });
    this.kit.did('brick');
    if (k.kind === 'gift') this.drop(k.x, k.z);
    if (k.kind === 'boom') {
      this.kit.sfx('bump');
      this.kit.shake(0.35);
      this.kit.puff(k.x, k.z, 0xffd23f, { count: 22, speed: 6 });
      for (const o of this.bricks) if (o.hp > 0 && Math.abs(o.x - k.x) < 1.3 && Math.abs(o.z - k.z) < 0.8) this.bonk(o, 2);
    }
    if (!this.boss && this.state === 'play' && !this.held && this.bricks.every((x) => x.hp <= 0 || x.kind === 'steel')) this.cleared();
  }

  // ---------- gifts and mud ----------

  drop(x, z) {
    // a ball more in hand comes once in a while, and only when one is missing
    const kinds = ['wide', 'balls', 'through'];
    const kind = this.lives < 3 && this.gifts % 4 === 3 ? 'life' : kinds[Math.floor(this.kit.rng() * kinds.length)];
    this.gifts++;
    const G = GIFTS[kind], g = new THREE.Group();
    g.add(M(CYL(0.42, 0.42, 0.24, 18), G.color));
    if (kind === 'wide') g.add(M(BOX(0.6, 0.08, 0.14), 0xffffff, 0, 0.15, 0), M(CONE(0.13, 0.2, 3), 0xffffff, -0.3, 0.15, 0), M(CONE(0.13, 0.2, 3), 0xffffff, 0.3, 0.15, 0));
    if (kind === 'balls') for (const [a, b] of [[-0.16, 0.1], [0.16, 0.1], [0, -0.16]]) g.add(M(SPH(0.12, 8, 6), 0xffffff, a, 0.16, b));
    if (kind === 'through') { const m = M(CONE(0.22, 0.4, 4), 0xffffff, 0, 0.16, 0); m.rotation.x = -Math.PI / 2; g.add(m); }
    if (kind === 'life') g.add(M(SPH(0.13, 8, 6), 0xffffff, -0.1, 0.16, -0.05), M(SPH(0.13, 8, 6), 0xffffff, 0.1, 0.16, -0.05), M(CONE(0.19, 0.1, 4), 0xffffff, 0, 0.16, 0.12));
    markA11y(g, 'item');
    this.fallG.add(g);
    this.falls.push({ kind, x, z, v: 3.4, m: g });
  }

  updateFalls(dt) {
    for (const f of this.falls) {
      f.z += f.v * dt;
      f.m.position.set(f.x, 0.4, f.z);
      if (f.kind === 'mud') f.m.rotation.y += dt * 4;
      if (Math.abs(f.z - PZ) < 0.55 && Math.abs(f.x - this.px) < this.hw + 0.3) { f.gone = true; this.caught(f); }
      else if (f.z > H / 2 + 0.6) f.gone = true;
      if (f.gone) f.m.removeFromParent();
    }
    this.falls = this.falls.filter((f) => !f.gone);
  }

  caught(f) {
    if (f.kind === 'mud') {
      this.muddy = MUDDY;
      this.wide = 0;
      this.kit.sfx('splat');
      this.kit.shake(0.3);
      this.kit.puff(f.x, PZ, 0x6a4a2a, { count: 14 });
      return;
    }
    this.score += 50;
    this.kit.sfx('coin');
    this.kit.puff(f.x, PZ, GIFTS[f.kind].color, { count: 14 });
    this.kit.toast?.(t(`arc.bonk.g.${f.kind}`));
    if (f.kind === 'wide') { this.wide = WIDE; this.muddy = 0; }
    else if (f.kind === 'through') this.through = THROUGH;
    else if (f.kind === 'life') this.lives = Math.min(5, this.lives + 1);
    else if (!this.held) {
      const b = this.ball, sp = Math.hypot(b.vx, b.vz) || this.speed, a = Math.atan2(b.vx, b.vz);
      for (const k of [-0.5, 0.5]) this.balls.push({ x: b.x, z: b.z, vx: Math.sin(a + k) * sp, vz: Math.cos(a + k) * sp });
    }
  }

  // ---------- the brick grumble ----------

  updateBoss(dt) {
    const B = this.boss, cross = B.hp <= B.of / 2;
    B.t += dt * (cross ? 1.5 : 1);
    B.hurt = Math.max(0, B.hurt - dt);
    B.x = Math.sin(B.t * 0.9) * 4.4;
    B.throwT -= dt;
    if (B.throwT < 0.45 && !B.warned) { B.warned = true; this.kit.tone(50, 0.25, { type: 'sawtooth', vol: 0.05 }); }
    if (B.throwT <= 0) {
      B.throwT = cross ? 1.9 : 2.8;
      B.warned = false;
      const m = new THREE.Group();
      m.add(M(SPH(0.36, 8, 6), 0x6a4a2a), M(SPH(0.2, 8, 6), 0x8a6238, 0.2, 0.14, 0.1), M(SPH(0.16, 8, 6), 0x54381e, -0.2, 0.12, -0.12));
      markA11y(m, 'enemy');
      this.fallG.add(m);
      this.falls.push({ kind: 'mud', x: Math.max(-W / 2 + 0.6, Math.min(W / 2 - 0.6, this.px)), z: B.z + 0.8, v: 5.6, m });
    }
  }

  hitBoss(b) {
    const B = this.boss;
    B.hp -= this.through > 0 ? 2 : 1;
    B.hurt = 0.3;
    this.score += 40;
    this.kit.puff(b.x, b.z, 0xd06a50, { count: 14, speed: 4 });
    this.kit.tone(48, 0.16, { type: 'square', vol: 0.09 });
    this.kit.shake(0.25);
    if (B.hp > 0) return;
    this.beaten++;
    this.score += 300;
    this.kit.puff(B.x, B.z, 0xd06a50, { count: 40, speed: 7 });
    this.cleared();
  }

  cleared() {
    if (this.puzzle) { this.state = 'won'; return; }
    this.walls++;
    this.score += 100;
    this.kit.confetti(0, -4);
    this.kit.sfx('fanfare');
    this.speed = Math.min(13, this.speed + 0.5);
    this.through = 0;
    this.buildWall();
    this.serve();
    if (this.boss) this.kit.toast?.(t('arc.bonk.boss'));
  }

  lose() {
    this.kit.sfx('bump');
    this.kit.shake(0.4);
    this.kit.fail('timing');
    if (this.puzzle) { this.serve(); return; }
    this.lives--;
    if (this.lives <= 0) { this.state = 'over'; return; }
    this.serve();
  }

  /** The ball's path ahead (aim help): along its way, off the walls, until the paddle line or a brick. */
  path() {
    const b = this.ball;
    let x = b.x, z = b.z, vx = b.vx, vz = b.vz;
    if (this.held) { vx = 0; vz = -1; }
    const pts = [{ x, z }];
    const len = this.kit.aim() >= 2 ? 26 : 12;
    let left = len;
    const sp = Math.hypot(vx, vz) || 1;
    vx /= sp; vz /= sp;
    for (let i = 0; i < 400 && left > 0; i++) {
      x += vx * 0.1; z += vz * 0.1; left -= 0.1;
      if (x < -W / 2 + BR) { vx = Math.abs(vx); pts.push({ x, z }); }
      if (x > W / 2 - BR) { vx = -Math.abs(vx); pts.push({ x, z }); }
      if (z < -H / 2 + BR) { vz = Math.abs(vz); pts.push({ x, z }); }
      if (vz > 0 && z > PZ - 0.5) break;
      if (this.bricks.some((k) => k.hp > 0 && Math.abs(x - k.x) < 0.54 + BR && Math.abs(z - k.z) < 0.29 + BR)) break;
    }
    pts.push({ x, z });
    return pts;
  }

  draw(dt) {
    this.paddle.position.set(this.px, 0.2, PZ);
    this.plank.scale.x = this.hw * 2;
    this.paddle.scale.y += (1 - this.paddle.scale.y) * Math.min(1, dt * 10);
    this.ballM.position.set(this.ball.x, 0.3, this.ball.z);
    this.ballM.rotation.y += dt * 6;
    this.balls.slice(1).forEach((b, i) => {
      const m = this.extraM[i] ||= (() => { const n = M(SPH(BR, 14, 10), 0xffffff); markA11y(n, 'item'); this.kit.root.add(n); return n; })();
      m.position.set(b.x, 0.3, b.z);
    });
    this.extraM.forEach((m, i) => { m.visible = i < this.balls.length - 1; });
    const hot = this.through > 0;
    for (const m of [this.ballM, ...this.extraM]) m.material = toon(hot ? 0xff9f1c : 0xffffff);
    this.plank.material = toon(this.muddy > 0 ? 0x54381e : this.wide > 0 ? 0x2fae78 : 0x8a5a32);
    const B = this.boss;
    if (B) {
      this.bossM.position.set(B.x, Math.abs(Math.sin(B.t * 5)) * 0.12, B.z);
      this.bossM.rotation.z = Math.sin(B.t * 5) * 0.05;
      this.bossM.scale.setScalar(1 + (B.hurt > 0 ? 0.12 : 0) + (B.throwT < 0.45 ? 0.08 : 0));
      this.bossM.userData.body.material = toon(B.hurt > 0 ? 0xffffff : B.hp <= B.of / 2 ? 0xd8342a : 0xb0483a);
    }
    if (this.kit.aim() > 0 && this.state === 'play') this.dots.set(this.path(), 0.5, 0.25); else this.dots.hide();
    this.livesM.forEach((s, i) => { s.visible = !this.puzzle && i < this.lives; });
  }

  idle(dt) { this.draw(dt); }

  hud() { return this.puzzle ? [[t('arc.bonk.left'), this.bricks.filter((k) => k.hp > 0).length]] : [[t('arc.score'), this.score], [t('arc.bonk.walls'), this.walls], ...(this.boss ? [[t('arc.bonk.bossHp'), this.boss.hp]] : []), ...(this.chain > 3 ? [[`×${Math.min(5, 1 + Math.floor((this.chain - 1) / 3))}`, '']] : [])]; }
  goalText() { return t('arc.bonk.goal'); }
  keys() { return 'arc.bonk.keys'; }
  poorGame() { return this.score < 60; }

  steps() {
    return [
      { key: 'arc.bonk.t1', on: 'move' },
      { key: 'arc.bonk.t2', on: 'launch' },
      { key: 'arc.bonk.t3', on: 'edge' },
    ];
  }

  stats() {
    const w = this.walls;
    return { mastery: [...[1, 2, 3].filter((n) => w >= n).map((n) => `wall${n}`), ...(this.beaten ? ['boss'] : [])], trials: w >= 1 ? ['bonk.wall'] : [] };
  }
}
