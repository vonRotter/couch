import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { makeStar } from '../../core/world.js';
import { t, addStrings } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { CELL, WALL_H, PR, GR, mesh, sph, cyl, cone, bx, rbox, rng, fadeMat } from '../keep/common.js';
import { FoeMixin, TYPES, LOOKS, pickKind } from '../keep/foes.js';
import { KeepScene } from '../keep.js';
import { WorldMixin } from './world.js';
import { ACT_FLOORS, actOf, isDeep, foeHpAt } from './acts.js';

// What makes each floor of Pillow Keep Solo its own (mixed into the scene last, on top of the other parts):
//   one new grumble per act     balloon (pops, and takes its friends along), nurse (mends the others),
//                               soap skater (glides and bounces off the walls), dreamer (hides between echoes)
//   the act's own trap          springy pillows, seed pods, geysers, falling stars: a circle on the floor
//                               first; they hurt grumbles too, so lure them in
//   wishing stones              two side by side: stand on one for its blessing, the other goes out
//   jars                        smash them for coins, sometimes a potion
//   the coin thief              runs from you and drops coins at every bonk; gone after a while
//   grumpy chest                opens into three waves of grumbles, then pays well
//   secret closet               a cracked, sparkling wall: bonk it three times
//   the act's look              what grows on the walls and lies on the floor
// Everything is placed from the floor's seed, so a floor you come back to is the same.

addStrings({
  en: {
    'ks.foe.balloon': 'Balloon Grumble', 'ks.foe.nurse': 'Nurse Grumble', 'ks.foe.skater': 'Soap Skater', 'ks.foe.dreamer': 'Dreamer', 'ks.foe.echo': 'Echo', 'ks.foe.thief': 'Coin thief',
    'ks.tip.balloon': 'Balloon Grumbles pop. Bonk one near its friends!', 'ks.tip.nurse': 'The green one mends the others. Get it first!',
    'ks.tip.skater': 'Soap Skaters bounce off walls. Wait for it, then bonk!', 'ks.tip.dreamer': 'Three of them? Only the one with the star is real!',
    'ks.tip.thief': 'A coin thief! Cut it off in a corner!', 'ks.thiefGone': 'It got away!', 'ks.thiefGot': 'All your coins back, and more!',
    'ks.stones': 'Two wishing stones: stand on one', 'ks.bless.might': 'Big bonks', 'ks.bless.swift': 'Fast feet', 'ks.bless.shield': 'Bubble armor', 'ks.bless.luck': 'Coin rain', 'ks.bless.storm': 'Pillow storm',
    'ks.h.stone': 'Wishing stone', 'ks.h.jar': 'Jar', 'ks.h.crack': 'Cracked wall', 'ks.h.grumpy': 'Grumpy chest (it growls)',
    'ks.grumpy': 'The chest was full of grumbles!', 'ks.grumpyWave': 'Grumpy chest: wave {n} of {of}', 'ks.grumpyDone': 'The chest gives up its treasure!',
    'ks.secret': 'A secret closet!',
  },
  no: {
    'ks.foe.balloon': 'Ballonggrumling', 'ks.foe.nurse': 'Pleiegrumling', 'ks.foe.skater': 'Såpeskøyter', 'ks.foe.dreamer': 'Drømmer', 'ks.foe.echo': 'Ekko', 'ks.foe.thief': 'Mynttyv',
    'ks.tip.balloon': 'Ballonggrumlinger smeller. Dunk til en ved siden av vennene!', 'ks.tip.nurse': 'Den grønne lapper sammen de andre. Ta den først!',
    'ks.tip.skater': 'Såpeskøytere spretter mellom veggene. Vent på den, og dunk til!', 'ks.tip.dreamer': 'Tre stykker? Bare den med stjernen er ekte!',
    'ks.tip.thief': 'En mynttyv! Sperr den inne i et hjørne!', 'ks.thiefGone': 'Den slapp unna!', 'ks.thiefGot': 'Alle myntene tilbake, og flere til!',
    'ks.stones': 'To ønskesteiner: still deg på én', 'ks.bless.might': 'Store dunk', 'ks.bless.swift': 'Raske føtter', 'ks.bless.shield': 'Boblerustning', 'ks.bless.luck': 'Myntregn', 'ks.bless.storm': 'Putestorm',
    'ks.h.stone': 'Ønskestein', 'ks.h.jar': 'Krukke', 'ks.h.crack': 'Sprukken vegg', 'ks.h.grumpy': 'Gretten kiste (den knurrer)',
    'ks.grumpy': 'Kisten var full av grumlinger!', 'ks.grumpyWave': 'Gretten kiste: bølge {n} av {of}', 'ks.grumpyDone': 'Kisten gir fra seg skatten!',
    'ks.secret': 'Et hemmelig skap!',
  },
});

export const BLESS_TIME = 45, THIEF_TIME = 24, WAVES = 3;
export const BLESSINGS = { might: 0xff5d73, swift: 0x3ddc97, shield: 0x8fd8ff, luck: 0xffc93c, storm: 0xb07cff };
export const ACT_FOES = ['balloon', 'nurse', 'skater', 'dreamer'];

// ---------------------------------------------------------------- the new grumbles

/** Stay about `far` away from the hero (the nurse). */
const keepAway = (g, near, far) => (near && near.d < far ? { x: g.x * 2 - near.e.x, z: g.z * 2 - near.e.z } : null);

