import * as THREE from 'three';
import { t } from '../../../core/i18n.js';
import { markA11y } from '../../../core/outline.js';
import { aimAt, homeToward } from '../../../core/assist.js';
import { faceted } from '../../../core/palette.js';
import { M, SPH, CONE, CYL, BOX, TOR, toon, basic } from './util.js';

// Rock Patrol (a space-rock shooter): Pip's little three-cornered rocket keeps the space lanes clear of drifting
// rocks. Big rocks break into two smaller ones when zapped, the small ones into dust. The field wraps around:
// fly off one side and you come back on the other. The rocket drifts on after you stop pushing (momentum), so
// steering is turning, then a push, then letting it glide. Teaches aiming and steering with momentum.
// Stick left/right (or arrows) turns, [A] or stick up pushes (a held button: hold to toggle works), [B] zaps.
// Three rockets; after a bump a bubble keeps you safe for a moment.
// Zaps that all hit make a chain: every four in a row the rocks are worth more (up to x4), one miss and it is back to
// x1, so aiming pays and spraying does not. New things come with the waves: ice rocks (fast, break in three), iron ones
// (three zaps), a grumble's saucer that crosses the field and shoots back, and every fifth wave a king rock that comes
// after you. Some rocks and every saucer leave something to fly over: three zaps at once, or a shield for one bump.
// Help me play: game speed; forgiving timing makes the rocket's bump smaller and the bubble longer; aim help
// bends zaps toward rocks in front (a lot: the zaps curve too). Puzzle: clear the rocks (no game over).

const W = 24, H = 15;
const SIZES = { 4: { r: 2.5, pts: 500, sp: 1.3 }, 3: { r: 1.25, pts: 20, sp: 1.6 }, 2: { r: 0.78, pts: 50, sp: 2.3 }, 1: { r: 0.45, pts: 100, sp: 3.0 } };
const TRIPLE = 9; // seconds of three zaps at once
const ROCK_GEO = {};
const rockGeo = (s) => (ROCK_GEO[s] ||= (() => { const g = faceted(new THREE.IcosahedronGeometry(SIZES[s].r, s > 3 ? 1 : 0)); g.userData.shared = true; return g; })());
const wrap = (v, L) => ((v + L / 2) % L + L) % L - L / 2;
// what crosses the field's edge is cut off there and shows on the other side at once (a copy one field over:
// up to four copies of a rock or the rocket near a corner, all clipped to the board)
const COPIES = [[0, 0], [1, 0], [0, 1], [1, 1]];
function placeCopies(group, x, z, r) {
  const dx = x > W / 2 - r ? -W : x < -W / 2 + r ? W : 0, dz = z > H / 2 - r ? -H : z < -H / 2 + r ? H : 0;
  group.position.set(x, 0.3, z);
  group.children.forEach((c, i) => {
    const [cx, cz] = COPIES[i];
    c.visible = (!cx || dx !== 0) && (!cz || dz !== 0);
    c.position.set(cx * dx, 0, cz * dz);
  });
}
const clipMat = (mat, planes) => { mat.clippingPlanes = planes; return mat; };
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Vector3(), _u = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

