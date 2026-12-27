import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { makeGrumble } from '../../core/critters.js';
import { shakeScale, blinkOn } from '../../core/assist.js';
import { HX, HZ } from './maps.js';

// Snowball Fort's fourth mode, Hold the Fort: everyone together guards the cocoa. Grumbles march in from the right in
// six waves while the evening falls; between the waves there is time to scoop snow and build. Each kind asks for
// something else: walkers chew on walls, sledges crash through them, throwers throw back, door carriers must be hit
// from the side, diggers go under the walls, and at last comes the Snow Giant, whose stomps can be jumped away from
// by keeping a distance. A grumble that reaches the pot drinks a cup; ten cups are all there is.

addStrings({
  en: {
    'snowball.mode.siege': 'Hold the Fort', 'sg.together': 'Hold the Fort (together)', 'sg.cup': 'A fresh cup!', 'snowball.goal.siege': 'Guard the cocoa! Build walls and throw back wave after wave of grumbles',
    'sg.wave': 'Wave {n} of 6', 'sg.build': 'Next wave in {n}: scoop and build!', 'sg.cups': 'Cocoa: {n} cups', 'sg.left': 'Grumbles: {n}', 'sg.slurp': 'Slurp!', 'sg.clang': 'Clang!', 'sg.crash': 'Crash!',
    'sg.new.walker': 'They want your cocoa! Walls slow them down.', 'sg.new.sled': 'Sledges! They go straight ahead, and only a wall stops them.', 'sg.new.thrower': 'These throw back. Take cover behind a wall!', 'sg.new.door': 'A door in front! Hit them from the side or from behind.', 'sg.new.digger': 'Diggers go under your walls! Watch for the bumps in the snow.', 'sg.new.boss': 'The Snow Giant! Keep away when it lifts its arms.',
    'sg.boss': 'Snow Giant', 'sg.win': 'The cocoa is safe!', 'sg.lose': 'All the cocoa is gone', 'sg.sub': '{n} of 10 cups left', 'sg.subLose': 'You held out until wave {n}', 'sg.sent1': '1 grumble sent home', 'sg.sent': '{n} grumbles sent home',
  },
  no: {
    'snowball.mode.siege': 'Forsvar borgen', 'sg.together': 'Forsvar borgen (sammen)', 'sg.cup': 'En ny kopp!', 'snowball.goal.siege': 'Vokt kakaoen! Bygg murer, og kast tilbake bølge etter bølge av grumlinger',
    'sg.wave': 'Bølge {n} av 6', 'sg.build': 'Neste bølge om {n}: samle snø og bygg!', 'sg.cups': 'Kakao: {n} kopper', 'sg.left': 'Grumlinger: {n}', 'sg.slurp': 'Slurp!', 'sg.clang': 'Klang!', 'sg.crash': 'Krasj!',
    'sg.new.walker': 'De vil ha kakaoen! Murer sinker dem.', 'sg.new.sled': 'Kjelker! De går rett fram, og bare en mur stopper dem.', 'sg.new.thrower': 'Disse kaster tilbake. Søk dekning bak en mur!', 'sg.new.door': 'En dør foran seg! Treff dem fra siden eller bakfra.', 'sg.new.digger': 'Gravere går under murene! Se etter kuler i snøen.', 'sg.new.boss': 'Snøkjempen! Hold avstand når den løfter armene.',
    'sg.boss': 'Snøkjempen', 'sg.win': 'Kakaoen er trygg!', 'sg.lose': 'All kakaoen er borte', 'sg.sub': '{n} av 10 kopper igjen', 'sg.subLose': 'Dere holdt ut til bølge {n}', 'sg.sent1': '1 grumling sendt hjem', 'sg.sent': '{n} grumlinger sendt hjem',
  },
});

