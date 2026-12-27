import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, PLAYER_COLORS, toon, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { makeGrumble } from '../../core/critters.js';
import { makeStar } from '../../core/world.js';
import { markA11y } from '../../core/outline.js';

// The Paint Cup (Paint Party in free play; the story stage keeps its one minute on the first floor). Three rounds on
// three floors: the bumper garden, the conveyor hall with paint fountains, and the ice rink where a broom sweeps the
// paint away. The big trick: paint a closed loop, and everything inside it becomes yours. Rival painters fill up the
// empty places and get better each round. The share of the floor counts; all three rounds are added up.

addStrings({
  en: {
    'pc.intro': 'Walk to paint · close a loop and it fills with your colour! · [A]: dash · [B]: paint bomb',
    'pc.round': 'Round {n} of 3', 'pc.hud': 'Round {n}/3', 'pc.floor.0': 'The Bumper Garden', 'pc.floor.1': 'The Conveyor Hall', 'pc.floor.2': 'The Ice Rink',
    'pc.tip.0': 'Paint a ring around a big area!', 'pc.tip.1': 'Step on a fountain to spray the floor!', 'pc.tip.2': 'Watch out: the broom sweeps your paint away!',
    'pc.fill': '{name} fills {n}%!', 'pc.lead': '{name} leads after round {n}', 'pc.rival.0': 'Blot', 'pc.rival.1': 'Smudge', 'pc.rival.2': 'Splash',
    'pc.roller': '{name}: the Turbo Roller!', 'pc.cloud': '{name}: the Paint Cloud!',
    'pc.sub': 'All three rounds added up', 'pc.val': '{n} points', 'pc.rounds': 'Rounds: {a}', 'pc.loops': 'Loops: {n}', 'pc.lost': '{name} wins the Paint Cup',
  },
  no: {
    'pc.intro': 'Gå for å male · mal en ring, så fylles den med fargen din! · [A]: spurt · [B]: malingsbombe',
    'pc.round': 'Runde {n} av 3', 'pc.hud': 'Runde {n}/3', 'pc.floor.0': 'Sprettehagen', 'pc.floor.1': 'Rullebåndhallen', 'pc.floor.2': 'Isbanen',
    'pc.tip.0': 'Mal en ring rundt et stort område!', 'pc.tip.1': 'Tråkk på en fontene for å sprute maling!', 'pc.tip.2': 'Pass på: kosten feier bort malingen din!',
    'pc.fill': '{name} fyller {n} %!', 'pc.lead': '{name} leder etter runde {n}', 'pc.rival.0': 'Klatt', 'pc.rival.1': 'Smøre', 'pc.rival.2': 'Plask',
    'pc.roller': '{name}: turborullen!', 'pc.cloud': '{name}: malingsskyen!',
    'pc.sub': 'Alle tre rundene lagt sammen', 'pc.val': '{n} poeng', 'pc.rounds': 'Runder: {a}', 'pc.loops': 'Ringer: {n}', 'pc.lost': '{name} vinner malecupen',
  },
});

export const CUP_TIME = 45;
export const RIVAL_SKILL = [0.3, 0.55, 0.8];
const BROOM = 8.2, BELT_SPEED = 3.4;

/** The three floors: bumpers, belts ({ x, w, dir }: they carry you along z), fountains, a broom. */
export const FLOORS = [
  { tiles: [[255, 246, 228], [248, 234, 210]] }, // (the bumpers of the story stage)
  {
    tiles: [[232, 240, 252], [218, 229, 246]], bumpers: [{ x: 0, z: 0, r: 1.1 }, { x: -11.5, z: 0, r: 0.8 }, { x: 11.5, z: 0, r: 0.8 }],
    belts: [{ x: -6.5, w: 3.4, dir: 1 }, { x: 6.5, w: 3.4, dir: -1 }], fountains: [{ x: 0, z: -5.4 }, { x: 0, z: 5.4 }],
  },
  { tiles: [[226, 246, 255], [208, 237, 252]], bumpers: [{ x: 0, z: 0, r: 0.9 }, { x: -11, z: -6, r: 0.7 }, { x: 11, z: 6, r: 0.7 }], ice: true, broom: true },
];

