import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { makeGrumble } from '../../core/critters.js';
import { TEAM_COLORS, TEAM_CSS } from '../../core/teams.js';
import { addStrings, t } from '../../core/i18n.js';
import { COLS, ROWS, G, TILE, idx, colOf, cellX, mirror } from './grid.js';

// Knights & Builders, Versus: the battlefields, and what stirs the battle up.
// Green Hills (as always), River Gorge (a wooden bridge over deep water; mind your step, and mind who takes the
// bridge away), and the Old Watchtower (a tower on a hill, and a tunnel under it). In the battle a balloon drops
// boom berries in the middle: [B] throws one, and it takes walls down and throws people about (friends too: a
// berry at your own feet is a very high jump). And for the last minute the Big Grumble comes. He marches on the
// castle of the team in the lead, and that team can turn him round: hit him enough, and he marches on the other.

addStrings({
  en: {
    'castle.which': 'Which battlefield?', 'castle.field.hills': 'Green Hills', 'castle.field.gorge': 'River Gorge', 'castle.field.tower': 'Old Watchtower',
    'castle.crate': 'Boom berries in the middle!', 'castle.berry': '[B]: throw the boom berry!', 'castle.boom': 'BOOM!', 'castle.splash': 'Splash!',
    'castle.giant': 'The Big Grumble marches on {team}! Hit him to turn him round', 'castle.giantTurn': 'He turned round! Now {team} is in trouble', 'castle.giantFlag': "He threw {team}'s flag out!", 'castle.giantLikes': 'He is on your side',
  },
  no: {
    'castle.which': 'Hvilken slagmark?', 'castle.field.hills': 'Grønne åser', 'castle.field.gorge': 'Elvejuvet', 'castle.field.tower': 'Det gamle vakttårnet',
    'castle.crate': 'Smellbær på midten!', 'castle.berry': '[B]: kast smellbæret!', 'castle.boom': 'BOM!', 'castle.splash': 'Plask!',
    'castle.giant': 'Storgrumlingen marsjerer mot {team}! Slå ham, så snur han', 'castle.giantTurn': 'Han snudde! Nå er det {team} som må passe seg', 'castle.giantFlag': 'Han kastet ut flagget til {team}!', 'castle.giantLikes': 'Han er på laget ditt',
  },
});

const { EMPTY, DIRT, STONE, CASTLE, WOOD, DOOR, LADDER, PAD } = TILE;
const GREEN = [0x58b947, 0x4cc46a, 0x7ad65a];

/** Each battlefield: colors, the height of the ground in the left half from column 10 (the right mirrors it), and what stands on it. */
export const FIELDS = {
  hills: { sky: ['#7fcfff', '#fff3d9'], hill: [7, 7, 7, 8, 8, 9, 9, 9, 8, 8, 7, 7, 8, 8, 9, 9, 10, 10], rocks: [[16, 9], [17, 9], [24, 9]] },
  gorge: {
    sky: ['#8fe0ea', '#fff6cf'], grass: 0x5fc98a, dirt: 0xc98a70, back: 0x8a5a52, hills: [0x6fd0a0, 0x54b98c], leaves: [0x3fae7a, 0x59c48f, 0x8fdc9a], mount: [0x9fc6d8, 0x8cb8cf],
    hill: [7, 7, 8, 8, 9, 9, 9, 9, 9, 9, 9, 2, 2, 2, 2, 2, 2, 2], rocks: [[13, 8], [20, 8], [20, 7], [20, 6], [19, 6], [20, 4]], water: { from: 21, y: 4.4 },
    extra(s) { for (let c = 21; c <= 27; c++) s.setBoth(c, 8, WOOD); for (let c = 21; c <= 27; c++) s.free(c, 8); },
  },
  tower: {
    sky: ['#7d74d6', '#ffc79a'], grass: 0xe2a63e, dirt: 0xb87a58, back: 0x7a4c3c, hills: [0xe0914a, 0xc9743f], leaves: [0xf0813a, 0xe8b23a, 0xd9573f], mount: [0x8f86c9, 0x7f77bd],
    hill: [7, 7, 7, 7, 7, 7, 8, 8, 8, 8, 9, 9, 9, 9, 9, 9, 9, 9], rocks: [[18, 7], [19, 7]],
    extra(s) {
      const put = (c, r, ty) => { s.setBoth(c, r, ty); s.free(c, r); };
      // the tower: open arches below, a room, and a flat top with battlements; ladders inside
      for (let c = 23; c <= 27; c++) for (const r of [12, 16]) put(c, r, CASTLE);
      for (const r of [13, 14, 15, 17]) put(23, r, CASTLE);
      put(23, 14, EMPTY);
      put(25, 17, CASTLE);
      for (let r = 9; r <= 16; r++) put(24, r, LADDER);
      // the tunnel: a shaft by each castle, a passage, and a way up under the tower
      for (let c = 12; c <= 27; c++) for (const r of [3, 4]) put(c, r, EMPTY);
      for (let r = 3; r < 7; r++) put(12, r, LADDER);
      for (let r = 3; r < 9; r++) put(26, r, LADDER);
    },
  },
};
export const FIELD_KEYS = Object.keys(FIELDS);