const CUPS = 10, REST = 13;
const KIND = {
  walker: { hp: 2, sp: 1.55, col: 0x7b6cf6, size: 1.15 },
  sled: { hp: 1, sp: 4.2, col: 0xff8c42, size: 1 },
  thrower: { hp: 2, sp: 1.4, col: 0x3ddc97, size: 1.15 },
  door: { hp: 2, sp: 1.15, col: 0x3b8ee0, size: 1.25 },
  digger: { hp: 2, sp: 1.9, col: 0xd9709f, size: 1.1 },
  boss: { hp: 20, sp: 0.45, col: 0xdcecff, size: 2.7 },
};
// How many of each kind per wave, for one player and for each further one.
const WAVES = [
  { walker: [5, 3] },
  { walker: [4, 2], sled: [3, 2] },
  { walker: [3, 2], thrower: [3, 2], sled: [1, 1] },
  { door: [2, 1], walker: [3, 2], thrower: [1, 1] },
  { digger: [3, 1], sled: [2, 1], door: [1, 1], thrower: [1, 1] },
  { boss: [1, 0], walker: [2, 2], sled: [2, 1] },
];
// The evening: sun color and strength, sky light and strength, per wave.
const LIGHT = [[0xfff2dd, 1.9, 0xffffff, 1.5], [0xffe4b8, 1.9, 0xfff4e6, 1.4], [0xffc890, 1.8, 0xffe2d6, 1.25], [0xffa886, 1.4, 0xd8c8ff, 1.2], [0xa9b8ff, 1.0, 0xa8b2ff, 1.15], [0x9fb4ff, 0.95, 0x99a6ff, 1.1]];
const clamp = THREE.MathUtils.clamp;
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
const geo = (k, fn) => sharedGeo(`sg-${k}`, fn);