const mesh = (geo, color, x, y, z, o) => { const m = new THREE.Mesh(geo, toon(color, o)); m.position.set(x, y, z); return m; };

export const PaintCup = {
  // ---------- rounds ----------

  setupCup() {
    this.cup = true;
    this.round = 0;
    this.timeLeft = CUP_TIME;
    this.pause = 0;
    this.fillT = 0;
    this.sprays = [];
    this.clouds = [];
    this.belts = [];
    this.fountains = [];
  },

  /** Rival painters for the empty places: four painters in all, two rivals when you are alone. */
  makeRivals() {
    const used = new Set(this.players.map((p) => p.colorIndex ?? PLAYER_COLORS.findIndex((c) => c.hex === p.color)));
    const free = PLAYER_COLORS.map((c, i) => ({ ...c, i })).filter((c) => !used.has(c.i));
    const n = Math.min(free.length, Math.max(0, this.players.length === 1 ? 2 : 4 - this.players.length));
    const out = [];
    for (let i = 0; i < n; i++) {
      const c = free[i], group = makeGrumble(c.hex), brush = new THREE.Group();
      brush.add(mesh(sharedGeo('pgHandle', () => new THREE.CylinderGeometry(0.045, 0.045, 0.7, 8)), 0xa0704a, 0, 0.35, 0), mesh(sharedGeo('pgBristle', () => new THREE.BoxGeometry(0.32, 0.18, 0.14)), c.hex, 0, 0.04, 0));
      brush.position.set(0.34, 0.08, 0.42);
      brush.rotation.x = 0.7;
      const hat = mesh(sharedGeo('pcBeret', () => new THREE.SphereGeometry(0.34, 16, 10).scale(1, 0.4, 1)), COLORS.ink, 0.06, 0.9, 0); // a painter's beret
      hat.rotation.z = -0.25;
      group.add(brush, hat);
      let yaw = 0;
      const ch = {
        group, face(x, z) { yaw = Math.atan2(x, z); }, squash() {},
        update(dt, { moving }) { const d = yaw - group.rotation.y; group.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 10); group.position.y = Math.abs(Math.sin(performance.now() / 90)) * 0.08 * moving; },
      };
      const e = this.addPainter({ bot: true, color: c.hex, css: c.css, colorIndex: c.i, name: t(`pc.rival.${i}`) }, ch);
      e.skill = RIVAL_SKILL[0];
      out.push(e);
    }
    return out;
  },

  roundBanner() {
    this.game.ui.banner(t('pc.round', { n: this.round + 1 }), t(`pc.floor.${this.round}`), 1500);
    this.later(1.8, () => this.state === 'play' && this.game.ui.toast(t(`pc.tip.${this.round}`), 3000));
  },

  /** Time is up. True while the cup goes on. */
  roundOver() {
    if (!this.cup) return false;
    for (const e of this.ents) { e.total += e.count / this.paintable; e.shares.push(Math.round((e.count / this.paintable) * 100)); }
    if (this.round === 2) return false;
    const lead = [...this.ents].sort((a, b) => b.total - a.total)[0];
    this.pause = 99;
    this.game.audio.play('fanfare');
    this.game.ui.banner(t('pc.lead', { name: lead.p.name, n: this.round + 1 }), this.ents.map((e) => `${e.p.name} ${e.shares.at(-1)}%`).join(' · '), 2300);
    this.confetti.burst(new THREE.Vector3(lead.x, 1.5, lead.z), 0, { count: 30, speed: 7, colors: [lead.p.color, COLORS.gold] });
    this.later(2.8, () => { if (this.state === 'play') this.nextRound(); });
    return true;
  },

  nextRound() {
    this.round++;
    this.timeLeft = CUP_TIME;
    this.hurry = false;
    this.lastBeep = 99;
    this.joinIndex = 0;
    this.pickupTimer = 6;
    this.pickup?.g.removeFromParent();
    this.pickup = null;
    for (const list of [this.blobs, this.sprays, this.clouds]) { for (const o of list) o.mesh?.removeFromParent(); list.length = 0; }
    this.buildFloor(this.round);
    for (const g of this.grumbles) { g.dizzy = Math.min(g.dizzy, 0.01); g.tx = undefined; }
    this.ents.forEach((e, i) => {
      const a = (i / this.ents.length) * Math.PI * 2 + Math.PI / 2;
      Object.assign(e, { x: Math.cos(a) * 9, z: Math.sin(a) * 6, vx: 0, vz: 0, dashT: 0, mega: 0, roller: 0, stun: 0, count: 0, plan: null });
      if (e.p.bot) e.skill = RIVAL_SKILL[this.round];
    });
    for (const e of this.ents) this.paintCircle(e.x, e.z, 1.6, e);
    this.pause = 1.6;
    this.game.audio.play('go');
    this.roundBanner();
  },

  // ---------- floors ----------

  buildExtras(F, HW, HD) {
    this.extras?.removeFromParent();
    const g = this.extras = new THREE.Group();
    this.belts = F.belts || [];
    this.fountains = [];
    this.broom = null;
    for (const b of this.belts) {
      for (const s of [-1, 1]) g.add(mesh(new RoundedBoxGeometry(0.16, 0.16, HD * 2, 2, 0.06), 0x9aa5bd, b.x + (s * b.w) / 2, 0.04, 0));
      b.arrows = [];
      for (let i = 0; i < 6; i++) {
        const a = mesh(sharedGeo('pcArrow', () => { const s = new THREE.Shape([[-0.8, 0], [0, 0.6], [0.8, 0], [0.8, -0.35], [0, 0.25], [-0.8, -0.35]].map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2); }), 0x5f6f96, b.x, 0.02, 0, { transparent: true, opacity: 0.35 });
        a.rotation.y = b.dir > 0 ? Math.PI : 0;
        g.add(a);
        b.arrows.push(a);
      }
    }
    for (const f of F.fountains || []) {
      const m = new THREE.Group();
      const ring = mesh(sharedGeo('pcFount', () => new THREE.CylinderGeometry(0.95, 1.05, 0.16, 28)), 0x9aa5bd, 0, 0.06, 0), plate = mesh(sharedGeo('pcPlate', () => new THREE.CylinderGeometry(0.7, 0.7, 0.14, 24)), COLORS.gold, 0, 0.14, 0);
      m.add(ring, plate);
      m.position.set(f.x, 0, f.z);
      markA11y(m, 'item');
      g.add(m);
      this.fountains.push({ ...f, plate, cd: 0 });
    }
    if (F.broom) {
      const arm = new THREE.Group();
      for (const s of [-1, 1]) {
        const pole = mesh(sharedGeo('pcPole', () => new THREE.CylinderGeometry(0.09, 0.09, 1, 10).rotateZ(Math.PI / 2)), 0xc98b5a, (s * BROOM) / 2, 0.75, 0);
        pole.scale.x = BROOM;
        const bristle = mesh(new RoundedBoxGeometry(BROOM - 1.2, 0.6, 0.42, 2, 0.12), 0xffd166, s * (BROOM / 2 + 0.5), 0.34, 0);
        const cap = mesh(new RoundedBoxGeometry(BROOM - 1.1, 0.18, 0.5, 2, 0.08), 0xff5d73, s * (BROOM / 2 + 0.5), 0.66, 0);
        for (const m of [pole, bristle, cap]) m.castShadow = true;
        arm.add(pole, bristle, cap);
      }
      markA11y(arm, 'enemy');
      g.add(arm);
      this.broom = { arm, a: 0.6, speed: 0.42 };
    }
    this.scene.add(g);
  },

  updateFloor(dt, HW, HD) {
    const live = this.state === 'play' && this.pause <= 0, all = [...this.ents, ...this.grumbles];
    for (const b of this.belts) {
      b.arrows.forEach((a, i) => { a.position.z = b.dir * (((i * 3 + this.time * BELT_SPEED) % (HD * 2)) - HD); });
      if (live) for (const o of all) if (Math.abs(o.x - b.x) < b.w / 2) o.z = THREE.MathUtils.clamp(o.z + b.dir * BELT_SPEED * dt, -HD + 0.45, HD - 0.45);
    }
    for (const f of this.fountains) {
      f.cd -= dt;
      f.plate.position.y = f.cd > 0 ? 0.08 : 0.16 + Math.sin(this.time * 5) * 0.03;
      f.plate.scale.setScalar(f.cd > 0 ? Math.max(0.3, 1 - f.cd / 9) : 1);
      const e = live && f.cd <= 0 && this.ents.find((o) => Math.hypot(o.x - f.x, o.z - f.z) < 0.85);
      if (!e) continue;
      f.cd = 9;
      this.game.audio.play('splat');
      this.game.audio.play('whoosh');
      for (let k = 0; k < 8; k++) this.sprays.push({ e, x: f.x, z: f.z, a: (k / 8) * Math.PI * 2, d: 0.4 });
    }
    this.sprays = this.sprays.filter((s) => {
      s.d += 13 * dt;
      const x = s.x + Math.cos(s.a) * s.d, z = s.z + Math.sin(s.a) * s.d;
      this.paintCircle(x, z, 0.55, s.e);
      this.puffs.burst(new THREE.Vector3(x, 0.4, z), s.e.p.color, { count: 1, size: 0.35, life: 0.4 });
      return s.d < 6.5 && live;
    });
    if (this.broom) {
      const B = this.broom, late = 1 - this.timeLeft / CUP_TIME;
      if (live) B.a += B.speed * (1 + late * 0.5) * dt;
      B.arm.rotation.y = -B.a;
      if (live) {
        const c = Math.cos(B.a), s = Math.sin(B.a);
        for (let r = 1.2; r < BROOM + 0.9; r += 0.45) for (const q of [-1, 1]) this.wipeCircle(c * r * q, s * r * q, 0.34);
        for (const o of all) { // it pushes you along
          const r = o.x * c + o.z * s, side = -o.x * s + o.z * c;
          if (Math.abs(r) > BROOM + 1.2 || Math.abs(r) < 0.9 || Math.abs(side) > 0.72) continue;
          const dir = Math.sign(r) || 1, move = 0.72 * dir - side; // to the front of the broom
          o.x -= s * move * Math.min(1, dt * 12);
          o.z += c * move * Math.min(1, dt * 12);
        }
      }
    }
    // the paint cloud: it follows its owner and rains colour
    this.clouds = this.clouds.filter((q) => {
      q.t -= dt;
      q.x += (q.e.x - q.x) * Math.min(1, dt * 3);
      q.z += (q.e.z - q.z) * Math.min(1, dt * 3);
      q.mesh.position.set(q.x, 3 + Math.sin(this.time * 3) * 0.12, q.z);
      if (live && (q.drip -= dt) <= 0) {
        q.drip = 0.09;
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * 3;
        const x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d;
        this.paintCircle(x, z, 0.5, q.e);
        this.puffs.burst(new THREE.Vector3(x, 0.3, z), q.e.p.color, { count: 2, size: 0.22, life: 0.35 });
      }
      if (q.t > 0) return true;
      q.mesh.removeFromParent();
      return false;
    });
  },

  giveCloud(e) {
    const g = new THREE.Group();
    for (const [x, y, s] of [[0, 0, 0.8], [0.7, -0.1, 0.55], [-0.7, -0.1, 0.6], [0.2, 0.35, 0.5]]) { const b = mesh(sharedGeo('blob', () => new THREE.SphereGeometry(0.35, 14, 10)), e.p.color, x, y, 0, { transparent: true, opacity: 0.75 }); b.scale.setScalar(s / 0.35); g.add(b); }
    this.scene.add(g);
    this.clouds.push({ e, mesh: g, x: e.x, z: e.z, t: 6, drip: 0 });
  },

  // ---------- closing a loop ----------

  /**
   * Everything your paint shuts off from the edge of the floor becomes yours: flood the floor from its edges over
   * all cells that are not yours; what the flood does not reach is inside a loop. Returns the number of new cells.
   */
  fillLoops(e, GW, GH) {
    const N = GW * GH, own = this.owner, me = e.index;
    const seen = (this.seen ??= new Uint8Array(N)), stack = (this.stack ??= new Int32Array(N));
    seen.fill(0);
    let top = 0;
    const push = (k) => { if (!seen[k] && own[k] !== me) { seen[k] = 1; stack[top++] = k; } };
    for (let i = 0; i < GW; i++) { push(i); push((GH - 1) * GW + i); }
    for (let j = 0; j < GH; j++) { push(j * GW); push(j * GW + GW - 1); }
    while (top) {
      const k = stack[--top], i = k % GW;
      if (i > 0) push(k - 1);
      if (i < GW - 1) push(k + 1);
      if (k >= GW) push(k - GW);
      if (k < N - GW) push(k + GW);
    }
    let n = 0, sx = 0, sz = 0;
    for (let k = 0; k < N; k++) {
      if (seen[k] || own[k] === me || !this.mask[k]) continue;
      const prev = own[k];
      if (prev >= 0) this.ents[prev].count--;
      else if (prev === -2) this.mudCount--;
      own[k] = me;
      e.count++;
      this.setCell(k, e.rgb, this.shade[k]);
      const c = this.cellCenter(k % GW, Math.floor(k / GW));
      n++; sx += c.x; sz += c.z;
    }
    if (!n) return 0;
    this.tex.needsUpdate = true;
    const share = n / this.paintable;
    if (share > 0.008) {
      e.loops++;
      const at = new THREE.Vector3(sx / n, 0.6, sz / n);
      this.confetti.burst(at, e.p.color, { count: Math.min(60, 12 + Math.round(share * 500)), speed: 7 });
      this.game.audio.play(share > 0.03 ? 'star' : 'pop');
      if (share > 0.02) this.game.ui.toast(t('pc.fill', { name: e.p.name, n: Math.round(share * 100) }), 1300);
      e.ch.squash(1.3);
    }
    return n;
  },

  updateLoops(dt, GW, GH) {
    this.fillT -= dt;
    if (this.fillT > 0) return;
    this.fillT = 0.2 / this.ents.length;
    this.fillI = ((this.fillI ?? -1) + 1) % this.ents.length;
    this.fillLoops(this.ents[this.fillI], GW, GH);
  },

  // ---------- rival painters ----------

  /** A plan: walk a rectangle around a good area, then on to the next (better rivals: bigger loops, fewer breaks). */
  rivalInput(e, dt, HW, HD) {
    const out = { x: 0, y: 0, aPressed: false, bPressed: false };
    if (!e.plan || !e.plan.length || (e.planT -= dt) <= 0) {
      let best = null, bs = -Infinity;
      for (let k = 0; k < 16; k++) {
        const w = 2.6 + Math.random() * (2.4 + 5 * e.skill), h = 2.4 + Math.random() * (2 + 4 * e.skill);
        const x = (Math.random() - 0.5) * 2 * (HW - w / 2 - 1), z = (Math.random() - 0.5) * 2 * (HD - h / 2 - 1);
        let gain = 0;
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (this.ownerAt(x + (a * w) / 2.4, z + (b * h) / 2.4) !== e.index) gain++;
        const way = Math.max(0, Math.hypot(x - e.x, z - e.z) - Math.min(w, h) / 2) + 2 * (w + h);
        const s = ((gain / 9) * w * h) / way + Math.random() * 0.8 * (1 - e.skill); // new paint for every step walked
        if (s > bs) { bs = s; best = { x, z, w, h }; }
      }
      const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: best.x + (a * best.w) / 2, z: best.z + (b * best.h) / 2 }));
      const i0 = c.map((q) => Math.hypot(q.x - e.x, q.z - e.z)).reduce((m, d, i, L) => (d < L[m] ? i : m), 0), turn = Math.random() < 0.5 ? 1 : 3;
      e.plan = [0, 1, 2, 3, 4].map((i) => c[(i0 + i * turn) % 4]);
      e.planT = 7;
      e.rest = (1 - e.skill) * 0.7 * Math.random();
    }
    if (e.rest > 0) { e.rest -= dt; return out; }
    const q = e.plan[0], dx = q.x - e.x, dz = q.z - e.z, d = Math.hypot(dx, dz);
    if (d < 0.7) { e.plan.shift(); return out; }
    let x = dx / d, z = dz / d;
    for (const b of this.bumpers) { const bx = b.x - e.x, bz = b.z - e.z, bd = Math.hypot(bx, bz); if (bd < b.r + 1.1 && bx * x + bz * z > 0) { const s = Math.sign(bx * z - bz * x) || 1; x += (bz / bd) * s * -0.9; z += (-bx / bd) * s * -0.9; } } // around it
    const l = Math.hypot(x, z) || 1, sp = 0.74 + 0.26 * e.skill;
    out.x = (x / l) * sp;
    out.y = (-z / l) * sp;
    if (d > 2.8 && Math.random() < dt * 2.2 * e.skill) out.aPressed = true;
    if (e.bombCd <= 0 && Math.random() < dt * (0.1 + 1.6 * e.skill) && this.ownerAt(e.x + e.dirX * 4.5, e.z + e.dirZ * 4.5) !== e.index) out.bPressed = true;
    return out;
  },

  // ---------- pickups and results ----------

  cupPickup() {
    const kind = ['mega', 'roller', 'cloud'][Math.floor(Math.random() * 3)];
    const g = new THREE.Group();
    if (kind === 'roller') {
      const r = mesh(sharedGeo('pcRoll', () => new THREE.CylinderGeometry(0.28, 0.28, 0.95, 18).rotateZ(Math.PI / 2)), 0xff8c42, 0, 0, 0);
      g.add(r, mesh(sharedGeo('pcGrip', () => new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8)), COLORS.ink, 0, 0.6, 0));
    } else if (kind === 'cloud') {
      for (const [x, y, s] of [[0, 0, 0.42], [0.36, -0.06, 0.3], [-0.36, -0.06, 0.32]]) { const b = mesh(sharedGeo('blob', () => new THREE.SphereGeometry(0.35, 14, 10)), COLORS.white, x, y, 0); b.scale.setScalar(s / 0.35); g.add(b); }
      const s = makeStar(COLORS.gold); s.scale.setScalar(0.4); s.position.y = 0.55; g.add(s);
    } else return null; // (the paint can of the story stage)
    markA11y(g, 'item');
    g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    return { kind, g };
  },

  takePickup(kind, e) {
    if (kind === 'roller') { e.roller = 5; e.dashCd = 0; } else this.giveCloud(e);
    this.game.ui.toast(t(`pc.${kind}`, { name: e.p.name }));
  },

  cupResults() {
    const ranked = [...this.ents].sort((a, b) => b.total - a.total), top = ranked[0], pts = (e) => Math.round(e.total * 100);
    this.confettiOrigin = new THREE.Vector3(top.x, 2, top.z);
    this.finish({
      title: top.p.bot ? t('pc.lost', { name: top.p.name }) : ranked[1] && pts(ranked[1]) === pts(top) ? t('tie') : t('win', { name: top.p.name }),
      subtitle: t('pc.sub'),
      rows: ranked.map((e, i) => ({ css: e.p.css, name: e.p.name, value: t('pc.val', { n: pts(e) }), detail: [t('pc.rounds', { a: e.shares.map((s) => `${s}%`).join(' + ') }), e.loops ? t('pc.loops', { n: e.loops }) : ''].filter(Boolean).join(' · '), crown: i === 0 })),
      stars: top.p.bot ? (ranked[1].p.bot ? 1 : 2) : 5, won: !top.p.bot,
    });
  },
};