Object.assign(TYPES, {
  balloon: {
    hp: 0.7, speed: 1.1, yawn: 0.12, xp: 1.2, color: 0x4fc3c7,
    walk(s, g, near) {
      if (near && near.d < 1.9 && g.actCd <= 0) {
        g.state = 'swell'; g.t = 0.95; g.vx = g.vz = 0;
        s.hazards.add({ shape: 'circle', x: g.x, z: g.z, r: 2.1, warn: 0.95, noHit: true, life: 0.2 });
        s.game.audio.play('trap');
      }
      return null;
    },
  },
  nurse: {
    hp: 1.3, speed: 0.95, yawn: 0.12, xp: 2, color: 0x58d68d,
    walk(s, g, near) {
      if (g.actCd <= 0) {
        let best = null, low = 0.98;
        for (const o of s.grumbles) if (o !== g && !o.dead && o.kind !== 'nurse' && o.kind !== 'thief' && Math.hypot(o.x - g.x, o.z - g.z) < 7 && o.hp / o.max < low) { low = o.hp / o.max; best = o; }
        g.actCd = best ? 2.6 : 0.5;
        if (best) { best.hp = Math.min(best.max, best.hp + best.max * (best.mods ? 0.15 : 0.4)); s.healBeam(g, best); }
      }
      return { goal: keepAway(g, near, 5) || (near && near.d < 8 ? null : undefined), k: 0.9 };
    },
  },
  skater: {
    hp: 1.4, speed: 1, yawn: 0.26, xp: 1.8, color: 0x7fd4ff,
    walk(s, g, near, dt) {
      if (g.skX === undefined) { const a = near ? Math.atan2(near.e.x - g.x, near.e.z - g.z) : g.yaw; g.skX = Math.sin(a); g.skZ = Math.cos(a); }
      const bx1 = !s.walkableAt(g.x + Math.sign(g.skX) * 0.85, g.z), bz1 = !s.walkableAt(g.x, g.z + Math.sign(g.skZ) * 0.85);
      if (bx1 || bz1) {
        if (bx1) g.skX *= -1;
        if (bz1) g.skZ *= -1;
        g.vx = g.skX * 3; g.vz = g.skZ * 3;
        // off the wall it takes aim again, now and then
        if (near && near.d < 9 && Math.random() < 0.5 && s.clearLine(g.x, g.z, near.e.x, near.e.z)) { g.skX = (near.e.x - g.x) / near.d; g.skZ = (near.e.z - g.z) / near.d; }
      }
      // and off the hero
      if (near && near.d < PR + GR + 0.25) { const dx = (g.x - near.e.x) / (near.d || 1), dz = (g.z - near.e.z) / (near.d || 1); if (dx * g.skX + dz * g.skZ < 0) { const a = Math.atan2(dx, dz) + (Math.random() - 0.5); g.skX = Math.sin(a); g.skZ = Math.cos(a); } }
      g.sudT = (g.sudT || 0) - dt;
      if (g.sudT <= 0) { g.sudT = 0.3; s.addSuds(g.x, g.z); }
      return { goal: { x: g.x + g.skX * 3, z: g.z + g.skZ * 3 }, k: 2.1 };
    },
  },
  dreamer: {
    hp: 1.8, speed: 0.9, yawn: 0.24, xp: 2.2, color: 0xb58cff,
    walk(s, g, near) {
      if (near && near.d < 7 && g.actCd <= 0) {
        // one dream at a time
        if (s.grumbles.some((o) => o.kind === 'echo' && !o.dead && o.of !== g)) g.actCd = 1.5; else { g.actCd = 7.5; s.dreamUp(g, near.e); }
      }
      return null;
    },
  },
  echo: { hp: 0.05, speed: 0.9, yawn: 0.12, xp: 0, color: 0xb58cff },
  thief: {
    hp: 4, speed: 2.05, yawn: 0, xp: 5, color: 0xffc93c,
    walk(s, g, near, dt) {
      g.hitCd = 1; // it never touches you
      g.runT = (g.runT ?? THIEF_TIME) - dt;
      // uphill on the hero's distance field; in a dead end it has to slip past you
      const c = s.tileC(g.x), r = s.tileR(g.z);
      if (!g.run || Math.hypot(g.run.x - g.x, g.run.z - g.z) < 0.5 || (g.reT = (g.reT || 0) - dt) <= 0) {
        g.reT = 0.7;
        let best = -1, to = null;
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const f = s.flowAt(c + dc, r + dr);
          const v = f + (g.lx === dc && g.lz === dr ? 0.5 : 0);
          if (f >= 0 && v > best) { best = v; to = [dc, dr]; }
        }
        if (to) { g.lx = to[0]; g.lz = to[1]; g.run = { x: s.cx(c + to[0]), z: s.cz(r + to[1]) }; }
      }
      return { goal: near && near.d < 13 ? g.run : null, k: g.hurry > 0 ? 1.25 : 1 };
    },
  },
});

Object.assign(LOOKS, {
  balloon(g) {
    const str = mesh(cyl('ksmString', 0.02, 0.02, 0.5, 5), toon(0xffffff), 0, 1.0, 0, false);
    const b = mesh(sph(0.34, 14, 10), toon(0xff6b6b, { emissive: 0x3a0c0c }), 0, 1.5, 0);
    b.scale.y = 1.15;
    g.add(str, b, mesh(cone('ksmKnot', 0.07, 0.1, 6), toon(0xd94a4a), 0, 1.1, 0, false), mesh(sph(0.07, 8, 6), toon(0xffffff), -0.12, 1.66, 0.25, false));
    g.userData.balloon = b;
  },
  nurse(g) {
    g.add(mesh(rbox('ksmCap', 0.5, 0.24, 0.3, 0.06), toon(0xffffff), 0, 0.95, 0));
    g.add(mesh(bx('ksmCrossA', 0.2, 0.07, 0.04), toon(0xff5d73), 0, 0.95, 0.17, false), mesh(bx('ksmCrossB', 0.07, 0.2, 0.04), toon(0xff5d73), 0, 0.95, 0.17, false));
  },
  skater(g) {
    for (const x of [-0.2, 0.2]) g.add(mesh(rbox('ksmSoap', 0.22, 0.12, 0.62, 0.05), toon(0xff9fd0), x, 0.07, 0, false));
    for (const [x, y, z, r] of [[-0.2, 0.92, 0, 0.17], [0.12, 0.98, 0.05, 0.2], [0, 0.95, -0.2, 0.15]]) g.add(mesh(sph(r, 10, 8), toon(0xffffff), x, y, z, false));
  },
  dreamer(g) {
    g.add(nightcap());
    const st = makeStar(COLORS.gold);
    st.scale.setScalar(0.32);
    st.position.y = 1.65;
    g.add(st);
    g.userData.star = st;
  },
  echo(g) { g.add(nightcap()); },
  thief(g) {
    g.add(mesh(bx('ksmMask', 0.62, 0.15, 0.1), toon(0x2b2340), 0, 0.6, 0.36, false));
    const sack = mesh(sph(0.38, 14, 10), toon(0xb07848), 0, 0.75, -0.42);
    g.add(sack, mesh(cyl('ksmSackN', 0.1, 0.16, 0.18, 10), toon(0x9a6a3a), 0, 1.12, -0.42, false), mesh(cyl('ksmSackC', 0.16, 0.16, 0.05, 14), toon(COLORS.gold, { emissive: 0x4a3000 }), 0, 0.78, -0.8, false).rotateX(Math.PI / 2));
  },
});

function nightcap() {
  const c = new THREE.Group();
  const m = mesh(cone('ksmNight', 0.28, 0.6, 10), toon(0x5a48c8), 0, 1.05, 0);
  m.rotation.z = -0.35;
  c.add(m, mesh(sph(0.1, 8, 6), toon(0xffffff), 0.14, 1.36, 0, false), mesh(cyl('ksmNightB', 0.3, 0.3, 0.1, 12), toon(0xffffff), -0.08, 0.82, 0, false));
  return c;
}

// ---------------------------------------------------------------- the looks of the acts

// top = what sits on the walls, floor = what lies about, mote = what floats in the air
const DRESS = {
  cellars: { top: 'patch', tops: [0xff9fb8, 0xffd27a, 0xa8d8ff, 0xc9b0f0, 0xb8e6c0], floor: 'feather', floors: [0xffffff, 0xfff0d8, 0xffe0ea], mote: 0xfff0d0, moteUp: 0.3 },
  forest: { top: 'leaf', tops: [0x4f9a5a, 0x62b06a, 0x7cc47a, 0x458a55], floor: 'grass', floors: [0x5fae5f, 0x7cc46a, 0x94d27a], mote: 0xe8ff8a, moteUp: 0.6 },
  grotto: { top: 'foam', tops: [0xffffff, 0xe6f7ff, 0xcfeeff], floor: 'pool', floors: [0x9fdcf4, 0xb8e8fa, 0x86cdec], mote: 0xe6faff, moteUp: 1.6 },
  dream: { top: 'cloud', tops: [0xffffff, 0xf0e6ff, 0xe0d0ff], floor: 'spark', floors: [0xffe27a, 0xffffff, 0xc9a8ff], mote: 0xffe9a0, moteUp: 0.5 },
  deep: { top: 'crystal', tops: [0xb07cff, 0x7a5cff, 0xff7ac8], floor: 'spark', floors: [0xb07cff, 0xff7ac8, 0x7a5cff], mote: 0xd0a8ff, moteUp: 0.9 },
};
const TRAP_COLOR = { cellars: 0xff8fa8, forest: 0x9be36a, grotto: 0xbfeaff, dream: 0xffe27a, deep: 0xc07cff };

