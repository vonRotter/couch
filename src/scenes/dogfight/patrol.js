import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { makeRock, seeded } from '../../core/world.js';
import { makeGrumble } from '../../core/critters.js';
import { journeyStars } from '../../core/travel.js';
import { esc } from '../../core/ui.js';
import { XW, RUNWAY, tint } from './models.js';
import { makeFlight, clamp, wrapAngle } from './flight.js';

// Paint Pilots: three places to fly (the airfield, the snowy peaks with rocks and rising wind, and the stormy night),
// presents under balloons, and Sky Patrol, the co-op journey: defend the airfield, bring the mail over the peaks, and
// pop the King Blimp behind its guard balloons. The team shares a few spare planes in each part.

addStrings({
  en: {
    'dogfight.mode.coop': 'Sky Patrol (together)',
    'df.place.field': 'The Airfield', 'df.place.peaks': 'The Windy Peaks', 'df.place.night': 'The Stormy Night',
    'df.part.0': 'Defend the airfield', 'df.part.1': 'Bring the mail across', 'df.part.2': 'The King in the storm',
    'df.goal.0': 'Pop every grumble. You share {n} spare planes.', 'df.goal.1': 'Keep the grumbles away from the mail balloon! Rising wind lifts you.', 'df.goal.2': 'Pop the guard balloons first. Stay out from under crackling clouds!',
    'df.tip.peaks': 'Rising wind lifts you. Rocks do not move!', 'df.tip.night': 'Stay out from under crackling clouds!',
    'df.spares': 'Spare planes: {n}', 'df.mail': 'Mail', 'df.guarded': 'Guarded!', 'df.guards': 'New guards!', 'df.partOf': 'Part {n} of 3',
    'df.gift.triple': 'Triple paint!', 'df.gift.big': 'Big blobs!', 'df.gift.shield': 'Shield!', 'df.gift.wash': 'Clean and full!',
    'df.travel': '[A]: fly on to {x}', 'df.sub': '{n} stars on patrol · {p} points', 'df.won': 'Sky Patrol is complete!',
    'df.lost.spares': 'No planes left', 'df.lost.mail': 'The mail balloon popped', 'df.lost.time': 'Time is up',
  },
  no: {
    'dogfight.mode.coop': 'Luftpatruljen (sammen)',
    'df.place.field': 'Flyplassen', 'df.place.peaks': 'De vindfulle toppene', 'df.place.night': 'Den stormfulle natta',
    'df.part.0': 'Forsvar flyplassen', 'df.part.1': 'Få posten trygt over', 'df.part.2': 'Kongen i stormen',
    'df.goal.0': 'Sprekk alle grumlingene. Dere deler {n} reservefly.', 'df.goal.1': 'Hold grumlingene unna postballongen! Vind som stiger, løfter dere.', 'df.goal.2': 'Sprekk vaktballongene først. Hold dere unna skyer som spraker!',
    'df.tip.peaks': 'Vind som stiger, løfter deg. Steinene flytter seg ikke!', 'df.tip.night': 'Hold deg unna skyer som spraker!',
    'df.spares': 'Reservefly: {n}', 'df.mail': 'Posten', 'df.guarded': 'Voktet!', 'df.guards': 'Nye vakter!', 'df.partOf': 'Del {n} av 3',
    'df.gift.triple': 'Trippel maling!', 'df.gift.big': 'Store klatter!', 'df.gift.shield': 'Skjold!', 'df.gift.wash': 'Rent og fullt!',
    'df.travel': '[A]: fly videre til {x}', 'df.sub': '{n} stjerner på patrulje · {p} poeng', 'df.won': 'Luftpatruljen er fullført!',
    'df.lost.spares': 'Ingen fly igjen', 'df.lost.mail': 'Postballongen sprakk', 'df.lost.time': 'Tiden er ute',
  },
});

