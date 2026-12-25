import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, PLAYER_COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { makeGrumble } from '../../core/critters.js';
import { addStrings, t } from '../../core/i18n.js';
import { struggle } from '../../core/assist.js';

// Sky Hop, the second layer (mixed into PlatformerScene): blocks to break, wind to ride, three new grumbles, night and
// rain, and three medals per level (all the big stars, nine of ten gems, no falls). The moves are in moves.js, the storm
// that chases you in level 6 in storm.js.

addStrings({
  en: {
    'level.4': 'Starlight Cliffs', 'level.5': 'Thunder Run',
    'sky.sign.bonk': 'Bump a brick block with your head from below. Some gems hide inside!',
    'sky.sign.pound': 'Jump, then press down in the air: a ground pound! It breaks brick blocks.',
    'sky.sign.wind': 'Jump into the wind and let it carry you up!',
    'sky.sign.wall': 'Jump at a wall, push against it, and press [A]: a wall jump! Then the other wall, and so on.',
    'sky.medals': 'Big stars {a}/{b} · Gems {c}/{d} · Falls {f}', 'sky.medalKey': '★ all big stars · ◆ almost all gems · ✓ no falls',
    'sky.storm': 'The storm is coming. Run!', 'sky.nest': 'Stormhead!', 'sky.nestGoal': 'When he slams down and gets dizzy: jump on his head!',
    'sky.stormWon': 'The storm is only a little cloud now!',
  },
  no: {
    'level.4': 'Stjerneklippene', 'level.5': 'Tordenløpet',
    'sky.sign.bonk': 'Dunk hodet i en mursteinsblokk nedenfra. Noen av dem gjemmer steiner!',
    'sky.sign.pound': 'Hopp, og trykk ned mens du er i lufta: et bakkedunk! Det knuser mursteinsblokker.',
    'sky.sign.wind': 'Hopp inn i vinden og la den bære deg opp!',
    'sky.sign.wall': 'Hopp mot en vegg, press deg mot den og trykk [A]: et vegghopp! Så den andre veggen, og så videre.',
    'sky.medals': 'Store stjerner {a}/{b} · Steiner {c}/{d} · Fall {f}', 'sky.medalKey': '★ alle store stjerner · ◆ nesten alle steiner · ✓ ingen fall',
    'sky.storm': 'Uværet kommer. Løp!', 'sky.nest': 'Tordenhodet!', 'sky.nestGoal': 'Når han dundrer ned og blir svimmel: hopp på hodet hans!',
    'sky.stormWon': 'Uværet er bare en liten sky nå!',
  },
});

const GEMS = PLAYER_COLORS.map((c) => c.hex);
const FLY_BACK = 4; // a winged grumble comes back (it can be the only way across)
const mesh = (key, make, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(sharedGeo(key, make), mat); m.position.set(x, y, z); return m; };