const leafGeo = () => sharedGeo('ksmBlob', () => new THREE.IcosahedronGeometry(0.5, 1));
const TOP_GEO = {
  patch: () => rbox('ksmPatch', 1.5, 0.22, 1.5, 0.1), leaf: leafGeo, foam: () => sph(0.5, 10, 8), cloud: () => sph(0.5, 10, 8),
  crystal: () => sharedGeo('ksmCrystal', () => new THREE.ConeGeometry(0.28, 1, 5)),
};
const FLOOR_GEO = {
  feather: () => sharedGeo('ksmFeather', () => { const g = new THREE.CircleGeometry(0.2, 8); g.scale(0.35, 1.3, 1); g.rotateX(-Math.PI / 2); return g; }),
  grass: () => sharedGeo('ksmGrass', () => new THREE.ConeGeometry(0.07, 0.34, 4)),
  pool: () => sharedGeo('ksmPool', () => { const g = new THREE.CircleGeometry(0.75, 18); g.scale(1, 0.75, 1); g.rotateX(-Math.PI / 2); return g; }),
  spark: () => sharedGeo('ksmSpark', () => { const g = new THREE.CircleGeometry(0.13, 4); g.rotateX(-Math.PI / 2); return g; }),
};

// ---------------------------------------------------------------- the scene's methods