export const Siege = {
  buildSiege() {
    const s = this.scene, x = -HX + 2.1, g = new THREE.Group();
    this.cups = CUPS;
    this.wave = this.from ? this.from - 1 : -1;
    this.rest = 5;
    this.queue = [];
    this.seen = new Set();
    // logs, fire, a tripod with the pot, and the cups in a ring
    for (let i = 0; i < 4; i++) { const l = mesh(geo('log', () => new THREE.CylinderGeometry(0.12, 0.12, 1.1, 8).rotateZ(Math.PI / 2)), toon(0x8a5a3a), 0, 0.12, 0); l.rotation.y = i * 0.8; g.add(l); }
    this.fire = [0xff8c42, 0xffc93c, 0xff5d73].map((c, i) => { const f = mesh(geo('fire', () => new THREE.ConeGeometry(0.24, 0.7, 8)), basic(c), (i - 1) * 0.2, 0.42, 0.1 * (i % 2)); g.add(f); return f; });
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + 0.5, leg = mesh(geo('leg', () => new THREE.CylinderGeometry(0.05, 0.05, 2.3, 6)), toon(0x6b4a34), Math.cos(a) * 0.45, 1.1, Math.sin(a) * 0.45); leg.rotation.set(-Math.sin(a) * 0.38, 0, Math.cos(a) * 0.38); g.add(leg); }
    const pot = mesh(geo('pot', () => new THREE.SphereGeometry(0.48, 18, 12, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.68)), toon(0x4a4460), 0, 1.05, 0);
    pot.add(mesh(geo('cocoa', () => new THREE.CylinderGeometry(0.38, 0.38, 0.05, 18)), toon(0x8a5a3a), 0, 0.2, 0));
    g.add(pot);
    this.cupMeshes = Array.from({ length: CUPS }, (_, i) => {
      const a = Math.PI * 0.62 + (i / (CUPS - 1)) * Math.PI * 1.76, c = new THREE.Group();
      c.add(mesh(geo('cup', () => new THREE.CylinderGeometry(0.17, 0.13, 0.26, 12)), toon([0xff5d73, 0x4cc9f0, 0xffc93c][i % 3]), 0, 0.13, 0), mesh(geo('drink', () => new THREE.CylinderGeometry(0.14, 0.14, 0.03, 12)), toon(0x8a5a3a), 0, 0.26, 0), mesh(geo('handle', () => new THREE.TorusGeometry(0.08, 0.025, 6, 12)), toon(COLORS.white), 0.19, 0.14, 0));
      c.position.set(Math.cos(a) * 1.35, 0, Math.sin(a) * 1.35); g.add(c);
      return c;
    });
    g.position.set(x, 0, 0);
    s.add(g);
    this.pot = { x, z: 0, g };
    this.glow = new THREE.PointLight(0xffa64d, 0, 9, 1.4);
    this.glow.position.set(x + 0.4, 1.8, 0.5);
    s.add(this.glow);
    this.lanterns = [];
    for (const [lx, lz] of [[-HX - 0.2, -HZ + 0.6], [-HX - 0.2, HZ - 0.6], [-HX + 5, -HZ - 0.4], [-HX + 5, HZ + 0.4], [2, -HZ - 0.4], [9, -HZ - 0.4]]) {
      const lamp = mesh(geo('lamp', () => new THREE.SphereGeometry(0.2, 12, 10)), basic(0xffe08a), lx, 1.7, lz);
      s.add(mesh(geo('lpost', () => new THREE.CylinderGeometry(0.05, 0.06, 1.6, 6)), toon(0x6b4a34), lx, 0.8, lz), lamp);
      this.lanterns.push(lamp);
    }
    for (const sp of this.spots) sp.timer = 4;
  },

  startSiege() { this.rest = this.from ? 12 : 6; if (!this.from) this.game.ui.toast(t('sg.new.walker'), 4200); this.seen.add('walker'); },

  /** The next wave: a queue of kinds, mixed so that each wave starts with what is new in it. */
  nextSiege() {
    this.wave++;
    const n = this.players.length - 1, all = Object.entries(WAVES[this.wave]).flatMap(([k, [a, b]]) => Array.from({ length: a + b * n }, () => k));
    const fresh = all.filter((k) => !this.seen.has(k)), first = fresh[0];
    for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
    if (first) { all.splice(all.indexOf(first), 1); all.unshift(first); this.seen.add(first); this.game.ui.toast(t(`sg.new.${first}`), 4400); }
    this.queue = all;
    this.spawnT = 0.5;
    this.game.ui.banner(first === 'boss' ? t('sg.boss') : t('sg.wave', { n: this.wave + 1 }), '', 1500);
    this.game.audio.play('go');
  },

  spawnFoe(kind) {
    const k = KIND[kind], n = this.players.length, T = this.terrain, group = new THREE.Group(), body = makeGrumble(k.col), zs = (Math.random() * 2 - 1) * (HZ - 1.4);
    body.scale.setScalar(k.size * 1.15);
    group.add(body);
    const hp = kind === 'boss' ? 10 + 9 * n : k.hp, at = kind === 'boss' ? { x: HX - 1.5, z: 0 } : T.findFree(HX - 0.8, zs, 0.45);
    const f = { kind, group, body, hp, max: hp, sp: k.sp, size: k.size, ...at, y: 0, vx: 0, vz: 0, dirX: -1, dirZ: 0, team: 1, bot: true, snow: 9, throwCd: 0, triple: 0, throws: 0, splats: 0, ch: { squash() {} }, name: '', t: Math.random() * 6, act: 1.5 + Math.random(), chew: 0, stun: 0, frozen: 0, drift: (Math.random() - 0.5) * 2.4 };
    if (kind === 'sled') {
      const sled = new THREE.Group();
      sled.add(mesh(geo('plank', () => new THREE.BoxGeometry(1.5, 0.1, 0.7)), toon(0xff5d73), 0, 0.22, 0));
      for (const z of [-0.28, 0.28]) sled.add(mesh(geo('runner', () => new THREE.BoxGeometry(1.7, 0.08, 0.08)), toon(0x6b4a34), 0, 0.06, z));
      group.add(sled); body.position.y = 0.26; sled.rotation.y = Math.PI / 2;
    } else if (kind === 'thrower') {
      const hat = mesh(geo('beanie', () => new THREE.SphereGeometry(0.34, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), toon(0xff5d73), 0, 0.72 * k.size, 0); group.add(hat, mesh(geo('pom', () => new THREE.SphereGeometry(0.1, 10, 8)), toon(COLORS.white), 0, 0.72 * k.size + 0.34, 0));
    } else if (kind === 'door') {
      f.door = new THREE.Group(); f.doorHp = 5;
      f.door.add(mesh(geo('door', () => new THREE.BoxGeometry(1.15, 1.35, 0.14)), toon(0xb07a4a), 0, 0.8, 0), mesh(geo('dband', () => new THREE.BoxGeometry(1.2, 0.12, 0.18)), toon(0x6b4a34), 0, 1.15, 0), mesh(geo('dband', () => new THREE.BoxGeometry(1.2, 0.12, 0.18)), toon(0x6b4a34), 0, 0.45, 0), mesh(geo('knob', () => new THREE.SphereGeometry(0.08, 10, 8)), toon(COLORS.gold), 0.38, 0.8, 0.1));
      f.door.position.z = 0.75; group.add(f.door);
    } else if (kind === 'digger') {
      f.under = true; body.visible = false;
      f.bump = new THREE.Group();
      for (const [x, z, r] of [[0, 0, 0.5], [0.3, -0.45, 0.32], [-0.25, -0.75, 0.24]]) { const m = mesh(geo('bump', () => new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), toon(0xd3e3f7), x, 0, z); m.scale.set(r, r * 0.7, r); f.bump.add(m); }
      body.add(mesh(geo('helmet', () => new THREE.SphereGeometry(0.36, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), toon(COLORS.gold), 0, 0.5, 0));
      group.add(f.bump); f.sprout = -HX + 5.4 + Math.random() * 2;
    } else if (kind === 'boss') {
      f.arms = [-1, 1].map((q) => { const a = new THREE.Group(), m = mesh(geo('arm', () => new THREE.CapsuleGeometry(0.34, 1.2, 4, 10)), toon(0xc4dcf7), 0, -0.6, 0); a.add(m, mesh(geo('fist', () => new THREE.SphereGeometry(0.5, 14, 10)), toon(0xb4d0f0), 0, -1.4, 0)); a.position.set(q * 1.65, 1.9, 0.2); a.rotation.z = q * 0.35; group.add(a); return a; });
      for (let i = 0; i < 5; i++) { const c = mesh(geo('spike', () => new THREE.ConeGeometry(0.2, 0.8, 6)), toon(0x7fd6ff), (i - 2) * 0.42, 2.75 - Math.abs(i - 2) * 0.16, 0); c.rotation.z = -(i - 2) * 0.22; group.add(c); }
      f.act = 4; f.calls = 0;
      this.game.audio.play('thud');
      this.shake = 0.4;
    }
    this.scene.add(group);
    this.foes.push(f);
    this.puffs.burst(new THREE.Vector3(f.x, 0.6, f.z), 0xffffff, { count: 8, size: 0.4, life: 0.5, speed: 2.5 });
    return f;
  },

  /** Which way to the pot from here: a few steps down the map's distance field. */
  wayToPot(f) {
    const T = this.terrain;
    if (f.x < -HX + 5.5 && T.lineClear(f.x, f.z, this.pot.x, this.pot.z, 0.2)) return [this.pot.x - f.x, this.pot.z - f.z];
    const D = T.field(this.pot.x + 1.2, this.pot.z), NX = Math.round((HX * 2) / 0.5);
    let c = T.cellOf(f.x, f.z), p = null;
    for (let i = 0; i < 4; i++) {
      let best = D[c], to = c;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const i2 = (c % NX) + a, k = c + a + b * NX; if (i2 >= 0 && i2 < NX && k >= 0 && k < D.length && D[k] < best && T.edge(c, k, a, b)) { best = D[k]; to = k; } }
      if (to === c) break;
      c = to;
      const q = T.cellPos(c);
      if (p && !T.lineClear(f.x, f.z, q.x, q.z, 0.3)) break;
      p = q;
    }
    p ||= T.cellPos(c);
    return [p.x - f.x || -1, p.z - f.z + (f.x > -4 && T.lineClear(f.x, f.z, f.x - 2, f.z + f.drift * 1.5, 0.5) ? f.drift : 0)];
  },

  updateSiege(dt) {
    const L = LIGHT[clamp(this.wave, 0, 5)], k = Math.min(1, dt * 0.5), { sun, hemi } = this.lights, dark = clamp((this.wave - 1) / 3, 0, 1);
    this.tint ||= new THREE.Color();
    sun.color.lerp(this.tint.setHex(L[0]), k); sun.intensity += (L[1] - sun.intensity) * k;
    hemi.color.lerp(this.tint.setHex(L[2]), k); hemi.intensity += (L[3] - hemi.intensity) * k;
    this.glow.intensity += (dark * 26 * (0.9 + Math.sin(this.time * 9) * 0.1) - this.glow.intensity) * k;
    this.lanterns.forEach((m) => m.scale.setScalar(0.6 + dark * 0.7));
    this.fire.forEach((m, i) => { m.scale.y = 1 + Math.sin(this.time * 11 + i * 2) * 0.2; });
    if (this.state === 'play' && !this.ending) {
      if (this.queue.length) {
        this.spawnT -= dt;
        if (this.spawnT <= 0) { this.spawnFoe(this.queue.shift()); this.spawnT = (2.7 - this.wave * 0.16) / (1 + (this.players.length - 1) * 0.42); }
      } else if (!this.foes.length) {
        if (this.wave === 5) { this.won = true; this.ending = true; this.confetti.burst(new THREE.Vector3(this.pot.x + 1, 2, 0), 0, { count: 90, speed: 9, up: 7, colors: [COLORS.gold, COLORS.white, 0x4cc9f0], life: 2, size: 0.2 }); this.game.audio.play('fanfare'); this.later(1.8, () => this.end()); return; }
        if (this.rest <= 0) {
          this.rest = REST;
          if (this.wave >= 0) { this.game.audio.play('rescue'); if (this.cups < CUPS) { this.cups++; this.showCups(); this.floater(t('sg.cup'), new THREE.Vector3(this.pot.x + 0.5, 2.6, 0), '#2bb673', 1.4); } }
        }
        const before = Math.ceil(this.rest);
        this.rest -= dt;
        if (this.rest <= 0) this.nextSiege();
        else if (Math.ceil(this.rest) < before && before <= 4) this.game.audio.play('beep');
      }
    }
    for (const f of [...this.foes]) this.updateFoe(f, dt);
    this.foes = this.foes.filter((f) => !f.gone);
  },

  updateFoe(f, dt) {
    const T = this.terrain, live = this.state === 'play' && !this.ending;
    f.t += dt; f.throwCd -= dt; f.stun -= dt; f.frozen -= dt;
    const held = f.frozen > 0 || f.stun > 0 || !live;
    let ix = 0, iz = 0;
    if (!held) {
      [ix, iz] = f.kind === 'boss' ? [this.pot.x - f.x, this.pot.z - f.z] : f.kind === 'sled' ? [-1, Math.abs(f.x - this.pot.x) < 7 ? (this.pot.z - f.z) * 0.3 : 0] : f.under ? [-1, (this.pot.z - f.z) * 0.12] : this.wayToPot(f);
      const l = Math.hypot(ix, iz) || 1; ix /= l; iz /= l;
      const kk = Math.min(1, dt * 7); f.dirX += (ix - f.dirX) * kk; f.dirZ += (iz - f.dirZ) * kk;
      if (f.kind === 'thrower' && this.throwerActs(f, dt)) ix = iz = 0;
      if (f.kind === 'boss' && this.bossActs(f, dt)) ix = iz = 0;
    }
    // no way forward for three seconds (a corner, a crowd): hop over it
    if (!held && !f.under && f.kind !== 'boss' && f.kind !== 'sled') {
      const D = T.field(this.pot.x + 1.2, this.pot.z)[T.cellOf(f.x, f.z)], chewing = f.chew > 0 && f.t - (f.chewAt || 0) < 1.5;
      if (D < (f.best ?? 1e9) - 0.9 || chewing) { f.best = Math.min(D, f.best ?? 1e9); f.bestAt = f.t; } else if (f.t - f.bestAt > 3.4) { f.bestAt = f.t; f.hop = 0.9; }
    }
    f.hop = (f.hop || 0) - dt;
    f.vx += (ix * f.sp - f.vx) * Math.min(1, dt * (f.stun > 0 ? 3 : 8)); f.vz += (iz * f.sp - f.vz) * Math.min(1, dt * (f.stun > 0 ? 3 : 8));
    const ox = f.x, oz = f.z, r = 0.4 * Math.min(1.8, f.size);
    f.x = clamp(f.x + f.vx * dt, -HX + 0.6, HX - 0.6); f.z = clamp(f.z + f.vz * dt, -HZ + 0.6, HZ - 0.6);
    if (f.under) { if (f.x < f.sprout && !T.solidAt(f.x, f.z, 0.5)) this.surface(f); } else {
      // sledges break on anything solid; the others go around, and chew on snow walls in the way
      if (f.kind !== 'boss' && f.hop <= 0 && (T.solidAt(f.x, f.z, 0.2, f.kind === 'sled') || T.groundY(f.x, f.z) - f.y > 0.35)) {
        if (f.kind === 'sled') { this.crashSled(f, null); return; }
        if (!T.solidAt(ox, f.z, 0.2, false) && T.groundY(ox, f.z) - f.y < 0.35) f.x = ox; else if (!T.solidAt(f.x, oz, 0.2, false) && T.groundY(f.x, oz) - f.y < 0.35) f.z = oz; else { f.x = ox; f.z = oz; f.drift = -f.drift; }
      }
      if (f.kind !== 'boss' && f.hop <= 0) T.pushOutCircles(f, 0.28);
      for (const w of [...this.walls]) {
        const bx = f.x, bz = f.z;
        this.pushOutOfWall(f, r, w);
        if (f.x === bx && f.z === bz || !live) continue;
        if (f.kind === 'sled') { this.crashSled(f, w); return; }
        f.chewAt = f.t;
        f.chew += dt * (f.kind === 'boss' ? 5 : 1);
        if (f.chew > 0.95) { f.chew = 0; f.nibble = 0.2; this.hitWall(w, { x: f.x + f.dirX * 0.5, y: 0.6, z: f.z + f.dirZ * 0.5 }, 1); }
      }
      for (const o of this.foes) if (o !== f && !o.under) { const dx = f.x - o.x, dz = f.z - o.z, d = Math.hypot(dx, dz), m = 0.42 * (f.size + o.size); if (d < m && d > 1e-4) { f.x += (dx / d) * (m - d) * 0.3; f.z += (dz / d) * (m - d) * 0.3; } }
      for (const e of this.ents) { const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz), m = 0.4 + 0.42 * f.size; if (d < m && d > 1e-4) { if (f.kind === 'sled' && live) this.hitPlayer(e, { vx: f.vx, vz: f.vz, kind: 'normal', owner: f, team: 1 }); e.x += (dx / d) * (m - d); e.z += (dz / d) * (m - d); } }
      if (live && Math.hypot(f.x - this.pot.x, f.z - this.pot.z) < 1.25 + (f.kind === 'boss' ? 1 : 0)) { this.drink(f); if (f.gone) return; }
    }
    const g = T.groundY(f.x, f.z);
    f.y = g >= f.y ? g : Math.max(g, f.y - dt * 5);
    f.nibble = (f.nibble || 0) - dt;
    const move = Math.hypot(f.vx, f.vz), walk = f.kind === 'sled' ? 0 : Math.abs(Math.sin(f.t * (f.kind === 'boss' ? 4 : 10))) * Math.min(1, move) * 0.14 * f.size;
    f.group.position.set(f.x, f.y + walk + (f.hop > 0 ? Math.sin((f.hop / 0.9) * Math.PI) * 1.3 : 0), f.z);
    f.group.rotation.set(f.nibble > 0 ? 0.3 : 0, Math.atan2(f.dirX, f.dirZ) + (f.stun > 0 ? Math.sin(f.t * 30) * 0.25 : 0), 0);
    if (f.kind === 'walker' || f.kind === 'thrower') f.body.rotation.z = Math.sin(f.t * 10) * 0.09 * Math.min(1, move);
    if (f.frozen > 0 !== !!f.ice) { if (f.ice) { f.group.remove(f.ice); f.ice = null; } else { f.ice = mesh(geo('ice', () => new THREE.BoxGeometry(1.1, 1.1, 1.1)), this.mats.freeze, 0, 0.55 * f.size, 0); f.ice.scale.setScalar(f.size * 1.05); f.group.add(f.ice); } }
    if (f.bump && Math.random() < dt * 9) this.puffs.burst(new THREE.Vector3(f.x, 0.2, f.z), 0xffffff, { count: 2, size: 0.25, life: 0.4, speed: 1.6 });
  },

  surface(f) {
    f.under = false; f.body.visible = true; f.group.remove(f.bump); f.bump = null; f.sp = 1.25; f.stun = 0.9;
    this.game.audio.play('pop');
    this.puffs.burst(new THREE.Vector3(f.x, 0.5, f.z), 0xffffff, { count: 18, size: 0.5, life: 0.7, speed: 4 });
  },

  crashSled(f, w) {
    if (w) this.hitWall(w, { x: f.x, y: 0.6, z: f.z }, 3);
    this.floater(t('sg.crash'), new THREE.Vector3(f.x, 2, f.z), '#ff8c42', 1);
    this.confetti.burst(new THREE.Vector3(f.x, 0.6, f.z), 0, { count: 14, speed: 5, up: 4, colors: [0xff5d73, 0x6b4a34], life: 0.9, size: 0.2 });
    this.removeFoe(f);
  },

  throwerActs(f, dt) {
    let tgt = null, bd = 8.5;
    for (const e of this.ents) { const d = Math.hypot(e.x - f.x, e.z - f.z); if (d < bd && !this.terrain.inTunnel(e.x, e.z)) { bd = d; tgt = e; } }
    f.act -= dt;
    if (!tgt || f.x < -HX + 5) return false;
    if (f.act < 0.9) { const l = bd || 1; f.dirX = (tgt.x - f.x) / l; f.dirZ = (tgt.z - f.z) / l; f.body.position.y = Math.max(0, Math.sin((0.9 - f.act) * 12)) * 0.12; }
    if (f.act <= 0) { f.act = 3; f.throwCd = 0; f.snow = 9; f.body.position.y = 0; this.throwBall(f, { x: tgt.x, y: tgt.y + 0.7, z: tgt.z }); }
    return f.act < 0.9 || f.act > 2.6;
  },

  /** The Snow Giant: lifts its arms for a second, then stomps (a ring of ice that knocks players over and cracks walls);
   *  or rolls a giant ball; at two thirds and one third it calls for more grumbles. */
  bossActs(f, dt) {
    f.act -= dt;
    const near = this.ents.some((e) => Math.hypot(e.x - f.x, e.z - f.z) < 4) || this.walls.some((w) => Math.hypot(w.x - f.x, w.z - f.z) < 2.4), up = f.act < 1.1 && f.act > 0;
    for (const a of f.arms) a.rotation.x += ((up ? -2.7 : Math.sin(f.t * 4 + (a.position.x > 0 ? 3 : 0)) * 0.4) - a.rotation.x) * Math.min(1, dt * 9);
    if (up && !f.ring) {
      f.mode = near ? 'stomp' : 'roll';
      f.ring = new THREE.Mesh(geo('ring', () => new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2)), basic(0xff5d73, { transparent: true, opacity: 0.8 })); f.ring.position.set(f.x, 0.12, f.z); f.ring.scale.setScalar(f.mode === 'stomp' ? 3.6 : 1.8); this.scene.add(f.ring);
      this.game.audio.tone(140, 0.5, { type: 'square', vol: 0.05, slide: 1.6 });
    }
    if (f.ring) f.ring.visible = blinkOn(f.t, 5);
    if (f.act <= 0) {
      this.scene.remove(f.ring); f.ring = null; f.act = 3.6;
      if (f.mode === 'stomp') {
        this.game.audio.play('thud'); this.shake = 0.45 * shakeScale();
        this.puffs.burst(new THREE.Vector3(f.x, 0.3, f.z), 0xffffff, { count: 34, size: 0.7, life: 0.7, speed: 8 });
        for (const e of this.ents) { const dx = e.x - f.x, dz = e.z - f.z, d = Math.hypot(dx, dz) || 1; if (d < 3.6) this.hitPlayer(e, { vx: dx / d, vz: dz / d, kind: 'giant', owner: f, team: 1 }); }
        for (const w of [...this.walls]) if (Math.hypot(w.x - f.x, w.z - f.z) < 3.6) this.hitWall(w, { x: w.x, y: 0.7, z: w.z }, 3);
      } else {
        const e = this.ents.reduce((a, b) => (Math.hypot(a.x - f.x, a.z - f.z) < Math.hypot(b.x - f.x, b.z - f.z) ? a : b));
        this.throwBall(f, { x: e.x, y: e.y + 0.4, z: e.z }, 'giant');
      }
    }
    return f.act < 1.1 || f.act > 3.1;
  },

  /** A snowball meets a grumble. A door stops what comes from the front until it breaks. */
  hitFoe(f, b, dmg) {
    if (f.gone) return; // (two snowballs in the same moment)
    const at = new THREE.Vector3(b.x, b.y, b.z), l = Math.hypot(b.vx, b.vz) || 1, front = -(b.vx * f.dirX + b.vz * f.dirZ) / l;
    if (f.door && front > 0.35 && dmg < 4) {
      f.doorHp--;
      this.game.audio.play('bump');
      this.puffs.burst(at, 0xffffff, { count: 6, size: 0.3, life: 0.4, speed: 2 });
      f.door.rotation.x = -0.2 + Math.random() * 0.1;
      if (f.doorHp <= 0) { f.group.remove(f.door); f.door = null; f.stun = 0.8; this.game.audio.play('break'); this.confetti.burst(at, 0, { count: 16, speed: 5, up: 3, colors: [0xb07a4a, 0x6b4a34], life: 0.9, size: 0.2 }); } else if (f.doorHp % 2) this.floater(t('sg.clang'), new THREE.Vector3(f.x, 2.4, f.z), '#b07a4a', 0.8);
      return;
    }
    f.hp -= f.frozen > 0 ? dmg * 2 : dmg;
    this.game.audio.play('splat');
    this.puffs.burst(at, 0xffffff, { count: 10, size: 0.36, life: 0.5, speed: 3 });
    if (f.kind !== 'boss') { f.stun = 0.35; f.vx = (b.vx / l) * 3.4; f.vz = (b.vz / l) * 3.4; } else f.body.scale.y = f.size * 1.05;
    const third = f.kind === 'boss' ? Math.floor((1 - f.hp / f.max) * 3) : 0;
    if (third > f.calls && f.hp > 0) { f.calls = third; this.queue.push('sled', 'digger', ...(this.players.length > 2 ? ['thrower', 'walker'] : ['walker'])); this.spawnT = 0.3; this.game.audio.play('emoteWave'); }
    if (f.hp > 0) return;
    if (b.owner?.p) b.owner.hits++;
    this.floater(f.kind === 'boss' ? '★' : '+1', new THREE.Vector3(f.x, 1.6 * f.size + 0.4, f.z), b.owner?.css || '#fff', 0.9);
    this.game.audio.play(f.kind === 'boss' ? 'fanfare' : 'boing');
    this.confetti.burst(new THREE.Vector3(f.x, 0.8 * f.size, f.z), 0, { count: f.kind === 'boss' ? 120 : 16, speed: f.kind === 'boss' ? 11 : 5, up: 4, colors: [KIND[f.kind].col, COLORS.white], life: 1.1, size: 0.18 });
    if (f.kind === 'boss') { this.shake = 0.5 * shakeScale(); for (const o of [...this.foes]) if (o !== f) this.removeFoe(o); this.queue = []; }
    this.removeFoe(f);
  },

  removeFoe(f) {
    if (f.gone) return;
    f.gone = true;
    this.scene.remove(f.group);
    if (f.ring) this.scene.remove(f.ring);
    this.puffs.burst(new THREE.Vector3(f.x, 0.6, f.z), 0xffffff, { count: 14, size: 0.45, life: 0.6, speed: 3.5 });
  },

  /** A grumble at the pot: one cup is gone, and it toddles off happy. The giant drinks cup after cup. */
  drink(f) {
    if (f.kind === 'boss') { f.sip = (f.sip || 0) - 1 / 60; if (f.sip > 0) return; f.sip = 3.4; }
    this.cups--;
    this.floater(t('sg.slurp'), new THREE.Vector3(this.pot.x + 0.5, 2.6, 0), '#8a5a3a', 1.2);
    this.game.audio.play('dizzy');
    this.showCups();
    if (f.kind !== 'boss') this.removeFoe(f);
    if (this.cups <= 0 && !this.ending) { this.cups = 0; this.ending = true; this.later(1.4, () => this.end()); }
  },

  showCups() { this.cupMeshes.forEach((c, i) => { c.visible = i < this.cups; }); },

  endSiege() {
    const ranked = this.ents.filter((e) => e.p).sort((a, b) => b.hits - a.hits), top = ranked[0].hits;
    this.finish({
      won: !!this.won, title: this.won ? t('sg.win') : t('sg.lose'), subtitle: this.won ? t('sg.sub', { n: this.cups }) : t('sg.subLose', { n: this.wave + 1 }),
      rows: ranked.map((e) => ({ css: e.css, name: e.name, value: e.hits === 1 ? t('sg.sent1') : t('sg.sent', { n: e.hits }), detail: e.walls === 1 ? t('snowball.wall1') : t('snowball.walls', { n: e.walls }), crown: top > 0 && e.hits === top })),
      stars: this.won ? (this.from ? 3 : this.cups >= 8 ? 5 : this.cups >= 5 ? 4 : 3) : this.wave >= 3 ? 2 : 1,
    });
  },

  siegeHud() {
    const boss = this.foes.find((f) => f.kind === 'boss'), n = this.foes.length + this.queue.length;
    let html = `<div class="pill hud-title">${this.wave < 0 ? t('snowball.mode.siege') : t('sg.wave', { n: this.wave + 1 })}</div><div class="pill">${t('sg.cups', { n: this.cups })}</div>`;
    html += n ? `<div class="pill">${t('sg.left', { n })}</div>` : this.state === 'play' && !this.ending ? `<div class="pill"><b>${t('sg.build', { n: Math.ceil(Math.max(0, this.rest)) })}</b></div>` : '';
    if (boss) html += `<div class="pill">${t('sg.boss')} <span style="display:inline-block;width:9em;height:.6em;border-radius:9px;background:#eee;overflow:hidden"><span style="display:block;height:100%;width:${Math.round((boss.hp / boss.max) * 100)}%;background:#4cc9f0"></span></span></div>`;
    if (this.state === 'intro' || (this.state === 'play' && this.time - this.playStart < 25)) html += `<div class="pill" style="font-size:clamp(12px,1.2vw,19px)">${t('snowball.controls')}</div>`;
    return html;
  },
};