export const SkyMore = {
  // ---------- blocks ----------

  addBrick(c, y) {
    const solid = { x: c, y, w: 1, h: 1, brick: true };
    const g = new THREE.Group();
    const b = mesh('sky-brick', () => new RoundedBoxGeometry(0.97, 0.97, 1.8, 2, 0.1), toon(0xe08a5a));
    b.castShadow = b.receiveShadow = true;
    g.add(b);
    const line = toon(0xffd9b0);
    for (const [x, yy, w, h] of [[0, 0, 0.94, 0.06], [-0.18, 0.24, 0.06, 0.42], [0.2, -0.24, 0.06, 0.42]]) { const q = mesh(`sky-line${w}${h}`, () => new THREE.BoxGeometry(w, h, 0.03), line, x, yy, 0.9); g.add(q); }
    g.position.set(c + 0.5, y + 0.5, 0);
    this.scene.add(g);
    this.solids.push(solid);
    this.bricks.push({ solid, mesh: g, c, y });
  },

  breakBricks(list, ent) {
    for (const k of list) {
      this.scene.remove(k.mesh);
      k.gone = true;
      const p = new THREE.Vector3(k.c + 0.5, k.y + 0.5, 0.6), gems = (k.c * 7 + k.y * 3) % 3 === 0 ? 2 : 0; // (always the same ones)
      this.confetti.burst(p, 0, { count: 9, speed: 5, up: 1.5, gravity: -18, life: 0.8, size: 0.26, colors: gems ? GEMS : [0xe08a5a, 0xc06f44, 0xffd9b0] });
      if (gems) { ent.gems += gems; this.teamGems += gems; this.game.audio.play('coin'); }
    }
    this.bricks = this.bricks.filter((k) => !k.gone);
    this.solids = this.solids.filter((s) => !s.brick || this.bricks.some((k) => k.solid === s));
    this.game.audio.play('break');
  },

  /** After a step: a head against a block, or the landing of a ground pound. */
  afterMove(ent, pounding) {
    const b = ent.body;
    if (b.bonk) {
      const hit = this.bricks.filter((k) => Math.abs(k.c + 0.5 - b.x) < 0.85 && Math.abs(k.y - b.y - b.h) < 0.1).sort((p, q) => Math.abs(p.c + 0.5 - b.x) - Math.abs(q.c + 0.5 - b.x));
      if (hit.length) this.breakBricks(hit.slice(0, 1), ent);
    }
    if (!pounding || !b.justLanded || b.ground?.spring) return;
    this.puffs.burst(new THREE.Vector3(b.x, b.y + 0.2, 0.4), 0xffffff, { count: 14, size: 0.4 });
    this.shake = 0.25;
    ent.ch.squash(0.5);
    for (const en of this.enemies) if (en.alive && en.kind !== 'w' && Math.abs(en.body.x - b.x) < 2.4 && Math.abs(en.body.y - b.y) < 0.8) this.bopEnemy(en, ent, false);
    const hit = this.bricks.filter((k) => Math.abs(k.c + 0.5 - b.x) < 1.3 && Math.abs(k.y + 1 - b.y) < 0.1);
    if (hit.length) { this.breakBricks(hit, ent); b.pound = 0.001; b.grounded = false; b.ground = null; } else this.game.audio.play('thud');
  },

  // ---------- wind ----------

  windAt(b) { return this.cell(Math.floor(b.x), ROWS_1 - Math.floor(b.y + 0.5)) === '~'; },

  buildWind() {
    const cells = [];
    this.rows.forEach((row, r) => { for (let c = 0; c < row.length; c++) if (row[c] === '~') cells.push([c, ROWS_1 - r]); });
    if (!cells.length) return;
    const pane = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.13, depthWrite: false }), cells.length);
    const m = new THREE.Matrix4();
    cells.forEach(([c, y], k) => pane.setMatrixAt(k, m.makeTranslation(c + 0.5, y + 0.5, -0.4)));
    pane.frustumCulled = false;
    // streaks run up their own column
    const cols = new Map();
    for (const [c, y] of cells) { const q = cols.get(c) || [99, -99]; cols.set(c, [Math.min(q[0], y), Math.max(q[1], y + 1)]); }
    this.streaks = [...cols].flatMap(([c, [a, b]]) => Array.from({ length: Math.ceil((b - a) * 0.8) }, (_, k) => ({ c, a, b, x: c + 0.15 + ((k * 0.37) % 0.7), o: (k * 2.63) % (b - a), v: 5 + (k % 3) * 1.6 })));
    this.streakMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 1, 0.06), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }), this.streaks.length);
    this.streakMesh.frustumCulled = false;
    this.scene.add(pane, this.streakMesh);
  },

  // ---------- grumbles ----------

  makeEnemy(kind) {
    const g = makeGrumble(kind === 's' ? 0xe8455c : kind === 'h' ? 0x3fbf7f : this.theme.enemy);
    if (kind === 's') for (let k = 0; k < 5; k++) {
      const a = -1 + k * 0.5, cone = mesh('sky-spike', () => new THREE.ConeGeometry(0.13, 0.42, 6), toon(0xfff3dc), Math.sin(a) * 0.45, 0.5 + Math.cos(a) * 0.5, 0);
      cone.rotation.z = -a;
      g.add(cone);
    }
    if (kind === 'w') {
      g.userData.wings = [-1, 1].map((s) => {
        const w = new THREE.Group(), f = mesh('sky-wing', () => new THREE.SphereGeometry(0.4, 12, 8), toon(0xffffff), s * 0.42, 0, 0);
        f.scale.set(1.15, 0.22, 0.65);
        w.add(f);
        w.position.set(s * 0.3, 0.6, -0.1);
        g.add(w);
        return w;
      });
    }
    if (kind === 'h') { const f = mesh('sky-coil', () => new THREE.TorusGeometry(0.2, 0.06, 6, 14), toon(0xffe47a), 0, 0.02, 0); f.rotation.x = Math.PI / 2; g.add(f); }
    return g;
  },

  /** Movement of the winged and the hopping ones. Returns true when it moved the enemy itself. */
  moveSpecial(en, dt) {
    const b = en.body;
    if (en.kind === 'w') {
      en.t = (en.t || 0) + dt;
      const x = en.home.x + Math.sin(en.t * 0.9 + en.home.x) * 1.8;
      en.dir = Math.sign(x - b.x) || en.dir;
      b.x = x;
      b.y = en.home.y + Math.sin(en.t * 2.1) * 0.45;
      en.mesh.userData.wings.forEach((w, k) => { w.rotation.z = (k ? 1 : -1) * Math.sin(en.t * 17) * 0.7; });
      return true;
    }
    if (en.kind === 'h' && b.grounded) { en.t = (en.t || 0) + dt; if (en.t > 0.7) { en.t = 0; b.vy = 13; } }
    return false;
  },

  bopEnemy(en, ent, bounce = true) {
    const b = en.body;
    en.alive = false;
    en.squash = 0;
    en.back = en.kind === 'w' ? FLY_BACK : 0;
    if (bounce) { ent.body.vy = 13; ent.body.jumps = 0; ent.body.pound = 0; ent.body.lastWall = 0; }
    ent.stomps++;
    ent.gems += 2;
    this.teamGems += 2;
    ent.ch.squash(1.3);
    this.game.audio.play('boing');
    this.puffs.burst(new THREE.Vector3(b.x, b.y + 0.4, 0.4), 0xffffff, { count: 10, size: 0.35 });
    this.confetti.burst(new THREE.Vector3(b.x, b.y + 0.6, 0.4), 0, { count: 12, speed: 5, colors: GEMS });
  },

  reviveEnemy(en, dt) {
    if (!en.back) return;
    en.back -= dt;
    if (en.back > 0) return;
    en.back = 0;
    en.alive = true;
    en.mesh.scale.setScalar(1);
    this.scene.add(en.mesh);
    this.puffs.burst(new THREE.Vector3(en.home.x, en.home.y + 0.4, 0.4), 0xffffff, { count: 8, size: 0.3 });
  },

  knock(ent, fromX) {
    const b = ent.body;
    b.vx = (Math.sign(b.x - fromX) || 1) * 9;
    b.vy = 7;
    b.pound = 0;
    ent.stun = 0.45;
    ent.invuln = 1.4;
    this.game.audio.play('bump');
  },

  // ---------- sky ----------

  buildSky() {
    if (this.theme.night) {
      const g = this.moon = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CircleGeometry(3.4, 36), basic(0xfff6d6));
      disc.position.set(12, 14, -44);
      const st = new THREE.InstancedMesh(new THREE.CircleGeometry(0.12, 5), basic(0xffffff), 110), m = new THREE.Matrix4();
      for (let k = 0; k < 110; k++) { const s = 0.5 + ((k * 7) % 10) / 9; st.setMatrixAt(k, m.makeScale(s, s, 1).setPosition(((k * 37.7) % 84) - 42, 1 + ((k * 17.3) % 26), -46)); }
      st.frustumCulled = false;
      g.add(disc, st);
      this.scene.add(g);
    }
    if (this.theme.rain) {
      this.rain = new THREE.InstancedMesh(new THREE.BoxGeometry(0.03, 0.8, 0.03), new THREE.MeshBasicMaterial({ color: 0xdfeaff, transparent: true, opacity: 0.55 }), 160);
      this.rain.frustumCulled = false;
      this.scene.add(this.rain);
    }
  },

  updateMore(dt) {
    const m = (this._m ||= new THREE.Matrix4()), T = this.time;
    if (this.streakMesh) {
      this.streaks.forEach((q, k) => { const y = q.a + ((q.o + T * q.v) % (q.b - q.a)); this.streakMesh.setMatrixAt(k, m.makeTranslation(q.x + Math.sin(T * 3 + k) * 0.05, y, (k % 3) * 0.3 - 0.2)); });
      this.streakMesh.instanceMatrix.needsUpdate = true;
    }
    if (this.moon) this.moon.position.x = this.camX * 0.94;
    if (this.rain) {
      this.rain.visible = !this.storm?.beaten;
      for (let k = 0; k < 160; k++) { const y = 15 - ((T * (17 + (k % 5)) + k * 3.7) % 17), x = this.camX - 22 + ((k * 13.7) % 44) - y * 0.12; m.makeRotationZ(-0.12).setPosition(x, y, (k % 9) - 6); this.rain.setMatrixAt(k, m); }
      this.rain.instanceMatrix.needsUpdate = true;
    }
    if (this.shake > 0) { this.shake -= dt; this.camera.position.y += Math.sin(T * 70) * 0.35 * Math.max(0, this.shake); }
    this.storm?.update(dt);
    // no progress for a long time (a wall nobody can get over): the same offers as after many falls
    if (this.state !== 'play') return;
    const lead = this.leader();
    if (!lead) return;
    if (!(lead.body.x < (this.farX ?? -1) + 3)) { this.farX = lead.body.x; this.stuckT = 0; } else if (!this.storm?.nest) this.stuckT += dt;
    if (this.stuckT > 40) {
      this.stuckT = 0;
      struggle(this, lead.p, 'timing', `sky.${this.levelIndex}`, { skip: this.campaign ? null : () => this.skipLevel() });
    }
  },

  // ---------- medals ----------

  medalRow(i) {
    const m = this.game.roster.progress.skyhopMedals?.[i] || [];
    return ['★', '◆', '✓'].map((s, k) => `<span style="opacity:${m[k] ? 1 : 0.28};color:${m[k] ? ['#ff9f1c', '#8a45e0', '#1fa866'][k] : '#2b2340'}">${s}</span>`).join(' ');
  },

  saveMedals() {
    const big = this.gems.filter((g) => g.big), got = big.filter((g) => g.taken).length, all = this.gems.reduce((n, g) => n + (g.taken ? g.value : 0), 0);
    const now = [got === big.length, all >= this.totalGems * 0.9, !this.falls];
    const P = this.game.roster.progress, old = (P.skyhopMedals ||= {})[this.levelIndex] || [];
    P.skyhopMedals[this.levelIndex] = now.map((v, k) => v || !!old[k]);
    this.game.roster.save();
    return `${t('sky.medals', { a: got, b: big.length, c: all, d: this.totalGems, f: this.falls || 0 })}`;
  },
};
const ROWS_1 = 13;