const FOUR = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export const KeepMore = {
  /** Which look this floor has. */
  dressKey() { return isDeep(this.g) ? 'deep' : ['cellars', 'forest', 'grotto', 'dream'][actOf(this.g)]; },

  /** keep/foes.js asks this which kind comes next (sleeping groups and nests). */
  rollKind(depth) {
    const first = this.g < 1; // the very first floor only has the plain ones
    const many = (k) => this.grumbles.filter((g) => g.kind === k && !g.dead).length >= 3;
    if (!first && Math.random() < 0.24) {
      const act = isDeep(this.g) ? 3 : actOf(this.g);
      // mostly the act's own; the ones from earlier acts still turn up
      const k = !isDeep(this.g) && Math.random() < 0.7 ? ACT_FOES[act] : ACT_FOES[Math.floor(Math.random() * (act + 1))];
      if ((k !== 'nurse' && k !== 'dreamer') || !many(k)) return k; // (a few of these go a long way)
    }
    return pickKind(depth);
  },

  buildFloor(g, seed) {
    this.more = null;
    WorldMixin.buildFloor.call(this, g, seed);
    this.placeMore();
    this.dressFloor();
  },

  /** Before the walls are built: a small closet behind a wall of some room (3 x 2 tiles). */
  carveSecret(marks) {
    this.more = { jars: [], stones: [], traps: [], suds: [], beams: [], secret: null, trial: null, labels: [] };
    const R = this.more.R = rng(this.floorSeed ^ 0x3c6ef372);
    if (this.g < 1 || R() > 0.75) return;
    const near = new Set(marks.map(([, c, r]) => `${c},${r}`));
    const spots = [];
    for (let r = 1; r < this.H - 1; r++) {
      for (let c = 1; c < this.W - 1; c++) {
        if (this.cell(c, r) !== 1) continue;
        for (const [dc, dr] of FOUR) {
          // (dc, dr) points into the rock; on the other side a room's open floor, 3 wide
          const px = dr ? 1 : 0, pz = dc ? 1 : 0;
          let ok = !this.inArenaTile(c, r) && !near.has(`${c - dc},${r - dr}`);
          for (let w = -1; w <= 1 && ok; w++) for (let d = 1; d <= 2; d++) if (this.cell(c - dc * d + px * w, r - dr * d + pz * w) !== 2) ok = false;
          for (let w = -2; w <= 2 && ok; w++) for (let d = 0; d <= 3; d++) {
            const cc = c + dc * d + px * w, rr = r + dr * d + pz * w;
            if (cc < 0 || rr < 0 || cc >= this.W || rr >= this.H || this.cell(cc, rr) > 1) { ok = false; break; }
          }
          if (ok) spots.push([c, r, dc, dr, px, pz]);
        }
      }
    }
    if (!spots.length) return;
    const [c, r, dc, dr, px, pz] = spots[Math.floor(R() * spots.length)];
    const set = (cc, rr, v) => { this.cells[rr * this.W + cc] = v; };
    for (let w = -2; w <= 2; w++) for (let d = 0; d <= 3; d++) set(c + dc * d + px * w, r + dr * d + pz * w, Math.abs(w) < 2 && d > 0 && d < 3 ? 2 : 1);
    set(c, r, 2); // (floor under the cracked wall; it becomes a shut door once the wooden gates are up)
    const door = { tiles: [[c, r]], meshes: [], open: false, sink: 0, lean: 0, secret: true };
    this.more.secret = { c, r, x: this.cx(c), z: this.cz(r), hp: 3, door, wob: 0, in: { x: this.cx(c + dc * 1.5), z: this.cz(r + dr * 1.5) } };
  },

  /** The cracked wall goes up (after the gates, before the banners and props). */
  shutSecret() {
    const s = this.more?.secret;
    if (!s) return;
    this.cells[s.r * this.W + s.c] = 3;
    this.doorAt.set(s.r * this.W + s.c, s.door);
    const g = new THREE.Group();
    g.position.set(s.x, 0, s.z);
    g.add(mesh(rbox('wall', CELL, WALL_H, CELL, 0.07), toon(this.theme.wall), 0, WALL_H / 2 - 0.05, 0));
    const ink = toon(new THREE.Color(this.theme.wall).multiplyScalar(0.45).getHex());
    // zigzag cracks on the top and all four sides
    for (let side = 0; side < 5; side++) {
      const f = new THREE.Group();
      if (side < 4) { f.rotation.y = side * Math.PI / 2; } else { f.rotation.x = -Math.PI / 2; f.position.y = WALL_H - 0.75 - 0.32; }
      for (const [x, y, rot, l] of [[-0.25, 1.2, 0.5, 0.5], [0, 0.9, -0.6, 0.55], [-0.12, 0.55, 0.55, 0.5], [0.3, 0.8, 1.2, 0.4]]) {
        const k = mesh(bx('ksmCrack', 0.09, 1, 0.05), ink, x, y - (side === 4 ? 0.75 : 0), CELL / 2 + 0.005 - (side === 4 ? CELL / 2 - 1.02 : 0), false);
        k.scale.y = l; k.rotation.z = rot;
        f.add(k);
      }
      g.add(f);
    }
    this.level.add(g);
    s.g = g;
  },

  /** Free spots in the middle of rooms: floor all around, away from marks, the start, and the stairs. */
  openSpots(R) {
    const out = [];
    const far = [this.start, this.stairs, ...this.nests, ...this.chests, ...this.items].filter(Boolean);
    for (let r = 2; r < this.H - 2; r++) {
      for (let c = 2; c < this.W - 2; c++) {
        if (this.inArenaTile(c, r)) continue;
        let ok = true;
        for (let dr = -1; dr <= 1 && ok; dr++) for (let dc = -1; dc <= 1; dc++) if (this.cell(c + dc, r + dr) !== 2) { ok = false; break; }
        if (!ok) continue;
        const x = this.cx(c), z = this.cz(r);
        if (far.some((o) => Math.hypot(o.x - x, o.z - z) < 4)) continue;
        out.push({ x, z });
      }
    }
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  },

  placeMore() {
    const m = this.more, R = m.R, g = this.g;
    const spots = this.openSpots(R);
    const taken = [];
    const take = (gap) => {
      const i = spots.findIndex((s) => taken.every((o) => Math.hypot(o.x - s.x, o.z - s.z) >= gap));
      if (i < 0) return null;
      const s = spots.splice(i, 1)[0];
      taken.push(s);
      return s;
    };
    const boss = !!this.floorDef.boss;
    // two wishing stones: on the first floor of each act, and on most others
    if ((g % ACT_FLOORS === 0 || R() < 0.65)) { const s = take(5); if (s) this.makeStones(s.x, s.z, R); }
    // a grumpy chest: the second floor of each act, and now and then below
    if (!boss && (g % ACT_FLOORS === 1 || (g > 2 && R() < 0.35))) { const s = take(6); if (s) this.makeGrumpy(s.x, s.z); }
    // the act's trap
    if (g > 0) for (let i = 0; i < 2 + Math.floor(R() * 2) + (isDeep(g) ? 1 : 0); i++) { const s = take(5); if (s) this.makeTrap(s.x, s.z, R); }
    // the thief
    if (!boss && g > 0 && R() < 0.35) { const s = take(5); if (s) this.makeThief(s.x, s.z); }
    // jars along the walls, in little groups
    let left = 9 + Math.floor(R() * 5);
    const cells = [];
    for (let r = 1; r < this.H - 1; r++) for (let c = 1; c < this.W - 1; c++) {
      if (this.cell(c, r) !== 2 || this.inArenaTile(c, r) || this.cell(c, r - 1) !== 1 || this.cell(c, r + 1) !== 2) continue;
      if (this.cell(c - 1, r) !== 2 || this.cell(c + 1, r) !== 2) continue;
      if (m.secret && Math.hypot(this.cx(c) - m.secret.in.x, this.cz(r) - m.secret.in.z) < 3.2) continue; // not in the closet
      cells.push([this.cx(c), this.cz(r)]);
    }
    while (left > 0 && cells.length) {
      const [x, z] = cells.splice(Math.floor(R() * cells.length), 1)[0];
      if ([this.start, this.stairs, ...this.chests].some((o) => o && Math.hypot(o.x - x, o.z - z) < 2.6)) continue;
      const n = Math.min(left, 1 + Math.floor(R() * 3));
      for (let i = 0; i < n; i++) this.makeJar(x + (i - (n - 1) / 2) * 0.72, z - 0.5 + (i % 2) * 0.12, R);
      left -= n;
    }
    // what is in the closet
    const s = m.secret;
    if (s) {
      for (let i = 0; i < 8; i++) this.spawnItem('coin', s.in.x + (R() - 0.5) * 2, s.in.z + (R() - 0.5) * 1.4);
      this.spawnItem('potion', s.in.x - 0.5, s.in.z);
      const rar = this.items.length;
      this.dropLoot(s.in.x + 0.4, s.in.z, 'chest', 1, 1);
      for (const it of this.items.slice(rar)) { it.vx = it.vz = 0; it.hush = true; }
    }
  },

  // ---------------------------------------------------------------- the things

  makeStones(x, z, R) {
    const ids = Object.keys(BLESSINGS);
    const a = ids.splice(Math.floor(R() * ids.length), 1)[0], b = ids[Math.floor(R() * ids.length)];
    [a, b].forEach((id, i) => {
      const g = new THREE.Group();
      const sx = x + (i ? 1.45 : -1.45);
      g.position.set(sx, 0, z);
      const col = BLESSINGS[id];
      g.add(mesh(cyl('ksmStoneA', 0.95, 1.05, 0.16, 20), toon(0x9a90b8), 0, 0.08, 0), mesh(cyl('ksmStoneB', 0.72, 0.72, 0.06, 20), toon(col, { emissive: new THREE.Color(col).multiplyScalar(0.35).getHex() }), 0, 0.18, 0, false));
      const icon = blessIcon(id, col);
      icon.position.y = 1.35;
      icon.scale.setScalar(1.45);
      g.add(icon);
      const beam = mesh(sharedGeo('ksmBeam', () => new THREE.CylinderGeometry(0.62, 0.72, 2.6, 18, 1, true)), fadeMat(col, 0.2), 0, 1.4, 0, false);
      g.add(beam);
      this.level.add(g);
      const label = this.game.ui.label('label');
      label.style.fontSize = 'clamp(11px, 1vw, 16px)';
      label.style.webkitTextStroke = '0.22em #2b2340';
      label.style.color = `#${new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.35).getHexString()}`;
      label.textContent = t(`ks.bless.${id}`);
      this.more.labels.push(label);
      this.more.stones.push({ x: sx, z, id, g, icon, beam, label, lean: 0, used: false });
    });
  },

  takeStone(st) {
    const e = this.hero;
    for (const o of this.more.stones) { o.used = true; o.label.style.display = 'none'; o.beam.visible = false; if (o !== st) o.icon.visible = false; }
    e.bless = { id: st.id, t: BLESS_TIME, tick: 0 };
    if (st.id === 'shield') { e.shieldHp = Math.max(e.shieldHp, e.st.maxHp * 0.6); e.shieldT = BLESS_TIME; }
    this.game.audio.play('fanfare');
    this.floater(t(`ks.bless.${st.id}`), new THREE.Vector3(e.x, 2.5, e.z), '#ffd23f', 1.4, true);
    this.addFx('ring', st.x, st.z, { color: BLESSINGS[st.id], from: 0.5, to: 3.4, life: 0.6 });
    this.confetti.burst(new THREE.Vector3(st.x, 1, st.z), BLESSINGS[st.id], { count: 26, speed: 5, up: 5, life: 0.9, size: 0.14 });
  },

  makeGrumpy(x, z) {
    this.makeChest(x, z);
    const c = this.chests[this.chests.length - 1];
    c.grumpy = true;
    // two eyes and a frown on the front
    for (const s of [-1, 1]) {
      c.g.add(mesh(sph(0.1, 10, 8), toon(0xfff1a8, { emissive: 0x887000 }), s * 0.3, 0.42, 0.42, false), mesh(sph(0.045, 8, 6), toon(0x2b2340), s * 0.28, 0.41, 0.51, false));
      const brow = mesh(bx('ksmBrow', 0.26, 0.06, 0.06), toon(0x2b2340), s * 0.3, 0.56, 0.45, false);
      brow.rotation.z = s * 0.45;
      c.g.add(brow);
    }
    const ring = mesh(sharedGeo('ksmGrumpyRing', () => new THREE.RingGeometry(1.05, 1.25, 32)), basic(0xff5d73, { transparent: true, opacity: 0.6, depthWrite: false }), 0, 0.05, 0, false);
    ring.rotation.x = -Math.PI / 2;
    c.g.add(ring);
    c.ring = ring;
  },

  openChest(chest) {
    if (!chest.grumpy) { WorldMixin.openChest.call(this, chest); return; }
    chest.open = true;
    chest.ring.visible = false;
    this.more.trial = { chest, wave: 0, foes: [], t: 0.4 };
    this.game.audio.play('trap');
    this.game.ui.toast(t('ks.grumpy'), 2200);
  },

  updateTrial(dt) {
    const tr = this.more.trial;
    if (!tr) return;
    tr.t -= dt;
    if (tr.t > 0 || tr.foes.some((g) => !g.dead)) return;
    const { x, z } = tr.chest;
    if (tr.wave >= WAVES) {
      this.more.trial = null;
      this.game.audio.play('fanfare');
      this.floater(t('ks.grumpyDone'), new THREE.Vector3(x, 2.4, z), '#ffd23f', 1.8, true);
      this.confetti.burst(new THREE.Vector3(x, 1, z), COLORS.gold, { count: 50, speed: 7, up: 6, life: 1.2, size: 0.16 });
      for (let i = 0; i < 12; i++) this.spawnItem('coin', x, z + 1, true);
      this.spawnItem('potion', x, z + 1, true);
      this.dropLoot(x, z + 1, 'champ', 2, 1);
      this.gainXp(20, x, z);
      return;
    }
    tr.wave++;
    tr.t = 0.6;
    const n = 2 + tr.wave + (this.g > 5 ? 1 : 0);
    tr.foes = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + tr.wave;
      let px = x + Math.sin(a) * 2.4, pz = z + Math.cos(a) * 2.4;
      if (!this.walkableAt(px, pz)) { px = x + Math.sin(a) * 1.4; pz = z + Math.cos(a) * 1.4; }
      if (!this.walkableAt(px, pz)) { px = x; pz = z + 1.3; }
      tr.foes.push(this.spawnGrumble(px, pz, null, this.rollKind(this.floorIndex)));
    }
    this.game.audio.play('boing');
    this.addFx('ring', x, z, { color: 0xff5d73, from: 0.6, to: 3, life: 0.5 });
  },

  makeTrap(x, z, R) {
    const key = this.dressKey(), col = TRAP_COLOR[key];
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const rim = mesh(sharedGeo('ksmTrapRim', () => new THREE.TorusGeometry(0.62, 0.1, 8, 24)), toon(0x6b6380), 0, 0.05, 0, false);
    rim.rotation.x = Math.PI / 2;
    g.add(rim);
    let top;
    if (key === 'cellars') top = mesh(rbox('ksmSpring', 0.85, 0.22, 0.85, 0.1), toon(col), 0, 0.14, 0);
    else if (key === 'forest') { top = mesh(sph(0.45, 14, 10), toon(col), 0, 0.2, 0); top.scale.y = 0.7; } else if (key === 'grotto') top = mesh(cyl('ksmVent', 0.4, 0.5, 0.16, 16), toon(0x4a7ea0), 0, 0.08, 0);
    else { top = makeStar(col); top.scale.setScalar(0.4); top.rotation.x = -Math.PI / 2; top.position.y = 0.12; }
    g.add(top);
    this.level.add(g);
    this.more.traps.push({ x, z, g, top, base: top.scale.clone(), key, t: 1 + R() * 2.5, k: 0 });
  },

  updateTraps(dt, active) {
    const e = this.hero;
    for (const tr of this.more.traps) {
      tr.k = Math.max(0, tr.k - dt * 3);
      const wind = tr.warn > 0 ? 1 - tr.warn : 0;
      tr.top.scale.copy(tr.base).multiplyScalar(1 + tr.k * 0.8 + wind * 0.15 * Math.sin(this.time * 40));
      if (!active) continue;
      if (tr.warn > 0) {
        tr.warn -= dt;
        if (tr.warn <= 0) this.fireTrap(tr);
        continue;
      }
      tr.t -= dt;
      if (tr.t > 0 || Math.hypot(tr.x - e.x, tr.z - e.z) > 11) continue;
      tr.t = 2.6;
      const h = this.hazards.add({ shape: 'circle', x: tr.x, z: tr.z, r: 1.75, warn: 1.1, yawn: 0.24, life: 0.25 });
      tr.warn = h.warn;
    }
  },

  fireTrap(tr) {
    tr.k = 1;
    const col = TRAP_COLOR[tr.key];
    if (Math.hypot(tr.x - this.hero.x, tr.z - this.hero.z) < 9) this.game.audio.play(tr.key === 'grotto' ? 'whoosh' : 'boing');
    this.puffs.burst(new THREE.Vector3(tr.x, 0.4, tr.z), col, { count: 12, size: 0.4, life: 0.7, speed: 3, up: 5 });
    for (const g of [...this.grumbles]) if (!g.dead && g.kind !== 'thief' && Math.hypot(g.x - tr.x, g.z - tr.z) < 1.75 + GR * g.size) this.hitGrumble(g, foeHpAt(this.D) * 0.9, this.hero, (g.x - tr.x) * 5, (g.z - tr.z) * 5, null);
  },

  makeThief(x, z) {
    const g = this.spawnGrumble(x, z, null, 'thief', null, { idle: true });
    g.label = this.game.ui.label('label');
    g.label.style.fontSize = 'clamp(10px, .9vw, 14px)';
    g.label.style.webkitTextStroke = '0.22em #2b2340';
    g.label.style.color = '#ffd23f';
    g.name = t('ks.foe.thief');
    return g;
  },

  makeJar(x, z, R) {
    const col = [0xe07a5f, 0x81b2c9, 0xf2cc8f, 0x9bc49a, 0xc79bd2][Math.floor(R() * 5)];
    const g = new THREE.Group();
    const s = 0.85 + R() * 0.35;
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    const body = mesh(sph(0.3, 14, 10), toon(col), 0, 0.3, 0);
    g.add(body, mesh(cyl('ksmJarN', 0.15, 0.2, 0.18, 12), toon(col), 0, 0.6, 0), mesh(cyl('ksmJarL', 0.21, 0.21, 0.06, 12), toon(0xfff3dc), 0, 0.7, 0, false), mesh(cyl('ksmJarB', 0.305, 0.305, 0.07, 14), toon(0xfff3dc), 0, 0.32, 0, false));
    this.level.add(g);
    this.more.jars.push({ x, z, g, r: 0.32 * s, col });
  },

  breakJar(j) {
    if (j.done) return;
    j.done = true;
    this.level.remove(j.g);
    const at = new THREE.Vector3(j.x, 0.5, j.z);
    this.confetti.burst(at, j.col, { count: 12, speed: 4, up: 3, life: 0.6, size: 0.14 });
    this.game.audio.play('break');
    const x = Math.random();
    if (x < 0.55) this.spawnItem('coin', j.x, j.z + 0.3, true);
    else if (x < 0.63) this.spawnItem('potion', j.x, j.z + 0.3, true);
    else if (x < 0.65) this.spawnItem('scroll', j.x, j.z + 0.3, true);
  },

  hitCrack() {
    const s = this.more.secret;
    if (!s || s.door.open || this.time < (s.cd || 0)) return;
    s.cd = this.time + 0.18;
    s.hp--;
    s.wob = 1;
    this.game.audio.play('thud');
    this.puffs.burst(new THREE.Vector3(s.x, 1, s.z), 0xffffff, { count: 8, size: 0.4, life: 0.6, speed: 3 });
    if (s.hp > 0) return;
    s.door.open = true;
    this.level.remove(s.g);
    this.game.audio.play('fanfare');
    this.game.ui.toast(t('ks.secret'), 2200);
    this.confetti.burst(new THREE.Vector3(s.x, 1, s.z), this.theme.wall, { count: 40, speed: 6, up: 4, life: 1, size: 0.24 });
    this.updateFlow();
  },

  // ---------------------------------------------------------------- hits land on the new things too

  swing(e, rad, half, dmg, push) {
    KeepScene.prototype.swing.call(this, e, rad, half, dmg, push);
    if (!this.more) return;
    for (const j of this.more.jars) if (!j.done && this.inArc(e, j.x, j.z, rad + j.r, half)) this.breakJar(j);
    const s = this.more.secret;
    if (s && !s.door.open && this.inArc(e, s.x, s.z, rad + 0.9, half)) this.hitCrack();
  },

  hitArea(x, z, r, dmg, by, onHit) {
    this.areaHit(x, z, r, dmg, by, onHit);
    if (!this.more) return;
    for (const j of this.more.jars) if (!j.done && Math.hypot(j.x - x, j.z - z) < r + j.r) this.breakJar(j);
    const s = this.more.secret;
    if (s && !s.door.open && Math.hypot(s.x - x, s.z - z) < r + 1) this.hitCrack();
  },

  updateShots(dt) {
    if (this.more) {
      const s = this.more.secret;
      for (const sh of this.shots) {
        for (const j of this.more.jars) if (!j.done && Math.hypot(j.x - sh.x, j.z - sh.z) < j.r + 0.3) this.breakJar(j);
        if (s && !s.door.open) {
          const nx = sh.x + sh.vx * dt, nz = sh.z + sh.vz * dt;
          if (Math.max(Math.abs(nx - s.x), Math.abs(nz - s.z)) < CELL / 2 + 0.05) this.hitCrack();
        }
      }
    }
    KeepScene.prototype.updateShots.call(this, dt);
  },

  hitGrumble(g, dmg, by, kx = 0, kz = 0, from = null) {
    const hit = WorldMixin.hitGrumble.call(this, g, dmg, by, kx, kz, from);
    if (!hit || g.dead) return hit;
    if (g.kind === 'skater' && g.state === 'walk') { g.state = 'dizzy'; g.t = 0.9; g.skX = undefined; }
    if (g.kind === 'thief' && this.time > (g.coinT || 0)) { g.coinT = this.time + 0.25; this.spawnItem('coin', g.x, g.z, true); this.spawnItem('coin', g.x, g.z, true); }
    return hit;
  },

  fluffGrumble(g, by) {
    if (g.dead) return;
    if (g.kind === 'echo') { FoeMixin.fluffGrumble.call(this, g, undefined); return; } // only a dream: nothing to find
    WorldMixin.fluffGrumble.call(this, g, by);
    if (by === undefined) return;
    if (g.kind === 'balloon') { const lv = this.level; this.later(0.1, () => { if (this.level === lv) this.popBalloon(g.x, g.z); }); }
    if (g.kind === 'dreamer') for (const o of [...this.grumbles]) if (o.of === g && !o.dead) this.fluffGrumble(o);
    if (g.kind === 'thief') {
      for (let i = 0; i < 14; i++) this.spawnItem('coin', g.x, g.z, true);
      this.dropLoot(g.x, g.z, 'champ', 1, 1);
      this.floater(t('ks.thiefGot'), new THREE.Vector3(g.x, 2.4, g.z), '#ffd23f', 1.6, true);
      this.game.audio.play('fanfare');
    }
    if (this.hero.bless?.id === 'luck') for (let i = 0; i < 3; i++) this.spawnItem('coin', g.x, g.z, true);
  },

  /** A balloon pops: every grumble close by gets a big bonk (and other balloons pop in turn). */
  popBalloon(x, z) {
    this.game.audio.play('pop');
    this.addFx('ring', x, z, { color: 0xff6b6b, from: 0.4, to: 2.6, life: 0.35 });
    this.confetti.burst(new THREE.Vector3(x, 1, z), 0, { count: 26, speed: 7, up: 3, colors: [0xff6b6b, 0xffffff, COLORS.gold], life: 0.8, size: 0.15 });
    for (const o of [...this.grumbles]) {
      const d = Math.hypot(o.x - x, o.z - z);
      if (!o.dead && d < 2.6) this.hitGrumble(o, foeHpAt(this.D) * 1.3, this.hero, (o.x - x) / (d || 1) * 8, (o.z - z) / (d || 1) * 8, null);
    }
    for (const j of this.more?.jars || []) if (!j.done && Math.hypot(j.x - x, j.z - z) < 2.6) this.breakJar(j);
  },

  /** The dreamer: a puff, and there are three of it, around the hero. */
  dreamUp(g, e) {
    for (const o of [...this.grumbles]) if (o.of === g && !o.dead) this.fluffGrumble(o);
    const a0 = Math.random() * Math.PI * 2;
    const at = (i) => { const a = a0 + i * Math.PI * 2 / 3; return { x: e.x + Math.sin(a) * 3.2, z: e.z + Math.cos(a) * 3.2 }; };
    const ok = (p) => this.walkableAt(p.x, p.z) && this.clearLine(e.x, e.z, p.x, p.z);
    const puff = (x, z) => this.puffs.burst(new THREE.Vector3(x, 0.7, z), 0xd8c4ff, { count: 8, size: 0.45, life: 0.5, speed: 2 });
    const p0 = at(0);
    puff(g.x, g.z);
    if (ok(p0)) { g.x = p0.x; g.z = p0.z; puff(g.x, g.z); }
    for (const i of [1, 2]) {
      const p = at(i);
      if (!ok(p)) continue;
      const o = this.spawnGrumble(p.x, p.z, null, 'echo');
      o.of = g;
    }
    this.game.audio.play('whoosh');
  },

  healBeam(a, b) {
    const L = Math.hypot(b.x - a.x, b.z - a.z);
    const mat = fadeMat(0x6bff9e, 0.8);
    const m = new THREE.Mesh(sharedGeo('ksmHeal', () => new THREE.BoxGeometry(0.12, 0.05, 1)), mat);
    m.position.set((a.x + b.x) / 2, 0.8, (a.z + b.z) / 2);
    m.scale.z = L;
    m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
    this.level.add(m);
    this.more.beams.push({ m, mat, t: 0.5 });
    this.puffs.burst(new THREE.Vector3(b.x, 1.2, b.z), 0x6bff9e, { count: 6, size: 0.25, life: 0.6, speed: 1, up: 2 });
    this.game.audio.play('bubble');
  },

  addSuds(x, z) {
    if (this.more.suds.length > 60) return;
    const mat = fadeMat(0xffffff, 0.55);
    const m = new THREE.Mesh(sharedGeo('ksPuddle', () => new THREE.CircleGeometry(1, 20)), mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.045, z);
    m.scale.setScalar(0.6);
    this.level.add(m);
    this.more.suds.push({ x, z, m, mat, t: 3 });
  },

  // ---------------------------------------------------------------- blessings and the ground change the hero

  rollDmg(e, k) {
    return this.baseRollDmg(e, k) * (e.bless?.id === 'might' ? 1.5 : 1);
  },

  /** Walking speed: a blessing makes it faster, suds slower (keepsolo.js asks). */
  walkK() {
    const e = this.hero;
    if (this.kind !== 'dungeon') return 1;
    return (e.bless?.id === 'swift' ? 1.35 : 1) * (this.inSuds ? 0.6 : 1);
  },

  updateBless(dt, active) {
    const e = this.hero, b = e.bless;
    if (!b || !active) return;
    b.t -= dt;
    if (b.id === 'storm') {
      b.tick -= dt;
      if (b.tick <= 0) {
        const n = this.grumbles.filter((g) => !g.dead && g.state !== 'idle' && Math.hypot(g.x - e.x, g.z - e.z) < 7).sort((p, q) => Math.hypot(p.x - e.x, p.z - e.z) - Math.hypot(q.x - e.x, q.z - e.z))[0];
        b.tick = n ? 1.1 : 0.3;
        if (n) {
          this.puffs.burst(new THREE.Vector3(n.x, 1.4, n.z), 0xd8c4ff, { count: 8, size: 0.4, life: 0.5, speed: 3 });
          this.addFx('ring', n.x, n.z, { color: 0xb07cff, from: 0.3, to: 1.3, life: 0.3 });
          this.hitGrumble(n, this.rollDmg(e, 0.9), e, 0, 0, null);
          this.game.audio.play('zap');
        }
      }
    }
    if (Math.random() < dt * 9) this.puffs.burst(new THREE.Vector3(e.x + (Math.random() - 0.5) * 0.8, 0.3, e.z + (Math.random() - 0.5) * 0.8), BLESSINGS[b.id], { count: 1, size: 0.18, life: 0.6, speed: 0.3, up: 2.4 });
    if (b.t <= 0) e.bless = null;
  },

  /** A pill in the top line: the blessing's time, or the grumpy chest's wave. */
  morePills() {
    let s = '';
    if (this.kind !== 'dungeon' || !this.more) return s;
    const b = this.hero.bless, tr = this.more.trial;
    if (tr?.wave) s += `<div class="pill">${esc(t('ks.grumpyWave', { n: tr.wave, of: WAVES }))}</div>`;
    if (b) s += `<div class="pill" style="color:#${new THREE.Color(BLESSINGS[b.id]).multiplyScalar(0.7).getHexString()}"><b>${esc(t(`ks.bless.${b.id}`))}</b> ${Math.ceil(b.t)}</div>`;
    return s;
  },

  // ---------------------------------------------------------------- the mouse

  moreHover(gp, take) {
    const m = this.more;
    if (!m) return;
    for (const j of m.jars) if (!j.done && Math.hypot(j.x - gp.x, j.z - gp.z) < 0.7) take({ kind: 'jar', ref: j, x: j.x, z: j.z }, 0.6);
    for (const s of m.stones) if (!s.used && Math.hypot(s.x - gp.x, s.z - gp.z) < 1.2) take({ kind: 'stone', ref: s, x: s.x, z: s.z }, 0.6);
    const s = m.secret;
    if (s && !s.door.open && Math.max(Math.abs(s.x - gp.x), Math.abs(s.z - gp.z)) < 1.2) take({ kind: 'crack', ref: s, x: s.x, z: s.z }, 0.55);
  },

  // ---------------------------------------------------------------- every frame

  updateMore(dt, active) {
    const m = this.more, e = this.hero;
    if (!m) return;
    // the first time each new kind is awake and near: one line about it
    for (const g of this.grumbles) {
      if (g.dead) continue;
      if (g.state === 'swell') {
        g.t -= dt;
        if (g.t <= 0) {
          if (e.state === 'walk' && Math.hypot(e.x - g.x, e.z - g.z) < 2.1 + PR * 0.5) this.addYawn(e, 0.42);
          FoeMixin.fluffGrumble.call(this, g, undefined);
          this.popBalloon(g.x, g.z);
          continue;
        }
      }
      const u = g.g.userData;
      if (u.balloon) { const k = g.state === 'swell' ? 1 + (0.95 - g.t) * 1.1 : 1 + Math.sin(this.time * 4 + g.phase) * 0.05; u.balloon.scale.set(k, k * 1.15, k); }
      if (u.star) { u.star.rotation.y += dt * 3; u.star.visible = g.state !== 'idle'; }
      if (g.kind === 'thief') {
        g.hurry = Math.max(0, (g.hurry || 0) - dt);
        if (g.flash > 0) g.hurry = 0.8;
        if (g.state !== 'idle' && Math.random() < dt * 6) this.puffs.burst(new THREE.Vector3(g.x, 0.3, g.z), COLORS.gold, { count: 1, size: 0.14, life: 0.6, speed: 0.6 });
        if (g.runT <= 0) {
          this.floater(t('ks.thiefGone'), new THREE.Vector3(g.x, 2, g.z), '#ffd23f', 1.4);
          FoeMixin.fluffGrumble.call(this, g, undefined);
          continue;
        }
      }
      if (LOOKS[g.kind] && g.kind !== 'echo' && g.state !== 'idle' && !this.hs.tips[`m_${g.kind}`] && this.toastCd <= 0 && Math.hypot(g.x - e.x, g.z - e.z) < 8) {
        this.hs.tips[`m_${g.kind}`] = true;
        this.toastCd = 3;
        this.game.ui.toast(t(`ks.tip.${g.kind}`), 3400);
      }
    }
    this.updateTraps(dt, active);
    if (active) this.updateTrial(dt);
    this.updateBless(dt, active);
    // suds and beams fade away
    this.inSuds = false;
    for (const s of m.suds) {
      s.t -= dt;
      s.mat.opacity = 0.55 * Math.min(1, s.t);
      if (Math.hypot(s.x - e.x, s.z - e.z) < 0.75) this.inSuds = true;
      if (s.t <= 0) { this.level.remove(s.m); s.mat.dispose(); }
    }
    m.suds = m.suds.filter((s) => s.t > 0);
    for (const b of m.beams) { b.t -= dt; b.mat.opacity = Math.max(0, b.t * 1.6); if (b.t <= 0) { this.level.remove(b.m); b.mat.dispose(); } }
    m.beams = m.beams.filter((b) => b.t > 0);
    // jars are solid for the hero (rolling or rushing through smashes them)
    for (const j of m.jars) {
      if (j.done || e.state !== 'walk' || e.leapY > 0.3) continue;
      const dx = e.x - j.x, dz = e.z - j.z, d = Math.hypot(dx, dz), min = PR + j.r;
      if (d >= min) continue;
      if (e.rollT > 0 || e.rushT > 0) this.breakJar(j);
      else if (d > 0.001) { e.x += dx / d * (min - d); e.z += dz / d * (min - d); this.pushOut(e, PR); }
    }
    m.jars = m.jars.filter((j) => !j.done);
    // wishing stones
    for (const s of m.stones) {
      s.icon.rotation.y += dt * 1.6;
      s.icon.position.y = 1.35 + Math.sin(this.time * 2.4 + s.x) * 0.1;
      if (s.used) continue;
      const d = Math.hypot(e.x - s.x, e.z - s.z);
      s.beam.material.opacity = 0.16 + (d < 1 ? s.lean * 0.9 : 0) + Math.sin(this.time * 3) * 0.04;
      if (d < 9) this.game.ui.place(s.label, new THREE.Vector3(s.x, 2.15, s.z), this.camera); else s.label.style.display = 'none';
      if (active && d < 4 && !this.hs.tips.stones) { this.hs.tips.stones = true; this.game.ui.toast(t('ks.stones'), 2800); }
      s.lean = active && e.state === 'walk' && d < 0.9 ? s.lean + dt : 0;
      if (s.lean > 0.45) this.takeStone(s);
    }
    // the cracked wall shivers and glitters
    const s = m.secret;
    if (s && !s.door.open) {
      s.wob = Math.max(0, s.wob - dt * 4);
      s.g.position.x = s.x + Math.sin(this.time * 60) * 0.05 * s.wob;
      if (Math.random() < dt * 2.2 && Math.hypot(s.x - e.x, s.z - e.z) < 10) this.puffs.burst(new THREE.Vector3(s.x + (Math.random() - 0.5) * 1.6, 1.6, s.z + (Math.random() - 0.5) * 1.6), 0xffe27a, { count: 1, size: 0.16, life: 0.9, speed: 0.3, up: 1 });
    }
    for (const c of this.chests) if (c.grumpy && !c.open) { c.ring.material.opacity = 0.4 + 0.25 * Math.sin(this.time * 5); c.g.rotation.z = Math.sin(this.time * 34) * 0.03 * (Math.sin(this.time * 1.7) > 0.4 ? 1 : 0); }
    // the act's air
    const D = DRESS[this.dressKey()];
    if (Math.random() < dt * 5) this.puffs.burst(new THREE.Vector3(e.x + (Math.random() - 0.5) * 13, 0.3 + Math.random(), e.z + (Math.random() - 0.5) * 9), D.mote, { count: 1, size: 0.13, life: 2, speed: 0.25, up: D.moteUp });
  },

  // ---------------------------------------------------------------- the look

  dressFloor() {
    const D = DRESS[this.dressKey()], R = rng(this.floorSeed ^ 0x9e3779b9);
    const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), C = new THREE.Color();
    const build = (geo, mat, list, colors, shadow) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((o, i) => {
        im.setMatrixAt(i, M.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), S.set(o.sx, o.sy, o.sz)));
        im.setColorAt(i, C.set(colors[Math.floor(R() * colors.length)]));
      });
      im.computeBoundingSphere();
      im.castShadow = !!shadow; im.receiveShadow = true;
      im.userData.dress = true;
      this.level.add(im);
    };
    const tops = [];
    for (const [c, r] of this.wallTiles) {
      const x = this.cx(c), z = this.cz(r), y = WALL_H;
      const low = this.cell(c, r - 1) >= 2 ? 0.55 : 1; // a wall in front of a room stays low: never hide who stands behind it
      if (D.top === 'patch') { if (R() < 0.42) tops.push({ x, y: y + 0.1, z, ry: (R() - 0.5) * 0.3, sx: 0.95 + R() * 0.15, sy: 1 + R() * 0.8, sz: 0.95 + R() * 0.15 }); } else if (D.top === 'crystal') {
        if (R() < 0.45) for (let i = 0; i < 2; i++) tops.push({ x: x + (R() - 0.5) * 1.1, y: y + 0.3, z: z + (R() - 0.5) * 1.1, rx: (R() - 0.5) * 0.6, rz: (R() - 0.5) * 0.6, sx: 0.8, sy: (0.7 + R() * 0.5) * low, sz: 0.8 });
      } else {
        const n = D.top === 'leaf' ? 3 : 2;
        for (let i = 0; i < n; i++) { const s = ((D.top === 'foam' ? 0.7 : 1.1) + R() * 0.7) * low; tops.push({ x: x + (R() - 0.5) * 1.3, y: y + 0.02, z: z + (R() - 0.5) * 1.2, ry: R() * 6, sx: s, sy: s * 0.55, sz: s }); }
      }
    }
    build(TOP_GEO[D.top](), toon(0xffffff), tops, D.tops, true);
    const lies = [];
    for (let r = 0; r < this.H; r++) for (let c = 0; c < this.W; c++) {
      if (this.cell(c, r) !== 2) continue;
      const x = this.cx(c), z = this.cz(r);
      if (D.floor === 'grass') { if (R() < 0.3) { const n = 3 + Math.floor(R() * 3), ox = (R() - 0.5) * 1.3, oz = (R() - 0.5) * 1.3; for (let i = 0; i < n; i++) lies.push({ x: x + ox + (R() - 0.5) * 0.4, y: 0.14, z: z + oz + (R() - 0.5) * 0.3, rz: (R() - 0.5) * 0.6, sx: 1, sy: 0.7 + R() * 0.7, sz: 1 }); } } else if (D.floor === 'pool') {
        if (R() < 0.13) { const s = 0.7 + R() * 0.7; lies.push({ x: x + (R() - 0.5) * 0.8, y: 0.012 + R() * 0.006, z: z + (R() - 0.5) * 0.8, ry: R() * 6, sx: s, sy: 1, sz: s }); }
      } else if (R() < 0.28) lies.push({ x: x + (R() - 0.5) * 1.6, y: 0.014 + R() * 0.006, z: z + (R() - 0.5) * 1.6, ry: R() * 6, sx: 0.8 + R() * 0.6, sy: 1, sz: 0.8 + R() * 0.6 });
    }
    build(FLOOR_GEO[D.floor](), toon(0xffffff), lies, D.floors, false);
    // flowers in the forest's hedges
    if (D.top === 'leaf') build(sph(0.12, 8, 6), toon(0xffffff), tops.filter((_, i) => i % 7 === 0).map((o) => ({ ...o, y: o.y + 0.3, sx: 1, sy: 0.8, sz: 1 })), [0xffffff, 0xffd23f, 0xff9fb8], false);
  },
};