const CRATE_FIRST = 7, CRATE_EVERY = 24, FUSE = 1.7, BLAST = 2.35, GIANT_HP = 7, GIANT_LAST = 60;
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
const geo = (k, fn) => sharedGeo(`kbf-${k}`, fn);

export const Fields = {
  get look() { return FIELDS[this.field]; },

  /** A piece of the map that belongs to nobody. */
  free(c, r) { this.owner[idx(c, r)] = this.owner[idx(mirror(c), r)] = -1; },

  setupField() {
    this.berries = [];
    this.crates = [];
    this.crateT = CRATE_FIRST;
    this.giant = null;
    const w = this.look.water;
    // the tower's legs, behind the open arches
    if (this.field === 'tower') for (const s of [-1, 1]) for (const x of [4.6, 2.2]) { const leg = mesh(geo('leg', () => new RoundedBoxGeometry(0.8, 3.2, 0.5, 2, 0.08)), toon(0x9e94b8), s * x, 10.5, -0.95); this.scene.add(leg, mesh(geo('cap', () => new RoundedBoxGeometry(1.15, 0.4, 0.6, 2, 0.08)), toon(0xb9b0d0), s * x, 11.9, -0.95)); }
    if (!w) return;
    // the far wall of the gorge, with waterfalls
    const back = -cellX(w.from), rock = mesh(new THREE.BoxGeometry(back * 2, 8.7, 0.5), toon(0x7d5a5c), 0, 4.35, -2.2);
    rock.castShadow = false;
    this.scene.add(rock);
    for (let i = 0; i < 16; i++) { const b = mesh(geo('stone', () => new RoundedBoxGeometry(1, 1, 0.3, 2, 0.1)), toon(i % 3 ? 0x8d6a69 : 0x6f4f54), -back + 0.7 + (i * 2.63) % (back * 2 - 1.4), 4.7 + (i * 1.37) % 3.6, -1.95); b.scale.set(0.8 + (i % 4) * 0.3, 0.45 + (i % 3) * 0.15, 1); this.scene.add(b); }
    this.falls = [-4.2, 0.9, 4.9].map((x, i) => { const f = new THREE.Group(); f.position.set(x, 0, -1.75); f.add(mesh(geo('fall', () => new THREE.BoxGeometry(1, 4.6, 0.12)), toon(0xa9e4fa), 0, 6.5, 0)); f.scale.x = 1 + i * 0.3; f.lines = [0, 1, 2, 3, 4].map((k) => { const l = mesh(geo('streak', () => new THREE.BoxGeometry(0.12, 0.9, 0.05)), basic(COLORS.white), -0.36 + k * 0.18, 6, 0.09); f.add(l); return l; }); this.scene.add(f); return f; });
    const a = cellX(w.from), n = 40, wide = -a * 2, g = new THREE.BoxGeometry(wide, w.y, 1.7, n, 1, 1);
    this.water = mesh(g, toon(0x3fb6e8, { transparent: true, opacity: 0.72 }), 0, w.y / 2, 0.1);
    this.water.castShadow = false;
    this.foam = mesh(new THREE.BoxGeometry(wide, 0.14, 1.75), toon(COLORS.white, { transparent: true, opacity: 0.8 }), 0, w.y, 0.1);
    this.foam.castShadow = false;
    this.scene.add(this.water, this.foam);
    for (const s of [-1, 1]) for (const z of [-0.95, 0.95]) this.scene.add(mesh(geo('post', () => new THREE.CylinderGeometry(0.13, 0.16, 2.4, 8)), toon(COLORS.trunk), s * (-a + 0.35), 9.6, z));
  },

  /** Solid ground at a point; the open sky above the map is not. */
  groundAt(x, y, team) { return y < ROWS && this.isSolidAt(x, y, team); },

  inWater(x, y) { const w = this.look.water; return !!w && Math.abs(x) < -cellX(w.from) && y < w.y - 0.5; },

  berryMesh() {
    const g = new THREE.Group();
    g.add(mesh(geo('berry', () => new THREE.SphereGeometry(0.34, 16, 12)), toon(0x7b2fbf)), mesh(geo('shine', () => new THREE.SphereGeometry(0.09, 8, 6)), toon(COLORS.white), -0.13, 0.16, 0.26));
    for (const a of [-0.6, 0, 0.6]) { const l = mesh(geo('leaf', () => new THREE.ConeGeometry(0.1, 0.32, 5)), toon(0x58b947), Math.sin(a) * 0.14, 0.38, 0); l.rotation.z = -a; g.add(l); }
    this.scene.add(g);
    return g;
  },

  dropCrate(x = (Math.random() - 0.5) * 3) {
    const g = new THREE.Group(), chute = new THREE.Group();
    g.add(mesh(geo('crate', () => new RoundedBoxGeometry(0.95, 0.8, 0.95, 2, 0.08)), toon(0xe2a96b), 0, 0.4, 0));
    for (const y of [0.16, 0.64]) g.add(mesh(geo('slat', () => new THREE.BoxGeometry(1, 0.1, 1)), toon(0x9a6a3a), 0, y, 0));
    for (const [a, b] of [[-0.2, 0.92], [0.2, 0.92], [0, 1.1]]) g.add(mesh(geo('mini', () => new THREE.SphereGeometry(0.22, 12, 9)), toon(0x7b2fbf), a, b, 0));
    chute.add(mesh(geo('ball', () => new THREE.SphereGeometry(1, 18, 14).scale(1, 1.15, 1)), toon(0xff5d73), 0, 3.4, 0), mesh(geo('band', () => new THREE.CylinderGeometry(1.01, 1.01, 0.3, 18)), toon(COLORS.white), 0, 3.4, 0));
    for (const s of [-1, 1]) { const l = mesh(geo('cord', () => new THREE.CylinderGeometry(0.02, 0.02, 1.6, 4)), toon(COLORS.ink), s * 0.45, 1.7, 0); l.rotation.z = s * 0.2; chute.add(l); }
    g.add(chute);
    this.scene.add(g);
    this.crates.push({ g, chute, x, y: ROWS + 1, vy: 0, air: true });
    this.game.ui.toast(t('castle.crate'), 1800);
    this.game.audio.play('beep');
  },

  updateField(dt, playing) {
    this.falls?.forEach((f, i) => f.lines.forEach((l, k) => { l.position.y = 8.3 - ((this.time * 3 + k * 1.9 + i) % 3.6); }));
    if (this.water) { this.foam.position.y = this.look.water.y + Math.sin(this.time * 1.7) * 0.07; this.foam.position.x = Math.sin(this.time * 0.6) * 0.05; }
    if (playing && this.phase === 'battle') {
      this.crateT -= dt;
      if (this.crateT <= 0 && this.timeLeft > 8) { this.crateT = CRATE_EVERY; if (this.crates.length < 2) this.dropCrate(); }
      if (!this.giant && this.timeLeft < Math.min(GIANT_LAST, this.matchTime * 0.42)) this.wakeGiant();
    }
    for (const q of [...this.crates]) {
      if (q.air) q.y -= dt * 4.2; else { q.vy = Math.max(-14, q.vy - 30 * dt); q.y += q.vy * dt; }
      if (this.groundAt(q.x, q.y) || this.tileAt(colOf(q.x), Math.floor(q.y)) === LADDER && q.air) { q.y = Math.floor(q.y) + 1; q.vy = 0; if (q.air) { q.air = false; q.chute.visible = false; this.game.audio.play('land'); } }
      if (this.inWater(q.x, q.y)) { q.y = this.look.water.y - 0.5; q.vy = 0; q.air = q.chute.visible = false; }
      q.g.position.set(q.x, q.y, 0.1);
      q.g.rotation.z = q.air ? Math.sin(this.time * 2) * 0.08 : 0;
      const e = this.ents.find((o) => o.state === 'play' && !(o.berries >= 3) && Math.abs(o.body.x - q.x) < 0.95 && q.y - o.body.y < 1.7 && o.body.y - q.y < 1.1);
      if (e && playing) { this.scene.remove(q.g); this.crates = this.crates.filter((o) => o !== q); this.giveBerries(e, 2); }
    }
    for (const b of [...this.berries]) this.updateBerry(b, dt);
    for (const e of this.ents) {
      if (e.state === 'play' && this.inWater(e.body.x, e.body.y)) {
        this.floater(t('castle.splash'), new THREE.Vector3(e.body.x, this.look.water.y + 1, 0.5), '#2f9fd6', 1);
        this.puffs.burst(new THREE.Vector3(e.body.x, this.look.water.y, 0.6), 0xd8f3ff, { count: 16, size: 0.4, life: 0.7, speed: 4, up: 5 });
        this.game.audio.play('splat');
        this.toBubble(e);
      }
      if (!e.berries !== !e.berryMesh) { if (e.berries) e.berryMesh = this.berryMesh(); else { this.scene.remove(e.berryMesh); e.berryMesh = null; } }
      if (e.berryMesh) { e.berryMesh.visible = e.state === 'play'; e.berryMesh.position.set(e.body.x - e.facing * 0.1, e.body.y + 1.75 + Math.sin(this.time * 5) * 0.05, 0.2); }
    }
    for (const f of this.flags) if (f.state === 'dropped' && this.inWater(f.x, f.y)) this.returnFlag(f);
    this.updateGiant(dt, playing);
  },

  giveBerries(e, n) {
    e.berries = Math.min(3, (e.berries || 0) + n);
    if (e.p) this.floater(this.keysFor(e.p, 'castle.berry'), new THREE.Vector3(e.body.x, e.body.y + 2.6, 0.5), e.css, 2.4);
    this.game.audio.play('star');
  },

  /** [B] with a berry in hand throws it, whatever your class; the press does nothing else. True while it is taken. */
  berryInput(e, inp) {
    if (inp.bPressed && e.berries > 0 && this.phase === 'battle') { this.throwBerry(e, inp); e.berryPress = true; }
    const taken = !!e.berryPress;
    if (!inp.b) e.berryPress = false;
    return taken;
  },

  throwBerry(e, inp) {
    e.berries--;
    const up = inp.y > 0.4, down = inp.y < -0.4, side = Math.abs(inp.x) > 0.3 ? Math.sign(inp.x) : e.facing;
    e.ch.squash(1.25);
    this.berries.push({ owner: e, x: e.body.x + (down ? 0 : side * 0.4), y: e.body.y + (down ? 0.3 : 1.1), vx: down ? 0 : side * (up ? 6 : 11.5) + e.body.vx * 0.3, vy: down ? 0 : up ? 15 : 8, t: down ? 0.45 : FUSE, g: this.berryMesh() });
    this.game.audio.play('whoosh');
  },

  updateBerry(b, dt) {
    b.t -= dt;
    for (let i = 0; i < 3; i++) {
      const h = dt / 3, nx = b.x + b.vx * h;
      b.vy -= 24 * h;
      if (this.groundAt(nx, b.y, b.owner.team)) b.vx *= -0.4; else b.x = nx;
      const ny = b.y + b.vy * h;
      if (this.groundAt(b.x, ny - 0.3, b.owner.team) || this.groundAt(b.x, ny + 0.3, b.owner.team)) { b.vy *= -0.35; b.vx *= 0.75; } else b.y = ny;
    }
    const hot = this.ents.some((o) => o.state === 'play' && o.team !== b.owner.team && Math.abs(o.body.x - b.x) < 0.75 && b.y > o.body.y - 0.3 && b.y < o.body.y + 1.7) || this.giant && Math.abs(this.giant.x - b.x) < 1.5 && b.y < this.giant.y + 3.2 && b.y > this.giant.y - 0.5;
    b.g.position.set(b.x, b.y, 0.3);
    b.g.rotation.z -= b.vx * dt * 1.4;
    b.g.scale.setScalar(1 + Math.max(0, Math.sin(b.t * 24)) * (b.t < 0.8 ? 0.3 : 0.1));
    if (this.inWater(b.x, b.y)) { this.scene.remove(b.g); this.berries = this.berries.filter((o) => o !== b); return; }
    if (b.t <= 0 || hot && b.t < FUSE - 0.08) this.boom(b);
  },

  boom(b) {
    this.scene.remove(b.g);
    this.berries = this.berries.filter((o) => o !== b);
    const at = new THREE.Vector3(b.x, b.y, 0.6);
    this.floater(t('castle.boom'), new THREE.Vector3(b.x, b.y + 1.2, 0.5), '#7b2fbf', 1);
    this.puffs.burst(at, 0xd9b8ff, { count: 26, size: 0.8, life: 0.8, speed: 6 });
    this.confetti.burst(at, 0, { count: 24, speed: 8, up: 4, colors: [0x7b2fbf, 0xc77dff, COLORS.gold, COLORS.white], life: 0.9, size: 0.16 });
    this.game.audio.play('break');
    this.game.audio.play('thud');
    this.shake = 0.35;
    const cc = colOf(b.x), rr = Math.floor(b.y);
    for (let c = cc - 3; c <= cc + 3; c++) for (let r = rr - 3; r <= rr + 3; r++) {
      if (c < 0 || c >= COLS || r < 1 || r >= ROWS) continue;
      const ty = this.tile[idx(c, r)], d = Math.hypot(cellX(c) + 0.5 - b.x, r + 0.5 - b.y);
      if (d < BLAST && [DIRT, WOOD, DOOR, LADDER, PAD].includes(ty)) this.breakTile(c, r);
      else if (d < BLAST && (ty === CASTLE || ty === STONE)) this.damageTile(c, r, 0.55);
    }
    for (const o of this.ents) {
      const dx = o.body.x - b.x, dy = o.body.y + 0.6 - b.y, d = Math.hypot(dx, dy);
      if (o.state !== 'play' || d > BLAST + 0.6) continue;
      const dir = Math.sign(dx) || 1;
      if (o.team !== b.owner.team) this.hit(o, b.owner, { dir, big: d < 1.5, arrowVx: dir });
      else { o.body.vy = Math.max(o.body.vy, 19); o.body.vx += dir * Math.min(6, Math.abs(dx) * 6); o.body.grounded = false; o.bounced = true; o.ch.squash(1.4); }
    }
    if (this.giant && Math.hypot(this.giant.x - b.x, this.giant.y + 1.5 - b.y) < BLAST + 1.6) this.hitGiant(b.owner, 3);
  },

  // ---------- the Big Grumble ----------

  wakeGiant() {
    const lead = this.score[0] === this.score[1] ? (Math.random() < 0.5 ? 0 : 1) : this.score[0] > this.score[1] ? 0 : 1;
    const g = new THREE.Group(), m = makeGrumble(0x7b6cf6);
    m.scale.setScalar(3.4);
    g.add(m);
    for (const s of [-1, 1]) { const h = mesh(geo('horn', () => new THREE.ConeGeometry(0.28, 0.9, 10)), toon(COLORS.cream), s * 0.75, 3.1, 0); h.rotation.z = -s * 0.45; g.add(h); }
    const sash = mesh(geo('sash', () => new THREE.TorusGeometry(1.3, 0.14, 8, 28).rotateX(Math.PI / 2)), toon(TEAM_COLORS[lead]), 0, 0.85, 0);
    g.add(sash);
    this.scene.add(g);
    const body = { x: 0, y: ROWS + 2, w: 2.6, h: 3 };
    this.giant = { g, m, sash, foe: lead, hp: GIANT_HP, x: 0, y: ROWS + 2, vy: 0, smash: 0, bop: 0, turnT: 0, sq: 1, state: 'play', body, tag: this.game.ui.label('label player-tag') };
    this.game.ui.toast(t('castle.giant', { team: t(`ball.team.${lead}`) }), 3400);
    this.game.audio.play('fanfare');
  },

  hitGiant(by, n) {
    const q = this.giant;
    if (!q || q.turnT > 0 || q.hurt > 0) return;
    const at = new THREE.Vector3(q.x, q.y + 3.4, 0.8);
    if (by.team !== q.foe) { this.floater(t('castle.giantLikes'), at, TEAM_CSS[by.team], 0.9); q.hurt = 0.4; return; }
    q.hp -= n; q.hurt = 0.25; q.sq = 0.8;
    this.puffs.burst(at.setY(q.y + 1.6), 0xffffff, { count: 8, size: 0.4, life: 0.4 });
    this.game.audio.play('boing');
    if (q.hp > 0) return;
    q.foe = 1 - q.foe; q.hp = GIANT_HP; q.turnT = 1.6;
    q.sash.material = toon(TEAM_COLORS[q.foe]);
    this.game.ui.toast(t('castle.giantTurn', { team: t(`ball.team.${q.foe}`) }), 2600);
    this.game.audio.play('dizzy');
  },

  updateGiant(dt, playing) {
    const q = this.giant;
    if (!q) return;
    const dir = q.foe === 0 ? -1 : 1, home = this.flags[q.foe];
    q.turnT -= dt; q.smash -= dt; q.bop -= dt; q.hurt -= dt;
    q.sq += (1 - q.sq) * Math.min(1, dt * 8);
    q.vy = Math.max(-20, q.vy - 32 * dt);
    let y = q.y + q.vy * dt, on = false;
    const solid = (x, h) => this.groundAt(x, h);
    for (const s of [-0.9, 0, 0.9]) if (q.vy <= 0 && solid(q.x + s, y) && !solid(q.x + s, Math.floor(y) + 1)) { y = Math.max(y, Math.floor(y) + 1); on = true; }
    const w = this.look.water;
    if (w && this.inWater(q.x, y + 0.6) && q.vy <= 0) { y = w.y - 1; on = true; }
    if (on) { if (q.vy < -12) { this.shake = 0.4; this.game.audio.play('thud'); this.puffs.burst(new THREE.Vector3(q.x, y, 0.8), 0xfff3dc, { count: 18, size: 0.6, life: 0.7, speed: 5 }); } q.vy = 0; }
    q.y = y;
    if (playing && q.turnT <= 0) {
      // what is in front of him: pieces and walls get smashed, a hill is climbed, a high bank is jumped
      const c = colOf(q.x + dir * 1.35), foot = Math.floor(q.y + 0.1), wall = [];
      for (let r = foot; r <= foot + 2; r++) if (solid(cellX(c) + 0.5, r + 0.5)) wall.push(r);
      const soft = wall.filter((r) => [WOOD, DOOR, PAD, CASTLE].includes(this.tileAt(c, r)));
      if (!wall.length || wall.length === 1 && wall[0] === foot && !soft.length) { q.x += dir * 1.45 * dt; if (wall.length && on) q.y = foot + 1; } else if (soft.length) {
        if (q.smash <= 0) { q.smash = 0.55; q.sq = 1.2; for (const r of soft) this.damageTile(c, r, this.tileAt(c, r) === CASTLE ? 0.34 : 0.6); this.game.audio.play('thud'); this.shake = 0.12; }
      } else if (on) { q.vy = 21; this.game.audio.play('boing'); } else q.x += dir * 2.4 * dt;
      for (const e of this.ents) {
        const dx = e.body.x - q.x;
        if (e.state !== 'play' || e.team !== q.foe || q.bop > 0 || dx * dir < 0.2 || Math.abs(dx) > 1.75 || e.body.y > q.y + 2.6 || e.body.y < q.y - 0.8) continue;
        q.bop = 1.1; q.sq = 1.25;
        this.hit(e, null, { dir, big: false, arrowVx: dir });
      }
      if (Math.abs(q.x - home.homeX) < 1.3) {
        // at the flag: he throws it out onto the field, and turns round
        if (home.state === 'home') { home.state = 'dropped'; home.x = q.x - dir * 9.5; home.y = G + 6; home.vy = 4; home.dropT = 10; this.game.ui.toast(t('castle.giantFlag', { team: t(`ball.team.${q.foe}`) }), 2600); this.game.audio.play('whoosh'); }
        q.foe = 1 - q.foe; q.hp = GIANT_HP; q.turnT = 1.2; q.sash.material = toon(TEAM_COLORS[q.foe]);
      }
    }
    q.x = THREE.MathUtils.clamp(q.x, -COLS / 2 + 1.5, COLS / 2 - 1.5);
    q.body.x = q.x; q.body.y = q.y;
    q.g.position.set(q.x, q.y + (on && q.turnT <= 0 ? Math.abs(Math.sin(this.time * 6)) * 0.14 : 0), 0);
    q.g.scale.set(1 / Math.sqrt(q.sq), q.sq, 1 / Math.sqrt(q.sq));
    q.m.rotation.y += ((q.turnT > 0 ? this.time * 9 : dir * 0.9) - q.m.rotation.y) * Math.min(1, dt * 8);
    if (q.tag.dataset.k !== `${q.foe}${q.hp}`) { q.tag.dataset.k = `${q.foe}${q.hp}`; q.tag.innerHTML = `<span style="display:inline-block;width:5em;height:.6em;border-radius:9px;background:rgba(43,35,64,.25);overflow:hidden"><i style="display:block;height:100%;width:${Math.max(0, (100 * q.hp) / GIANT_HP)}%;background:${TEAM_CSS[q.foe]}"></i></span>`; }
    if (this.state === 'play') this.game.ui.place(q.tag, new THREE.Vector3(q.x, q.y + 3.9, 0.3), this.camera); else q.tag.style.display = 'none';
  },

  /** Swords and arrows on the Big Grumble. */
  swordGiant(e, reach, big) { const q = this.giant, dx = q && (q.x - e.body.x) * e.facing; if (q && dx > -0.5 && dx < reach + 1.3 && e.body.y - q.y < 3 && q.y - e.body.y < 1.6) this.hitGiant(e, big ? 2 : 1); },
  arrowGiant(a, x, y) { const q = this.giant; if (!q || Math.abs(x - q.x) > 1.3 || y < q.y || y > q.y + 3) return false; this.hitGiant(a.owner, 1); return true; },

  // ---------- grumble guards on these fields ----------

  /** Their extra wits: turn the giant, fetch berries now and then, throw them, and mend the bridge instead of walking into the river. */
  guardWits(e, inp, dt) {
    const b = e.body, q = this.giant;
    if (q && q.foe === e.team && !e.carrying && e.mode === 'guard' && Math.abs(q.x - this.flags[e.team].homeX) < 26) {
      e.target = null;
      const d = q.x - b.x;
      inp.x = Math.abs(d) > 1.7 ? Math.sign(d) : 0;
      if (Math.abs(d) < 2.4) { e.facing = Math.sign(d) || 1; e.giantT = (e.giantT || 0) - dt; if (e.giantT <= 0) { e.giantT = 1; this.swing(e, false); } }
    } else if (!e.carrying && e.mode === 'raid' && !e.berries && this.crates[0] && !this.crates[0].air && Math.abs(this.crates[0].y - b.y) < 3) inp.x = Math.sign(this.crates[0].x - b.x);
    if (e.berries > 0) {
      const foe = this.ents.find((o) => o.team !== e.team && o.state === 'play' && Math.abs(o.body.x - b.x) > 3 && Math.abs(o.body.x - b.x) < 8 && Math.abs(o.body.y - b.y) < 3.5);
      e.throwT = (e.throwT ?? 1) - dt;
      if (e.throwT <= 0 && (foe || e.stuckT > 0.5)) { e.throwT = 1.6; if (foe) e.facing = Math.sign(foe.body.x - b.x); this.throwBerry(e, { x: e.facing, y: 0 }); }
    }
    // the edge of the water: stop, and lay a plank
    const w = this.look.water, dir = Math.sign(inp.x);
    if (w && dir && b.grounded) {
      const x = b.x + dir * 0.75, c = colOf(x), foot = Math.floor(b.y + 0.1) - 1;
      if (Math.abs(cellX(c) + 0.5) < -cellX(w.from)) {
        let open = true;
        for (let r = foot; r >= 2; r--) if (this.solidFor(c, r, e.team)) open = false;
        if (open) { inp.x = 0; inp.aPressed = inp.a = false; b.vx *= 0.5; e.stuckT = 0; e.plankT = (e.plankT || 0) + dt; if (e.plankT > 0.7) { e.plankT = 0; this.setTile(c, Math.min(foot, 8), WOOD, -1); this.game.audio.play('land'); } }
      }
    }
  },
};