export const PLACES = ['field', 'peaks', 'night'];
const PART_TIME = [170, 120, 220];
const LOOK = {
  peaks: { sky: ['#6fa8ff', '#ffe9f2'], swap: { [COLORS.grass]: 0xf6f9ff, [COLORS.grassDark]: 0xc9d8f2, 0x8fdc6a: 0xe2ebfb, [COLORS.sand]: 0xd6e0f0, [COLORS.water]: 0x74bfe6 }, cloud: null },
  night: { sky: ['#141a4a', '#6a4a9a'], swap: { [COLORS.grass]: 0x3f8570, [COLORS.grassDark]: 0x2f675c, 0x8fdc6a: 0x377568, [COLORS.sand]: 0x9c8fa0, [COLORS.water]: 0x2c62b0 }, cloud: 0x7f88c8 },
};
const ROCKS = [[-21, 11.5, 2.6], [5, 37, 3.2], [23, 12, 2.8], [-33, 38, 2.4], [35, 36, 2.2]], LIFTS = [-9, 14];
const GIFTS = ['triple', 'big', 'shield', 'wash'], GIFT_CSS = { triple: '#ff8c42', big: '#9b5de5', shield: '#1fa6d6', wash: '#2bb673' }, GIFT_COLOR = { triple: 0xff8c42, big: 0x9b5de5, shield: 0x4cc9f0, wash: 0x3ddc97 };
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
const ball = (r, w = 16, h = 12) => sharedGeo(`dfp-ball${r}|${w}`, () => new THREE.SphereGeometry(r, w, h));