/** What a wishing stone gives, as a small floating shape. */
function blessIcon(id, col) {
  const g = new THREE.Group(), m = toon(col, { emissive: new THREE.Color(col).multiplyScalar(0.3).getHex() }), w = toon(0xffffff);
  if (id === 'might') { g.add(mesh(rbox('ksmIcoPil', 0.6, 0.42, 0.24, 0.1), m, 0, 0.12, 0), mesh(cyl('ksmIcoH', 0.05, 0.05, 0.4, 8), w, 0, -0.26, 0)); } else if (id === 'swift') {
    for (const x of [-0.18, 0.12]) { const c = mesh(cone('ksmIcoC', 0.2, 0.4, 3), m, x, 0, 0); c.rotation.z = -Math.PI / 2; g.add(c); }
  } else if (id === 'shield') g.add(mesh(sph(0.34, 16, 12), toon(col, { transparent: true, opacity: 0.6 }), 0, 0, 0), mesh(sph(0.08, 8, 6), w, -0.12, 0.14, 0.22, false));
  else if (id === 'luck') { const c = mesh(cyl('ksmIcoCoin', 0.32, 0.32, 0.09, 20), m, 0, 0, 0); c.rotation.x = Math.PI / 2; g.add(c, mesh(bx('ksmIcoMark', 0.08, 0.28, 0.12), w, 0, 0, 0, false)); } else {
    for (const [x, y, r] of [[-0.2, 0, 0.2], [0.16, 0, 0.22], [0, 0.12, 0.24]]) g.add(mesh(sph(r, 12, 8), w, x, y, 0));
    const b = mesh(cone('ksmIcoBolt', 0.12, 0.36, 3), m, 0, -0.32, 0); b.rotation.z = Math.PI; g.add(b);
  }
  return g;
}