export class RocksGame {
  constructor(kit) {
    this.kit = kit;
    this.puzzle = kit.puzzle;
    this.w = W; this.h = H;
    const root = kit.root;
    root.add(M(BOX(W, 0.1, H), 0x1b1640, 0, -0.1, 0));
    const r = kit.rng;
    for (let i = 0; i < 70; i++) root.add(M(SPH(0.04 + r() * 0.05, 6, 4), basic(0xfff4b8), (r() - 0.5) * W, 0, (r() - 0.5) * H));
    // the field's edges as seen from the camera (each frame: draw()): a plane through each edge of the board and
    // the camera, so nothing shows past the frame on screen (not even a tall rock's top); rocks, the rocket and
    // zaps are clipped to them
    this.edges = [[-W / 2, -H / 2, -W / 2, H / 2], [W / 2, H / 2, W / 2, -H / 2], [W / 2, -H / 2, -W / 2, -H / 2], [-W / 2, H / 2, W / 2, H / 2]];
    this.clip = this.edges.map(() => new THREE.Plane());
    // the rocket: a flat three-cornered ship with a window and a flame (four copies for the wrap: placeCopies)
    const C = this.clip;
    const hullMat = clipMat(toon(kit.p?.color ?? 0xffffff), C), winMat = clipMat(toon(0x8fd8ff), C);
    const flameMat = clipMat(toon(0xff9f1c, { emissive: 0x804000 }), C);
    const bubMat = clipMat(new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.25, depthWrite: false }), C);
    const bubGeo = new THREE.SphereGeometry(1.0, 16, 12);
    const ship = new THREE.Group();
    this.flames = []; this.bubbles = []; this.hulls = [];
    for (let i = 0; i < COPIES.length; i++) {
      const body = new THREE.Group();
      const hull = M(CONE(0.5, 1.3, 3), hullMat);
      hull.rotation.x = Math.PI / 2;
      hull.rotation.y = Math.PI;
      hull.scale.set(1, 1, 0.45);
      body.add(hull, M(SPH(0.18, 10, 8), winMat, 0, 0.18, 0.05));
      const flame = M(CONE(0.22, 0.6, 8), flameMat, 0, 0, -0.85);
      flame.rotation.x = -Math.PI / 2;
      const bubble = new THREE.Mesh(bubGeo, bubMat);
      body.add(flame, bubble);
      body.scale.setScalar(1.3);
      this.flames.push(flame); this.bubbles.push(bubble); this.hulls.push(hull);
      ship.add(body);
    }
    markA11y(ship, 'player', this.hulls);
    ship.userData.clip = C;
    root.add(ship);
    this.ship = ship;
    this.rockG = new THREE.Group();
    root.add(this.rockG);
    this.shotG = new THREE.Group();
    root.add(this.shotG);
    this.giftG = new THREE.Group();
    root.add(this.giftG);
    // the grumble's saucer, and the ring of the shield
    const uf = new THREE.Group(), cm = (c, o) => clipMat(toon(c, o).clone(), C);
    const disc = M(SPH(0.85, 18, 10), cm(0xe0459a)); disc.scale.y = 0.32;
    const head = M(SPH(0.42, 12, 10), cm(0x6fbf73), 0, 0.28, 0);
    uf.add(disc, head);
    for (const x of [-0.15, 0.15]) uf.add(M(SPH(0.12, 8, 6), cm(0xffffff), x, 0.55, 0.26), M(SPH(0.06, 8, 6), cm(0x2b2340), x, 0.6, 0.34));
    for (let i = 0; i < 6; i++) uf.add(M(SPH(0.09, 8, 6), cm(0xffd23f, { emissive: 0x806000 }), Math.cos(i * 1.047) * 0.7, 0.12, Math.sin(i * 1.047) * 0.7));
    markA11y(uf, 'enemy', [disc]);
    uf.visible = false;
    root.add(uf);
    this.saucerM = uf;
    this.shieldM = M(TOR(1.0, 0.07), clipMat(basic(0x3ddc97), C));
    this.shieldM.rotation.x = Math.PI / 2;
    this.shieldM.visible = false;
    root.add(this.shieldM);
    this.livesM = [];
    for (let i = 0; i < 5; i++) { const l = M(CONE(0.2, 0.45, 3), kit.p?.color ?? 0xffffff, -W / 2 + 0.6 + i * 0.6, 0.1, -H / 2 + 0.6); l.rotation.x = -Math.PI / 2; this.livesM.push(l); root.add(l); }
    this.shots = [];
    this.reset();
  }

  get holdButtons() { return ['a']; }

  reset() {
    this.s = { x: 0, z: 0, vx: 0, vz: 0, a: Math.PI };
    this.lives = 3;
    this.score = 0;
    this.wave = 0;
    this.waves = 0;
    this.state = 'play';
    this.safe = 2;
    this.misses = 0;
    this.shots.forEach((b) => b.m.removeFromParent());
    this.shots = [];
    this.gifts = []; this.giftG.clear();
    this.triple = 0; this.shield = false;
    this.chain = 0; this.kings = 0;
    this.saucer = null; this.saucerT = 9;
    this.extraAt = 3000;
    this.rockG.clear();
    this.rocks = [];
    this.fireT = 0;
    this.nextWave();
  }

  nextWave() {
    this.wave++;
    const king = !this.puzzle && this.wave % 5 === 0;
    const n = this.puzzle ? (this.puzzle.goal?.rocks || 3) : king ? 2 : Math.min(8, 2 + this.wave - Math.floor(this.wave / 5));
    if (king) { this.addRock(4, this.s.x > 0 ? -W / 2 + 3 : W / 2 - 3, this.s.z > 0 ? -4 : 4, this.kit.rng() * 6.28, 'king'); this.kit.toast?.(t('arc.rocks.g.king')); }
    if (!this.puzzle && (this.wave === 2 || this.wave === 3)) this.kit.toast?.(t(this.wave === 2 ? 'arc.rocks.g.ice' : 'arc.rocks.g.iron'));
    for (let i = 0; i < n; i++) {
      let x, z;
      do { x = (this.kit.rng() - 0.5) * W; z = (this.kit.rng() - 0.5) * H; } while (Math.hypot(x - this.s.x, z - this.s.z) < 6);
      // from the second wave some are ice, from the third some are iron
      const kind = this.puzzle ? this.puzzle.goal?.kinds?.[i] || null : king ? null : this.wave >= 3 && i === 1 ? 'iron' : this.wave >= 2 && i === 0 ? 'ice' : this.wave >= 6 && i === 2 ? 'iron' : null;
      this.addRock(3, x, z, this.kit.rng() * Math.PI * 2, kind);
    }
  }

  addRock(size, x, z, ang, kind = null) {
    const S = SIZES[size];
    const sp = S.sp * (0.8 + this.kit.rng() * 0.4) * (1 + Math.min(0.5, (this.wave - 1) * 0.08)) * (kind === 'ice' ? 1.35 : 1);
    const mat = clipMat(toon(kind === 'king' ? 0xc85a9a : kind === 'ice' ? 0x9ce6ff : kind === 'iron' ? 0x7d8498 : [0x9a8fc0, 0xb39ad8, 0x8a7ab8][size - 1]).clone(), this.clip);
    const m = new THREE.Group();
    for (let i = 0; i < COPIES.length; i++) {
      const c = new THREE.Mesh(rockGeo(size), mat);
      if (kind === 'iron') for (const [a, b, d] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const r = SIZES[size].r * 0.86; c.add(M(SPH(0.17 * SIZES[size].r, 8, 6), clipMat(toon(0xcfd4e4).clone(), this.clip), a * r, b * r, d * r)); }
      if (kind === 'king') {
        for (const x of [-0.7, 0.7]) c.add(M(SPH(0.5, 12, 10), clipMat(toon(0xffffff).clone(), this.clip), x, 2.05, 0.5), M(SPH(0.26, 10, 8), clipMat(toon(0x2b2340).clone(), this.clip), x * 0.92, 2.45, 0.75));
        for (const x of [-1, 1]) { const b = M(BOX(1.0, 0.22, 0.24), clipMat(toon(0x7a2a58).clone(), this.clip), x * 0.72, 2.5, 0.02); b.rotation.y = x * 0.4; c.add(b); }
      }
      if (kind === 'king') for (let j = 0; j < 7; j++) { const a = j / 7 * 6.283; c.add(M(CONE(0.3, 0.8, 5), clipMat(toon(0xffd23f).clone(), this.clip), Math.cos(a) * 2.3, 0.9, Math.sin(a) * 2.3)); }
      m.add(c);
    }
    markA11y(m, 'target', [...m.children]);
    m.userData.clip = this.clip;
    this.rockG.add(m);
    this.rocks.push({ size, kind, hp: kind === 'iron' ? size : kind === 'king' ? 14 + this.wave : 1, x, z, vx: Math.cos(ang) * sp, vz: Math.sin(ang) * sp, r: S.r, m, spin: (this.kit.rng() - 0.5) * 2 * (kind === 'king' ? 0 : 1), hurt: 0 });
  }

  update(dt, I) {
    const s = this.s;
    // turning, pushing, zapping
    if (Math.abs(I.x) > 0.25) { s.a -= I.x * 3.6 * dt; this.kit.did('turn'); }
    const push = I.a || I.y > 0.5;
    if (push) { s.vx += Math.sin(s.a) * 11 * dt; s.vz += Math.cos(s.a) * 11 * dt; this.kit.did('push'); }
    const sp = Math.hypot(s.vx, s.vz);
    if (sp > 9) { s.vx *= 9 / sp; s.vz *= 9 / sp; }
    const drag = Math.exp(-0.55 * dt);
    s.vx *= drag; s.vz *= drag;
    s.x = wrap(s.x + s.vx * dt, W);
    s.z = wrap(s.z + s.vz * dt, H);
    this.fireT -= dt;
    if (I.bPressed || (I.b && this.fireT <= -0.2)) this.fire();
    if (this.safe > 0) this.safe -= dt;
    // zaps
    const lv = this.kit.aim();
    for (const b of this.shots) {
      if (lv >= 2) { const v = { x: b.vx, y: b.vz }; homeToward({ x: b.x, y: b.z }, v, this.rocks.map((r) => ({ x: r.x, y: r.z })), lv, dt, { range: 6 }); b.vx = v.x; b.vz = v.y; }
      b.x = wrap(b.x + b.vx * dt, W);
      b.z = wrap(b.z + b.vz * dt, H);
      b.life -= dt;
      for (const r of this.rocks) {
        if (r.dead || Math.hypot(b.x - r.x, b.z - r.z) > r.r + 0.15) continue;
        b.life = 0;
        b.hit = true;
        this.zapped(r, b);
        break;
      }
      const S = this.saucer;
      if (S && b.life > 0 && Math.hypot(b.x - S.x, b.z - S.z) < 1.0) { b.life = 0; b.hit = true; this.hitChain(); this.popSaucer(); }
      if (b.life <= 0) { b.m.removeFromParent(); if (b.hit) b.volley.hit = true; if (--b.volley.n <= 0 && !b.volley.hit) this.miss(); }
    }
    this.shots = this.shots.filter((b) => b.life > 0);
    // rocks
    for (const r of this.rocks) {
      r.x = wrap(r.x + r.vx * dt, W);
      r.z = wrap(r.z + r.vz * dt, H);
      for (const c of r.m.children) { c.rotation.x += r.spin * dt; c.rotation.y += r.spin * 0.7 * dt; }
      const hitR = 0.5 * (this.kit.timing() > 1 ? 0.7 : 1);
      r.hurt = Math.max(0, r.hurt - dt);
      if (r.kind === 'king') this.steerKing(r, dt);
      if (this.safe <= 0 && !r.dead && Math.hypot(s.x - r.x, s.z - r.z) < r.r + hitR) this.bumped(r);
      if (this.state !== 'play') break;
    }
    if (!this.puzzle) { this.updateSaucer(dt); this.updateGifts(dt); }
    this.rocks = this.rocks.filter((r) => !r.dead);
    this.triple = Math.max(0, this.triple - dt);
    if (!this.puzzle && this.score >= this.extraAt) { this.extraAt += 5000; if (this.lives < 5) { this.lives++; this.kit.sfx('fanfare'); this.kit.toast?.(t('arc.rocks.g.life')); } }
    if (!this.rocks.length && !this.saucer && this.state === 'play') {
      this.waves++;
      this.kit.did('wave');
      if (this.puzzle) { this.state = 'won'; return; }
      this.kit.sfx('fanfare');
      this.score += 200;
      this.nextWave();
    }
    this.draw(dt, push);
  }

  fire() {
    if (this.shots.length >= (this.triple > 0 ? 15 : 6)) return;
    this.fireT = 0.25;
    const s = this.s;
    let dir = { x: Math.sin(s.a), y: Math.cos(s.a) };
    dir = aimAt({ x: s.x, y: s.z }, dir, this.rocks.map((r) => ({ x: r.x, y: r.z })), this.kit.aim(), { maxDist: 12 });
    const L = Math.hypot(dir.x, dir.y) || 1;
    const volley = { n: this.triple > 0 ? 3 : 1, hit: false };
    for (const k of this.triple > 0 ? [0, -0.2, 0.2] : [0]) {
      const dx = (dir.x * Math.cos(k) - dir.y * Math.sin(k)) / L, dy = (dir.y * Math.cos(k) + dir.x * Math.sin(k)) / L;
      const m = M(SPH(0.13, 8, 6), clipMat(basic(k || this.triple > 0 ? 0x4cf0ff : 0xfff07a).clone(), this.clip));
      this.shotG.add(m);
      this.shots.push({ x: s.x + dx * 0.7, z: s.z + dy * 0.7, vx: dx * 15 + s.vx * 0.3, vz: dy * 15 + s.vz * 0.3, life: 0.85, m, volley });
    }
    this.kit.tone(88, 0.06, { type: 'square', vol: 0.04, slide: 0.5 });
    this.kit.did('fire');
  }

  /** One more in a row: every four, the rocks are worth more. */
  hitChain() {
    this.chain++;
    if (this.chain % 4 === 0 && this.chain <= 12) this.kit.tone(80 + this.chain, 0.18, { type: 'square', vol: 0.07 });
  }
  get times() { return this.puzzle ? 1 : Math.min(4, 1 + Math.floor(this.chain / 4)); }

  zapped(r, b) {
    this.hitChain();
    r.hp--;
    if (r.hp <= 0) { this.breakRock(r); return; }
    r.hurt = 0.12;
    this.kit.puff(b.x, b.z, 0xffffff, { count: 5 });
    this.kit.tone(r.kind === 'king' ? 46 : 92, 0.08, { type: 'square', vol: 0.06 });
    // an iron rock is pushed along a little; the king loses a chip now and then
    if (r.kind === 'iron') { r.vx += b.vx * 0.05; r.vz += b.vz * 0.05; }
    else if (r.hp % 5 === 0) { this.addRock(1, r.x + 0.1, r.z, this.kit.rng() * 6.28); }
  }

  /** The king rock turns towards you, slowly: it can be led about. */
  steerKing(r, dt) {
    const dx = wrap(this.s.x - r.x, W), dz = wrap(this.s.z - r.z, H), d = Math.hypot(dx, dz) || 1, top = 2.1 + (1 - r.hp / (14 + this.wave)) * 1.6;
    r.vx += (dx / d * top - r.vx) * dt * 0.8;
    r.vz += (dz / d * top - r.vz) * dt * 0.8;
    for (const c of r.m.children) { c.rotation.x = Math.sin(this.kit.time * 3) * 0.1; c.rotation.z = Math.sin(this.kit.time * 2.1) * 0.12; c.rotation.y = 0; }
  }

  // ---------- the saucer, and what is left to fly over ----------

  updateSaucer(dt) {
    const S = this.saucer;
    if (!S) {
      this.saucerT -= dt;
      if (this.wave < 2 || this.saucerT > 0 || this.wave % 5 === 0 || !this.rocks.length) return;
      const side = this.kit.rng() < 0.5 ? -1 : 1;
      this.saucer = { x: side * (W / 2 + 0.6), z: (this.kit.rng() - 0.5) * (H - 5), dir: -side, t: 0, shootT: 1.6 };
      this.kit.toast && !this.toldSaucer && this.kit.toast(t('arc.rocks.g.saucer'));
      this.toldSaucer = true;
      return;
    }
    S.t += dt;
    S.x += S.dir * (2.6 + Math.min(1.6, this.wave * 0.15)) * dt;
    S.z += Math.cos(S.t * 1.7) * 1.8 * dt;
    if (!S.said || S.t - S.said > 0.55) { S.said = S.t; this.kit.tone(70 + (Math.floor(S.t / 0.55) % 2) * 5, 0.12, { type: 'sine', vol: 0.05 }); }
    S.shootT -= dt;
    if (S.shootT <= 0 && Math.abs(S.x) < W / 2) {
      S.shootT = Math.max(1.0, 2.1 - this.wave * 0.1);
      const a = Math.atan2(this.s.x - S.x, this.s.z - S.z) + (this.kit.rng() - 0.5) * Math.max(0.15, 0.6 - this.wave * 0.05);
      const m = M(SPH(0.24, 10, 8), clipMat(basic(0xff5d9a).clone(), this.clip));
      markA11y(m, 'enemy');
      this.giftG.add(m);
      this.gifts.push({ kind: 'blob', x: S.x, z: S.z, vx: Math.sin(a) * 5.2, vz: Math.cos(a) * 5.2, t: 3.2, m });
      this.kit.tone(58, 0.14, { type: 'sawtooth', vol: 0.05, slide: 0.6 });
    }
    if (this.safe <= 0 && Math.hypot(S.x - this.s.x, S.z - this.s.z) < 1.2) { this.popSaucer(false); this.bumped(); return; }
    if (Math.abs(S.x) > W / 2 + 1) { this.saucer = null; this.saucerT = 12 + this.kit.rng() * 6; }
  }

  popSaucer(score = true) {
    const S = this.saucer;
    this.saucer = null;
    this.saucerT = 13 + this.kit.rng() * 6;
    this.kit.puff(S.x, S.z, 0xe0459a, { count: 26, speed: 6 });
    this.kit.sfx('splat');
    if (score) { this.score += 200 * this.times; this.leave(S.x, S.z); }
  }

  /** Something to fly over: three zaps at once, or a shield. */
  leave(x, z) {
    const kind = this.shield || this.kit.rng() < 0.6 ? 'triple' : 'shield';
    const m = new THREE.Group(), C = (c) => clipMat(toon(c, { emissive: 0x202020 }).clone(), this.clip);
    m.add(M(CYL(0.55, 0.55, 0.16, 6), C(kind === 'triple' ? 0x4cc9f0 : 0x3ddc97)));
    if (kind === 'triple') for (const [a, b] of [[-0.2, 0.12], [0.2, 0.12], [0, -0.2]]) m.add(M(SPH(0.12, 8, 6), C(0xffffff), a, 0.14, b));
    else { const o = M(TOR(0.28, 0.07), C(0xffffff), 0, 0.12, 0); o.rotation.x = Math.PI / 2; m.add(o); }
    markA11y(m, 'item');
    this.giftG.add(m);
    this.gifts.push({ kind, x: wrap(x, W), z: wrap(z, H), vx: 0, vz: 0, t: 10, m });
  }

  updateGifts(dt) {
    const s = this.s;
    for (const g of this.gifts) {
      g.x = wrap(g.x + g.vx * dt, W); g.z = wrap(g.z + g.vz * dt, H);
      g.t -= dt;
      g.m.position.set(g.x, 0.3, g.z);
      if (g.kind !== 'blob') { g.m.rotation.y += dt * 1.6; g.m.visible = g.t > 2.5 || Math.sin(g.t * 9) > -0.4; }
      const near = Math.hypot(g.x - s.x, g.z - s.z);
      if (g.kind === 'blob') { if (near < 0.62 && this.safe <= 0) { g.t = 0; this.bumped(); if (this.state !== 'play') return; } }
      else if (near < 1.2) {
        g.t = 0;
        this.kit.sfx('coin');
        this.kit.puff(g.x, g.z, 0xffffff, { count: 14 });
        if (g.kind === 'triple') this.triple = TRIPLE; else this.shield = true;
        this.kit.toast?.(t(`arc.rocks.g.${g.kind}`));
      }
      if (g.t <= 0) g.m.removeFromParent();
    }
    this.gifts = this.gifts.filter((g) => g.t > 0);
  }

  miss() {
    if (this.times > 1) this.kit.sfx('land');
    this.chain = 0;
    this.misses++;
    if (this.misses >= 8) { this.misses = 0; this.kit.fail('aim'); }
  }

  breakRock(r) {
    r.dead = true;
    r.m.removeFromParent();
    this.misses = 0;
    this.score += SIZES[r.size].pts * this.times * (r.kind === 'iron' ? 2 : 1);
    this.kit.puff(r.x, r.z, 0xd8ccf0, { count: 8 + r.size * 4, speed: 3 + r.size, size: 0.25 });
    this.kit.tone(60 - r.size * 5, 0.15, { type: 'triangle', vol: 0.14, slide: 0.6 });
    if (r.kind === 'king') {
      this.kings++;
      this.kit.shake(0.8);
      this.kit.sfx('fanfare');
      this.kit.puff(r.x, r.z, 0xffd23f, { count: 44, speed: 9 });
      this.leave(r.x, r.z);
      for (let i = 0; i < 4; i++) this.addRock(2, r.x, r.z, i * Math.PI / 2 + 0.4);
    } else if (r.size > 1) {
      const base = Math.atan2(r.vz, r.vx);
      // ice breaks in three, and stays ice; what is inside iron is plain rock
      for (const k of r.kind === 'ice' && r.size === 3 ? [-0.9, 0, 0.9] : [-0.7, 0.7]) this.addRock(r.size - 1, r.x, r.z, base + k + (this.kit.rng() - 0.5) * 0.4, r.kind === 'ice' ? 'ice' : null);
      if (!this.puzzle && r.size === 2 && this.wave > 1 && !this.gifts.some((g) => g.kind !== 'blob') && this.kit.rng() < 0.12) this.leave(r.x, r.z);
    }
  }

  bumped(rock = null) {
    if (this.shield) { // the shield takes it: you fly on, and what hit you breaks
      this.shield = false;
      this.safe = 1.2;
      this.kit.sfx('pop');
      this.kit.puff(this.s.x, this.s.z, 0x3ddc97, { count: 22, speed: 5 });
      if (rock && rock.kind !== 'king') this.breakRock(rock);
      return;
    }
    this.chain = 0;
    this.triple = 0;
    this.kit.sfx('bump');
    this.kit.shake(0.7);
    this.kit.puff(this.s.x, this.s.z, 0xffffff, { count: 20, speed: 5 });
    this.kit.fail('timing');
    this.safe = 2.2 * this.kit.timing();
    this.s.vx = 0; this.s.vz = 0;
    this.s.x = 0; this.s.z = 0;
    if (this.puzzle) return;
    this.lives--;
    if (this.lives <= 0) this.state = 'over';
  }

  draw(dt, push = false) {
    const s = this.s;
    const root = this.kit.root;
    root.updateWorldMatrix(true, false);
    const cam = this.kit.camera;
    const C = cam ? cam.getWorldPosition(_c) : null, mid = _m.set(0, 0, 0).applyMatrix4(root.matrixWorld);
    this.edges.forEach(([x0, z0, x1, z1], i) => {
      const a = _a.set(x0, 0, z0).applyMatrix4(root.matrixWorld), b = _b.set(x1, 0, z1).applyMatrix4(root.matrixWorld);
      const p = this.clip[i];
      if (C) p.setFromCoplanarPoints(a, b, C); else p.setFromCoplanarPoints(a, b, _u.copy(a).add(_up));
      if (p.distanceToPoint(mid) < 0) p.negate(); // keep the board's side
    });
    placeCopies(this.ship, s.x, s.z, 1.3 * (this.safe > 0 ? 1.0 : 0.8));
    const fl = 0.8 + Math.random() * 0.3;
    for (const b of this.ship.children) b.rotation.y = s.a;
    for (const f of this.flames) { f.visible = push; f.scale.setScalar(fl); }
    for (const b of this.bubbles) b.visible = this.safe > 0;
    for (const r of this.rocks) placeCopies(r.m, r.x, r.z, r.r);
    for (const r of this.rocks) { const m = r.m.children[0].material; if (r.kind === 'king' || r.kind === 'iron') m.emissive?.setHex(r.hurt > 0 ? 0x666666 : 0); }
    this.saucerM.visible = !!this.saucer;
    if (this.saucer) { this.saucerM.position.set(this.saucer.x, 0.4, this.saucer.z); this.saucerM.rotation.z = Math.sin(this.saucer.t * 3) * 0.12; }
    this.shieldM.visible = this.shield;
    this.shieldM.position.set(s.x, 0.3, s.z);
    for (const b of this.shots) b.m.position.set(b.x, 0.3, b.z);
    this.livesM.forEach((l, i) => { l.visible = !this.puzzle && i < this.lives; });
  }

  idle(dt) { this.draw(dt); }

  hud() { return this.puzzle ? [[t('arc.rocks.left'), this.rocks.length]] : [[t('arc.score'), this.score], [t('arc.rocks.wave'), this.wave], ...(this.times > 1 ? [[`×${this.times}`, '']] : []), ...(this.triple > 0 ? [['⁂', Math.ceil(this.triple)]] : [])]; }
  goalText() { return t('arc.rocks.goal'); }
  keys() { return 'arc.rocks.keys'; }
  poorGame() { return this.waves < 1; }

  steps() {
    return [
      { key: 'arc.rocks.t1', on: 'turn' },
      { key: 'arc.rocks.t2', on: 'push' },
      { key: 'arc.rocks.t3', on: 'fire' },
      { key: 'arc.rocks.t4', time: 5 },
      ...(this.puzzle ? [] : [{ key: 'arc.rocks.t5', time: 5 }]),
    ];
  }

  stats() {
    const w = this.waves;
    return { mastery: [...[1, 2, 3].filter((n) => w >= n).map((n) => `wave${n}`), ...(this.kings ? ['king'] : [])], trials: w >= 2 ? ['rocks.wave'] : [] };
  }
}