export const Patrol = {
  // ---------- places ----------

  dressPlace(place) {
    this.place = place;
    this.rocks = []; this.lifts = []; this.storms = []; this.gifts = []; this.giftT = 9;
    const look = LOOK[place], s = this.scene, rand = seeded(77);
    if (!look) return;
    s.traverse((o) => { const to = o.isMesh && o.material.color && look.swap[o.material.color.getHex()]; if (to) o.material = toon(to); });
    if (look.cloud) for (const f of this.world.front) f.c.traverse((o) => { if (o.isMesh) o.material = toon(look.cloud, { transparent: true, opacity: 0.6 }); });
    if (place === 'peaks') {
      const cone = sharedGeo('dfp-peak', () => new THREE.ConeGeometry(1, 1, 7)), cap = sharedGeo('dfp-cap', () => new THREE.ConeGeometry(0.42, 0.42, 7));
      for (let i = 0; i < 9; i++) {
        const h = 22 + rand() * 20, w = 13 + rand() * 7, g = new THREE.Group();
        g.add(mesh(cone, toon([0x8a9ac8, 0x7d8dc0, 0x98a6d2][i % 3]), 0, 0.5, 0), mesh(cap, toon(COLORS.white), 0, 0.80, 0));
        g.scale.set(w, h, w); g.rotation.y = rand() * 3; g.position.set(-56 + i * 15 + rand() * 6, -2, -52 - rand() * 14);
        s.add(g);
      }
      for (const [x, y, r] of ROCKS) {
        const g = new THREE.Group(), rock = makeRock(rand, r * 1.05), top = mesh(ball(1, 18, 10), toon(COLORS.white), 0, r * 0.42, 0), under = mesh(sharedGeo('dfp-under', () => new THREE.ConeGeometry(0.85, 1.3, 8).rotateX(Math.PI)), toon(0x7d86a8), 0, -r * 0.75, 0);
        top.scale.set(r * 0.98, r * 0.55, r * 0.98); under.scale.setScalar(r);
        g.add(rock, top, under); g.position.set(x, y, 0); s.add(g);
        this.rocks.push({ x, y, r: r + 0.35, g });
      }
      const n = 26, m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.12, 1.7, 0.05), basic(0xffffff, { transparent: true, opacity: 0.55 }), n * LIFTS.length);
      m.frustumCulled = false;
      this.liftMesh = m; this.liftBits = LIFTS.flatMap((x) => Array.from({ length: n }, () => ({ x: x + (rand() - 0.5) * 5.4, y: rand() * 32, z: -0.6 - rand() * 1.5, v: 9 + rand() * 7 })));
      this.lifts = LIFTS; s.add(m);
    } else {
      this.lights.hemi.intensity = 1.05; this.lights.hemi.color.set(0xb9c4ff); this.lights.hemi.groundColor.set(0x5a6ab0);
      this.lights.sun.color.set(0xcfd8ff); this.lights.sun.intensity = 1.3;
      const stars = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 6, 5), basic(0xffffff), 160), m = new THREE.Matrix4();
      for (let i = 0; i < 160; i++) { const q = 0.5 + rand() * 1.3; stars.setMatrixAt(i, m.makeScale(q, q, q).setPosition(-90 + rand() * 180, 14 + rand() * 60, -85)); }
      const moon = mesh(ball(6.5, 32, 20), basic(0xfff3c4), -26, 43, -80);
      for (const [x, y, r] of [[-1.8, 1.5, 1.1], [1.9, -0.8, 1.5], [-0.6, -3, 0.8]]) moon.add(mesh(ball(1, 14, 10), basic(0xf0dfa0), x, y, 5.4).translateZ(-0.1)), moon.children.at(-1).scale.set(r, r, 0.5);
      s.add(stars, moon);
      for (let x = -RUNWAY; x <= RUNWAY; x += 4) s.add(mesh(ball(0.2, 10, 8), basic(0xffe680), x, 0.25, 2.3));
      this.beams = [-15, 18].map((x, i) => {
        const g = new THREE.Group(), beam = new THREE.Mesh(sharedGeo('dfp-beam', () => new THREE.ConeGeometry(4.6, 48, 20, 1, true).rotateX(Math.PI).translate(0, 24, 0)), basic(0xfff3c4, { transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide }));
        g.add(beam, mesh(sharedGeo('dfp-lamp', () => new THREE.CylinderGeometry(0.9, 0.6, 1.1, 14)), toon(0x5a6478), 0, 0.5, 0)); g.position.set(x, 0, -6); s.add(g);
        return { g, i };
      });
      for (const x of [-17, 20]) {
        const g = new THREE.Group(), dark = toon(0x4a5190);
        for (const [a, b, r] of [[-2.3, 0, 1.5], [0, 0.5, 2.1], [2.3, 0, 1.6], [0.8, -0.5, 1.6], [-1.1, -0.5, 1.5]]) g.add(mesh(ball(1, 16, 12), dark, a, b, 0)), g.children.at(-1).scale.set(r, r * 0.8, r);
        const bolt = new THREE.Group(); let px = 0, py = -1;
        for (let i = 0; i < 6; i++) { const nx = (i % 2 ? -1 : 1) * 0.8, ny = py - 5.2, seg = new THREE.Mesh(sharedGeo('dfp-bolt', () => new THREE.BoxGeometry(0.4, 1, 0.3)), basic(0xfff27a)); seg.position.set((px + nx) / 2, (py + ny) / 2, 0.4); seg.scale.y = Math.hypot(nx - px, ny - py) + 0.2; seg.rotation.z = Math.atan2(nx - px, -(ny - py)); bolt.add(seg); px = nx; py = ny; }
        bolt.visible = false; g.add(bolt); s.add(g);
        this.storms.push({ g, bolt, dark, x, y: 34, t: 5 + this.storms.length * 4, dir: x < 0 ? 1 : -1 });
      }
    }
  },

  updatePlace(dt) {
    if (this.liftMesh) {
      const m = new THREE.Matrix4();
      this.liftBits.forEach((b, i) => { b.y += b.v * dt; if (b.y > 33) b.y = 0; const k = Math.min(1, b.y / 6, (33 - b.y) / 6); this.liftMesh.setMatrixAt(i, m.makeScale(1, Math.max(0.01, k), 1).setPosition(b.x, b.y, b.z)); });
      this.liftMesh.instanceMatrix.needsUpdate = true;
    }
    for (const b of this.beams || []) b.g.rotation.z = Math.sin(this.time * 0.35 + b.i * 2.4) * 0.5;
    for (const c of this.storms) {
      c.x += c.dir * 1.6 * dt;
      if (Math.abs(c.x) > XW - 8) c.dir = -Math.sign(c.x);
      const live = this.state === 'play';
      if (live) c.t -= dt;
      const warn = c.t < 1.5 && c.t > 0;
      c.g.position.set(c.x + (warn ? Math.sin(this.time * 50) * 0.12 : 0), c.y, -0.8);
      if (warn && !c.warned) { c.warned = true; this.game.audio.tone(900, 0.25, { type: 'square', vol: 0.03, slide: 0.4 }); }
      if (warn && Math.random() < dt * 22) this.puffs.burst(new THREE.Vector3(c.x + (Math.random() - 0.5) * 5, c.y - 2, 0.6), 0xfff27a, { count: 2, size: 0.3, life: 0.35, speed: 5 });
      if (c.t <= 0 && c.warned) {
        c.warned = false; c.flash = 0.35;
        this.game.audio.play('zap');
        for (const e of this.ents) if (e.state === 'fly' && !e.fl.grounded && Math.abs(e.fl.x - c.x) < 2.3 && e.fl.y < c.y && e.invuln <= 0) this.zap(e);
        c.t = 6 + Math.random() * 4;
      }
      c.flash = (c.flash || 0) - dt;
      c.bolt.visible = c.flash > 0;
    }
  },

  /** Lightning: the engine coughs, and the boost is gone. */
  zap(e) {
    if (this.shielded(e)) return;
    Object.assign(e.fl, { stalled: true, stallT: 0, boost: 0, boostLock: 1 });
    this.puffs.burst(new THREE.Vector3(e.fl.x, e.fl.y, e.z + 0.4), 0xfff27a, { count: 14, size: 0.4, life: 0.6, speed: 6 });
    e.m.ch?.squash(0.7);
  },

  /** What a place does to a plane: rising wind, and rocks that hurt to fly into. */
  placeEffects(e, dt) {
    const f = e.fl;
    if (!f.grounded && f.y < 33) for (const x of this.lifts) if (Math.abs(f.x - x) < 3) f.vy += 17 * dt;
    e.rockT = (e.rockT || 0) - dt;
    for (const r of this.rocks) {
      const dx = f.x - r.x, dy = f.y - r.y, d = Math.hypot(dx, dy) || 1, min = r.r + 0.9;
      if (d > min) continue;
      const nx = dx / d, ny = dy / d;
      f.x = r.x + nx * min; f.y = r.y + ny * min;
      const into = f.vx * nx + f.vy * ny;
      if (into < 0) { f.vx -= nx * into * 1.7; f.vy -= ny * into * 1.7; }
      f.ang = Math.atan2(ny, nx);
      if (e.rockT > 0) continue;
      e.rockT = 0.6;
      this.game.audio.play('bump');
      this.puffs.burst(new THREE.Vector3(r.x + nx * r.r, r.y + ny * r.r, 0.6), COLORS.white, { count: 12, size: 0.5, life: 0.6, speed: 5 });
      if (e.invuln > 0 || this.shielded(e)) continue;
      e.hits++;
      if (e.hits >= e.maxHits) this.sputter(e, e.lastHitBy && this.time - e.lastHitT < 6 ? e.lastHitBy : e);
      return;
    }
  },

  /** Bot pilots steer around rocks and away from a crackling cloud. */
  avoid(e, ctl) {
    const f = e.fl;
    for (const r of this.rocks) {
      const dx = r.x - f.x, dy = r.y - f.y, d = Math.hypot(dx, dy), off = wrapAngle(Math.atan2(dy, dx) - f.ang);
      if (d < r.r + 12 && Math.abs(off) < Math.atan2(r.r + 2.4, Math.max(1, d)) + 0.1) { const a = f.ang - (off >= 0 ? 1 : -1) * 1.3; ctl.x = Math.cos(a); ctl.y = Math.sin(a); ctl.fire = false; }
    }
    for (const c of this.storms) if (c.warned && Math.abs(f.x - c.x) < 5 && f.y < c.y && f.y > 6) { ctl.x = f.x > c.x ? 1 : -1; ctl.y = 0.15; }
    return ctl;
  },

  // ---------- presents ----------

  shielded(e) {
    if (!(e.shield > 0)) return false;
    e.shield--;
    this.game.audio.play('boing');
    this.puffs.burst(new THREE.Vector3(e.fl.x, e.fl.y, e.z + 0.5), 0x4cc9f0, { count: 10, size: 0.4, life: 0.4, speed: 5 });
    return true;
  },

  spawnGift(kind = GIFTS[Math.floor(Math.random() * GIFTS.length)], x = (Math.random() * 2 - 1) * (XW - 14)) {
    const g = new THREE.Group(), col = GIFT_COLOR[kind], crate = new THREE.Group(), balloon = new THREE.Group();
    crate.add(mesh(sharedGeo('dfp-crate', () => new THREE.BoxGeometry(1.5, 1.2, 1.2)), toon(tint(col, 0.35))), mesh(sharedGeo('dfp-rib', () => new THREE.BoxGeometry(0.3, 1.26, 1.26)), toon(col)), mesh(sharedGeo('dfp-rib2', () => new THREE.BoxGeometry(1.56, 0.26, 1.26)), toon(col)));
    const icon = new THREE.Group(), w = toon(COLORS.white);
    if (kind === 'triple') for (const a of [-1, 0, 1]) icon.add(mesh(ball(0.2, 10, 8), w, a * 0.42, a ? -0.05 : 0.12, 0));
    else if (kind === 'big') icon.add(mesh(ball(0.42), w));
    else if (kind === 'shield') icon.add(mesh(sharedGeo('dfp-ring', () => new THREE.TorusGeometry(0.36, 0.12, 8, 20)), w));
    else icon.add(mesh(sharedGeo('dfp-drop', () => new THREE.ConeGeometry(0.28, 0.6, 12)), w, 0, 0.16, 0), mesh(ball(0.29), w, 0, -0.16, 0));
    icon.position.z = 0.95; crate.add(icon);
    balloon.add(mesh(ball(1.25, 20, 16), toon(col), 0, 3.1, 0), mesh(ball(0.3, 10, 8), toon(tint(col, 0.6)), -0.45, 3.6, 0.95), mesh(sharedGeo('dfp-string', () => new THREE.CylinderGeometry(0.04, 0.04, 1.4, 5)), toon(COLORS.ink), 0, 1.25, 0));
    const chute = mesh(sharedGeo('dfp-chute', () => new THREE.SphereGeometry(1.7, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), toon(COLORS.white), 0, 1.7, 0); chute.scale.y = 0.6; chute.visible = false;
    g.add(crate, balloon, chute); g.position.set(x, -4, 0.1); this.scene.add(g);
    this.gifts.push({ g, balloon, chute, kind, x, y: 1, t: 0, fall: false });
  },

  /** Pellets pop the balloon, so that the present falls. True if this one was hit. */
  hitGift(p) {
    for (const q of this.gifts) if (!q.fall && Math.hypot(p.x - q.x, p.y - q.y - 3.1) < 1.5) { this.popGift(q); return true; }
    return false;
  },

  popGift(q) {
    q.fall = true; q.balloon.visible = false; q.chute.visible = true;
    this.game.audio.play('pop');
    this.confetti.burst(new THREE.Vector3(q.x, q.y + 3, 0.4), 0, { count: 18, speed: 5, colors: [GIFT_COLOR[q.kind], COLORS.white], life: 0.9, size: 0.16 });
  },

  updateGifts(dt) {
    if (this.state === 'play') { this.giftT -= dt; if (this.giftT <= 0) { this.giftT = 13 + Math.random() * 6; if (this.gifts.length < 2) this.spawnGift(); } }
    for (const q of this.gifts) {
      q.t += dt;
      q.y += (q.fall ? -3.2 : 3.4) * dt;
      q.x += Math.sin(q.t * 1.3) * dt * 1.4;
      q.g.position.set(q.x, q.y, 0.1); q.g.rotation.z = Math.sin(q.t * 1.7) * 0.14;
      for (const e of this.ents) {
        if (e.state !== 'fly' || e.kind === 'enemy' || Math.hypot(e.fl.x - q.x, e.fl.y - q.y) > 2.6 && (q.fall || Math.hypot(e.fl.x - q.x, e.fl.y - q.y - 3.1) > 2.4)) continue;
        this.takeGift(e, q.kind);
        q.gone = true;
        break;
      }
      if (q.y < 0.4 || q.y > 48) q.gone = true;
      if (q.gone) { this.scene.remove(q.g); this.puffs.burst(new THREE.Vector3(q.x, q.y, 0.4), GIFT_COLOR[q.kind], { count: 8, size: 0.4, life: 0.5, speed: 4 }); }
    }
    this.gifts = this.gifts.filter((q) => !q.gone);
    for (const e of this.ents) {
      e.giftT = Math.max(0, (e.giftT || 0) - dt);
      if (e.shield > 0 && !e.bubble) { e.bubble = new THREE.Mesh(ball(2.1, 24, 16), basic(0x8fe6ff, { transparent: true, opacity: 0.28, depthWrite: false })); e.m.group.add(e.bubble); }
      if (e.bubble) { e.bubble.visible = e.shield > 0; e.bubble.scale.setScalar((e.shield > 1 ? 1 : 0.85) + Math.sin(this.time * 6) * 0.03); }
    }
  },

  takeGift(e, kind) {
    if (kind === 'shield') e.shield = 2;
    else if (kind === 'wash') { e.hits = 0; e.heat = 0; e.jam = false; e.fl.boost = 1; e.m.splats.clear(); } else { e.gift = kind; e.giftT = 9; }
    this.floater(t(`df.gift.${kind}`), new THREE.Vector3(e.fl.x, e.fl.y + 3, 0), GIFT_CSS[kind]);
    this.game.audio.play('star');
    e.m.ch?.squash(1.3);
  },

  // ---------- Sky Patrol ----------

  setupPatrol() {
    const n = this.players.length, i = this.patrol.i;
    this.timeLeft = PART_TIME[i];
    this.spares = this.spares0 = [3, 3, 7][i] + [2, 2, 3][i] * n;
    const p = (a) => Math.ceil(n * a);
    this.waves = [
      [{ planes: 1 + p(0.7), aces: 0, blimps: 0 }, { planes: 1 + p(0.6), aces: 0, blimps: 1 }, { planes: p(0.6), aces: 1 + Math.floor(n / 3), blimps: 1 + Math.floor(n / 3) }],
      [{ mail: true, planes: 0, aces: 0, blimps: 0 }],
      [{ planes: p(0.5), aces: 1, blimps: 0 }, { planes: Math.ceil(n / 2), aces: 0, blimps: 0, boss: true }],
    ][i];
  },

  spawnMail() {
    const g = new THREE.Group(), stripe = [0xff5d73, COLORS.white];
    for (let i = 0; i < 8; i++) g.add(mesh(sharedGeo(`dfp-gore${i}`, () => new THREE.SphereGeometry(3, 6, 18, (i / 8) * Math.PI * 2, Math.PI / 4)), toon(stripe[i % 2]), 0, 3.4, 0));
    const basket = mesh(sharedGeo('dfp-basket', () => new THREE.CylinderGeometry(1, 0.8, 1.2, 14)), toon(0xb07a4a), 0, -1.3, 0), letter = mesh(sharedGeo('dfp-letter', () => new THREE.BoxGeometry(1.1, 0.75, 0.1)), toon(COLORS.white), 0, -1.25, 1);
    letter.add(mesh(sharedGeo('dfp-seal', () => new THREE.CylinderGeometry(0.14, 0.14, 0.06, 12).rotateX(Math.PI / 2)), toon(0xff5d73), 0, -0.02, 0.07));
    const rider = makeGrumble(COLORS.gold); rider.scale.setScalar(0.7); rider.position.set(0, -0.8, 0);
    for (const x of [-0.8, 0.8]) g.add(mesh(sharedGeo('dfp-rope', () => new THREE.CylinderGeometry(0.04, 0.04, 1.6, 5)), toon(COLORS.ink), x, 0, 0));
    g.add(basket, letter, rider);
    this.scene.add(g);
    const flag = new THREE.Group();
    flag.add(mesh(sharedGeo('dfp-pole', () => new THREE.CylinderGeometry(0.2, 0.25, 22, 10)), toon(COLORS.white), 0, 11, 0), mesh(sharedGeo('dfp-flag', () => new THREE.BoxGeometry(3.4, 2.2, 0.12)), toon(0x3ddc97), -1.8, 20.6, 0));
    flag.position.set(XW - 5, 0, -1.6);
    this.scene.add(flag);
    const hp = 26 + 9 * this.players.length;
    this.mail = { g, x: -XW + 5, y: 23, hp, max: hp, t: 0, addT: 2 };
  },

  updateMail(dt) {
    const m = this.mail;
    if (!m) return;
    m.t += dt;
    if (this.state === 'play' && m.hp > 0) m.x += dt * 1.05;
    m.y = 23 + Math.sin(m.t * 0.7) * 1.4;
    m.bump = Math.max(0, (m.bump || 0) - dt * 4);
    m.g.position.set(m.x, m.y, -0.9);
    m.g.rotation.z = Math.sin(m.t * 0.9) * 0.06 + Math.sin(m.t * 30) * m.bump * 0.08;
    if (this.state !== 'play') return;
    if (m.x > XW - 8) { this.won = true; this.game.audio.play('rescue'); this.confetti.burst(new THREE.Vector3(m.x, m.y + 3, 1), 0, { count: 90, speed: 12, colors: [COLORS.gold, COLORS.white, 0x3ddc97], life: 1.8, size: 0.24 }); this.end(); return; }
    m.addT -= dt;
    const n = this.players.length, flying = this.ents.filter((e) => e.kind === 'enemy' && e.state === 'fly').length;
    if (m.addT <= 0 && flying < Math.ceil(n * 0.7) + (m.x > 0 ? 1 : 0)) { m.addT = 4.5; m.k = (m.k || 0) + 1; this.spawnEnemy(m.k % 6 === 0 ? 'ace' : m.k % 4 === 0 && !this.blimps.length ? 'blimp' : 'plane'); }
  },

  hitMail(p) {
    const m = this.mail;
    if (!m || m.hp <= 0 || p.team !== 1 || !(Math.hypot(p.x - m.x, p.y - m.y - 3.4) < 3.1 || Math.hypot(p.x - m.x, p.y - m.y + 1.3) < 1.3)) return false;
    m.hp--; m.bump = 1;
    this.puffs.burst(new THREE.Vector3(p.x, p.y, 1), p.color, { count: 6, size: 0.4, life: 0.5, speed: 3 });
    if (this.sfxOk()) this.game.audio.play('splat');
    if (m.hp <= 0) { m.g.visible = false; this.game.audio.play('boing'); this.puffs.burst(new THREE.Vector3(m.x, m.y + 3, 1), 0xff5d73, { count: 30, size: 0.9, life: 0.9, speed: 9 }); this.lost = 'mail'; this.later(1, () => this.end()); }
    return true;
  },

  /** Balloons that circle the King and keep the paint off as long as one is left. */
  callGuards(king) {
    this.later(3, () => this.state === 'play' && this.spawnGift('shield', king.x > 0 ? -14 : 14));
    for (let i = 0; i < 3; i++) {
      const group = new THREE.Group(), inner = new THREE.Group(), splats = new THREE.Group(), prop = new THREE.Group();
      inner.add(mesh(ball(1.35, 20, 16), toon(COLORS.gold)), mesh(sharedGeo('dfp-gband', () => new THREE.TorusGeometry(1.36, 0.14, 8, 26).rotateX(Math.PI / 2)), toon(0xe0262f)), splats, prop);
      for (const x of [-0.42, 0.42]) inner.add(mesh(ball(0.3, 12, 10), toon(COLORS.white), x, 0.3, 1.1), mesh(ball(0.14, 10, 8), toon(COLORS.ink), x, 0.27, 1.36));
      group.add(inner); this.scene.add(group);
      const hp = 2 + 2 * this.players.length;
      const b = { m: { group, inner, splats, prop }, guard: king, a: (i / 3) * Math.PI * 2, size: 0.7, rx: 1.7, ry: 1.7, hp, maxHp: hp, x: king.x, y: king.y, dir: 1, speed: 0, fireT: 1e9, t: 0, flash: 0, splats: 0, team: 1, color: COLORS.gold, css: '#c98a00', points: 0, stat: { hits: 0, pops: 0, chutes: 0, crashes: 0 }, tagHtml: '' };
      b.tag = this.game.ui.label('label player-tag');
      this.blimps.push(b);
    }
  },
  guarded(b) { return b.boss && this.blimps.some((o) => o.guard === b); },

  /** A player's plane is gone: take a spare one, or sit out. False when there is none left. */
  takeSpare(e) {
    if (!this.patrol || !e.p) return true;
    if (this.spares > 0) { this.spares--; return true; }
    e.state = 'out'; e.m.group.visible = false; e.chute.group.visible = false; e.poofed = true;
    if (this.ents.every((o) => !o.p || o.state === 'out')) { this.lost = 'spares'; this.end(); }
    return false;
  },

  patrolStars() { const left = this.spares / this.spares0; return left >= 0.65 ? 3 : left >= 0.3 ? 2 : 1; },

  endPatrol(rows) {
    const { i, stars, points } = this.patrol, won = this.won, n = won ? this.patrolStars() : 0, all = [...stars, n], sum = all.reduce((a, b) => a + b, 0), pts = points + this.ents.filter((e) => e.p).reduce((a, e) => a + e.points, 0);
    if (won && i < 2) {
      this.travelOn({ rows, opts: { mode: 'coop', patrol: { i: i + 1, stars: all, points: pts } }, card: () => ({ title: t(`df.part.${i}`), stars: n, subtitle: t('df.sub', { n: sum, p: pts }), footer: t('df.travel', { x: t(`df.place.${PLACES[i + 1]}`) }) }) });
      return;
    }
    this.finish({ won: !!won, title: won ? t('df.won') : t(`df.lost.${this.lost || 'time'}`), subtitle: won ? t('df.sub', { n: sum, p: pts }) : `${t('df.partOf', { n: i + 1 })}: ${t(`df.part.${i}`)}`, rows, stars: won ? journeyStars(all) : Math.max(1, i) });
  },

  patrolHud() {
    const bar = (label, k, c) => `<div class="pill">${esc(label)} <span style="display:inline-block;width:8em;height:.6em;border-radius:9px;background:#eee;overflow:hidden"><span style="display:block;height:100%;width:${Math.round(k * 100)}%;background:${c}"></span></span></div>`;
    const boss = this.blimps.find((b) => b.boss), m = this.mail, s = Math.max(0, Math.ceil(this.timeLeft));
    this.game.ui.setTop(`<div class="pill hud-title">${this.patrol.i + 1}/3 · ${esc(t(`df.part.${this.patrol.i}`))}</div>${m ? bar(t('df.mail'), m.hp / m.max, '#3ddc97') : `<div class="pill">${t('dogfight.left', { n: this.wave < 0 ? '…' : this.enemiesLeft() })}</div>`}${boss ? bar(t('dogfight.boss'), boss.hp / boss.maxHp, this.guarded(boss) ? '#c9c3da' : '#ff5d73') : ''}<div class="pill">${t('df.spares', { n: this.spares })}</div><div class="pill"><b>${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</b></div>`);
  },
};
