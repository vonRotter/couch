import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addStrings, t } from '../../core/i18n.js';
import { PLAYER_COLORS, toon, sharedGeo } from '../../core/palette.js';
import { put } from './place.js';

// The treehouse (Our place). The only way up is a lift that somebody else winds: hold [B] at the wheel while a friend
// stands in the basket. Up there: a wheel of its own for the last one, a bucket of water balloons ([B] takes one; they
// burst on the ground or on a friend, and all that happens is that you get wet), a rope slide that ends over the
// trampoline, and the group's flag with a stripe for everybody who has won a crate.

addStrings({
  en: { 'tr.wind': 'hold [B]: wind the lift', 'tr.basket': 'Stand in the basket, and a friend winds you up', 'tr.bucket': '[B]: a water balloon', 'tr.zip': '[B]: rope slide!', 'tr.splash': 'Splash!', 'tr.top': 'Balloons, a rope slide, and your flag' },
  no: { 'tr.wind': 'hold [B]: sveiv opp heisen', 'tr.basket': 'Still deg i kurven, så sveiver en venn deg opp', 'tr.bucket': '[B]: en vannballong', 'tr.zip': '[B]: taubane!', 'tr.splash': 'Plask!', 'tr.top': 'Ballonger, taubane og flagget deres' },
});

const H = 4.1, R = 2.75;
const LIFT = { x: 2.1, z: 3.1 }, WHEEL = { x: 4.3, z: 2.5 }, TOPWHEEL = { x: 0.7, z: 1.9 }, BUCKET = { x: -1.5, z: 1.2 }, ZIP = { x: 2.25, z: 0.3 };
const TX = 0.95, TZ = -1.45, HUT = { x: -1.05, z: -0.75 }; // the trunk (behind), and the little hut beside it
const cyl = (k, a, b, h, n = 14) => sharedGeo(`tr-${k}`, () => new THREE.CylinderGeometry(a, b, h, n));
const bx = (k, w, h, d, r = 0.04) => sharedGeo(`tr-${k}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
const ball = (k, r) => sharedGeo(`tr-${k}`, () => new THREE.SphereGeometry(r, 14, 10));
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

function rope(g, a, b, r, mat) {
  const m = new THREE.Mesh(cyl('rope', 1, 1, 1, 6), mat), d = _q.copy(b).sub(a);
  m.scale.set(r, d.length(), r); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(UP, d.clone().normalize());
  g.add(m);
  return m;
}
function wheel(g, x, y, z) {
  const w = new THREE.Group(); w.position.set(x, y, z);
  const rim = put(w, sharedGeo('tr-rim', () => new THREE.TorusGeometry(0.42, 0.07, 8, 24)), toon(0xff8c42)); rim.position.z = 0.1;
  for (let i = 0; i < 2; i++) { const s = put(w, bx('spoke', 0.8, 0.07, 0.07, 0.02), toon(0xffc93c), 0, 0, 0.1); s.rotation.z = i * Math.PI / 2; }
  put(w, cyl('hub', 0.09, 0.09, 0.3, 10), toon(0x8d94a8)).rotation.x = Math.PI / 2;
  g.add(w);
  return w;
}

export function makeTreehouse(scene, tramp) {
  // part 1: the big tree; part 2: the platform and the house; part 3: the lift, the bucket, the rope slide and the flag
  const big = new THREE.Group(), house = new THREE.Group(), gear = new THREE.Group();
  const trunk = put(big, cyl('trunk', 0.72, 1.15, 7.4), toon(0x8a5a36), TX, 3.7, TZ);
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4, m = put(big, sharedGeo('tr-root', () => new THREE.ConeGeometry(0.4, 1.7, 8)), toon(0x7a4d2e), TX + Math.sin(a) * 1.1, 0.2, TZ + Math.cos(a) * 1.1); m.rotation.set(Math.cos(a) * 1.15, 0, -Math.sin(a) * 1.15); }
  [[TX, 8.7, TZ - 0.6, 2.0, 0x58b947], [TX - 1.7, 8.0, TZ - 1.5, 1.45, 0x4aa83c], [TX + 1.7, 7.8, TZ - 0.6, 1.5, 0x66c454], [TX, 7.5, TZ - 2.0, 1.6, 0x4aa83c]].forEach(([x, y, z, r, c], i) => { const m = put(big, ball(`leaf${i}`, r), toon(c), x, y, z); m.scale.y = 0.82; });
  const floorM = new THREE.MeshToonMaterial({ color: 0xd9a066, transparent: true }), rimM = new THREE.MeshToonMaterial({ color: 0xa8713f, transparent: true });
  put(house, cyl('floor', R, R, 0.18, 32), floorM, 0, H - 0.09, 0); put(house, cyl('floorRim', R + 0.06, R + 0.06, 0.12, 32), rimM, 0, H - 0.2, 0);
  for (let i = 0; i < 3; i++) { const a = [2.3, -2.3, 0.1][i], m = put(house, cyl('strut', 0.09, 0.12, 2.6, 8), rimM, Math.sin(a) * 1.2 + TX * 0.5, H - 1.2, Math.cos(a) * 1.2 + TZ * 0.4); m.rotation.set(Math.cos(a) * 0.72, 0, -Math.sin(a) * 0.72); }
  // a little hut beside the trunk, open to the front
  put(house, bx('hutBack', 2.0, 1.5, 0.12), toon(0xe5b47e), HUT.x, H + 0.75, HUT.z - 0.7); for (const s of [-1, 1]) put(house, bx('hutSide', 0.12, 1.5, 1.3), toon(0xdba86c), HUT.x + s * 0.95, H + 0.75, HUT.z - 0.05);
  const roof = put(house, sharedGeo('tr-roof', () => { const q = new THREE.ConeGeometry(1.75, 1.05, 4); q.rotateY(Math.PI / 4); return q; }), toon(0xff5d73), HUT.x, H + 2.0, HUT.z); roof.scale.z = 0.85;
  // the railing, with gaps for the lift and the slide
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, x = Math.sin(a) * (R - 0.1), z = Math.cos(a) * (R - 0.1); if (z < -1.6 || Math.hypot(x - LIFT.x * 0.72, z - LIFT.z * 0.72) < 0.95 || (x > 2.2 && Math.abs(z - ZIP.z) < 0.9)) continue; put(house, cyl('rail', 0.05, 0.05, 0.6, 6), toon(0xa8713f), x, H + 0.3, z); }
  // the lift
  const basket = new THREE.Group(); basket.position.set(LIFT.x, 0, LIFT.z);
  put(basket, cyl('bfloor', 0.85, 0.75, 0.14, 20), toon(0xc98f55), 0, 0.07, 0); const br = put(basket, sharedGeo('tr-brim', () => new THREE.TorusGeometry(0.88, 0.06, 8, 26)), toon(0xffc93c), 0, 0.34, 0); br.rotation.x = Math.PI / 2;
  gear.add(basket);
  const beam = new THREE.Group(); gear.add(beam);
  put(beam, bx('beam', 0.16, 0.16, 3.0), toon(0x8a5a36), LIFT.x * 0.93, H + 3.1, LIFT.z - 1.35).rotation.x = 0; put(beam, cyl('beamPost', 0.09, 0.09, 3.1, 8), toon(0x8a5a36), LIFT.x * 0.93, H + 1.55, 0.35);
  const winch = new THREE.Group(); gear.add(winch);
  put(winch, bx('wpost', 0.24, 1.1, 0.24), toon(0x8a5a36), WHEEL.x, 0.55, WHEEL.z - 0.16);
  const w1 = wheel(winch, WHEEL.x, 1.0, WHEEL.z), w2 = wheel(gear, TOPWHEEL.x, H + 0.75, TOPWHEEL.z);
  put(gear, bx('wpost2', 0.16, 0.8, 0.16), toon(0x8a5a36), TOPWHEEL.x, H + 0.4, TOPWHEEL.z - 0.12);
  const bucket = new THREE.Group(); bucket.position.set(BUCKET.x, H, BUCKET.z); gear.add(bucket);
  put(bucket, cyl('bucket', 0.42, 0.32, 0.5, 18), toon(0x4cc9f0), 0, 0.25, 0); [0xff5d73, 0xffc93c, 0x3ddc97, 0x9b5de5].forEach((c, i) => put(bucket, ball('bl', 0.17), toon(c), Math.sin(i * 1.6) * 0.18, 0.52, Math.cos(i * 1.6) * 0.18));
  const flag = new THREE.Group(); flag.position.set(HUT.x, H + 2.2, HUT.z); gear.add(flag);
  put(flag, cyl('fpole', 0.05, 0.05, 3.4, 8), toon(0xffffff), 0, 1.2, 0);
  return { parts: [big, house, gear], moves: [basket, w1, w2, flag], basket, w1, w2, flag, floorM, rimM, lift: 0, open: openTree, useB: treeB, busy: zipping, leave: zipOff, update: updateTree, sign: treeSign, trunk, tramp };
}

function openTree(S) {
  this.obstacles.push({ x: S.x + TX, z: S.z + TZ, r: 1.05 }, { x: S.x + WHEEL.x, z: S.z + WHEEL.z - 0.16, r: 0.2, top: 1.4 });
  this.obstacles.push({ x: S.x, z: S.z, r: R, top: H, deck: true });
  S.deck = { x: S.x + LIFT.x, z: S.z + LIFT.z, hw: 0.8, hd: 0.8, top: 0.14 };
  this.decks.push(S.deck);
  S.rope = rope(S.g, new THREE.Vector3(LIFT.x, 0.3, LIFT.z), new THREE.Vector3(LIFT.x * 0.93, H + 3.1, LIFT.z), 0.03, toon(0xffffff));
  // the rope slide: from beside the hut to right over the trampoline
  S.from = new THREE.Vector3(S.x + ZIP.x, H + 2.0, S.z + ZIP.z); S.to = new THREE.Vector3(S.tramp.x, 3.3, S.tramp.z);
  const g = new THREE.Group(); this.scene.add(g);
  rope(g, S.from, _p.copy(S.to).setX(S.to.x + 1.9).setZ(S.to.z + 1.9 * (S.to.z - S.from.z) / (S.to.x - S.from.x)).clone(), 0.035, toon(0x4a4458));
  put(g, cyl('zpost', 0.1, 0.12, 2.1, 8), toon(0x8a5a36), S.from.x, H + 1.0, S.from.z);
  put(g, cyl('zpost2', 0.1, 0.14, 3.5, 8), toon(0x8a5a36), S.to.x + 1.9, 1.6, S.to.z + 1.9 * (S.to.z - S.from.z) / (S.to.x - S.from.x));
  this.obstacles.push({ x: S.to.x + 1.9, z: S.to.z + 1.9 * (S.to.z - S.from.z) / (S.to.x - S.from.x), r: 0.2 });
  // the flag: a stripe for everybody who has won a crate here
  const cols = this.P.colors.length ? this.P.colors : [0], n = cols.length;
  S.cloth = cols.map((c, i) => { const m = put(S.flag, sharedGeo(`tr-str${n}`, () => { const q = new THREE.PlaneGeometry(1.7, 1.1 / n, 8, 1); q.translate(0.85, 0, 0); return q; }), new THREE.MeshToonMaterial({ color: PLAYER_COLORS[c]?.hex ?? 0xffffff, side: THREE.DoubleSide }), 0.04, 2.78 - ((i + 0.5) / n) * 1.1, 0); return m; });
}

const by = (e, S, q, d) => Math.hypot(e.x - S.x - q.x, e.z - S.z - q.z) < d;
const high = (e) => e.y > H - 0.4;

function treeSign(S, ents) {
  const near = ents.filter((e) => Math.hypot(e.x - S.x, e.z - S.z) < 7);
  if (!near.length) return '';
  const up = near.some(high), line = near.some((e) => high(e) && by(e, S, ZIP, 1.1)) ? 'tr.zip' : near.some((e) => high(e) && by(e, S, BUCKET, 1.2)) ? 'tr.bucket'
    : near.some((e) => by(e, S, WHEEL, 1.4) || (high(e) && by(e, S, TOPWHEEL, 1.0))) ? 'tr.wind' : up ? 'tr.top' : 'tr.basket';
  if (up) S.labelPos.set(S.x, H + 5.4, S.z); else S.labelPos.set(S.x + WHEEL.x + 0.6, 2.7, S.z + WHEEL.z);
  return `${t('place.tree')}<small>${t(line)}</small><small>${this.builtLine('tree')}</small>`;
}

function treeB(e, S) {
  if ((!high(e) && by(e, S, WHEEL, 1.4)) || (high(e) && by(e, S, TOPWHEEL, 1.0))) { e.winding = true; return 'wind'; }
  if (!high(e)) return null;
  if (by(e, S, ZIP, 1.1)) { Object.assign(e, { busy: 'zip', busyAt: 'tree', zipT: 0, on: null, vx: 0, vz: 0, vy: 0 }); this.game.audio.play('whoosh'); return 'zip'; }
  if (by(e, S, BUCKET, 1.2)) {
    const m = new THREE.Group(), b = put(m, ball('wb', 0.34), toon(PLAYER_COLORS[Math.floor(Math.random() * PLAYER_COLORS.length)].hex)); b.scale.y = 1.12; put(m, sharedGeo('tr-knot', () => new THREE.ConeGeometry(0.08, 0.12, 6)), toon(0xffffff), 0, 0.42, 0).rotation.x = Math.PI;
    this.scene.add(m);
    const toy = { mesh: m, x: e.x, y: e.y + 1.8, z: e.z, vx: 0, vy: 0, vz: 0, r: 0.34, holder: e, thrower: null, flyT: 9, balloon: true };
    this.toys.push(toy); e.carry = toy;
    e.ch.squash(1.2); this.game.audio.play('bubble');
    return 'pick';
  }
  return null;
}

/** A water balloon meets the ground or a friend: called every frame it flies. Returns whether it burst. */
export function balloonBurst(b, prevY) {
  if (b.flyT < 0.08) return false;
  const { floor } = this.floorAt(b.x, b.z, prevY - b.r);
  let hit = null;
  for (const e of this.entities.values()) if (!(e === b.thrower && b.flyT < 0.6) && Math.hypot(e.x - b.x, e.z - b.z) < 0.75 && b.y > e.y - 0.1 && b.y < e.y + 1.6) hit = e;
  if (!hit && b.y - b.r > floor + 0.02) return false;
  _p.set(b.x, Math.max(floor + 0.2, b.y), b.z);
  this.puffs.burst(_p, 0x7fd8ff, { count: 26, speed: 6, size: 0.24, up: 4, life: 0.7 });
  this.game.audio.play('splat');
  this.emotes.floatText(_p, t('tr.splash'), { css: '#1aa7d8' });
  for (const e of this.entities.values()) if (Math.hypot(e.x - b.x, e.z - b.z) < 1.5 && Math.abs(e.y - b.y) < 1.8) { e.wet = 2.6; e.ch.squash(0.6); if (e === hit && !e.busy && !e.heldBy) { e.vy = Math.max(e.vy, 5); e.grounded = false; } }
  this.scene.remove(b.mesh);
  this.toys = this.toys.filter((q) => q !== b);
  return true;
}

function zipping(e, inp, dt, S) {
  const d = S.from.distanceTo(S.to), was = e.zipT;
  e.zipT += (dt * (3 + e.zipT * 9)) / d * 1.0 + dt * 0.12; // faster and faster
  const k = Math.min(1, e.zipT);
  _p.copy(S.from).lerp(S.to, k); _p.y -= Math.sin(k * Math.PI) * 0.5;
  e.x = _p.x; e.y = _p.y - 1.45; e.z = _p.z;
  e.ch.targetYaw = Math.atan2(S.to.x - S.from.x, S.to.z - S.from.z);
  e.ch.group.position.set(e.x, e.y, e.z);
  e.ch.update(dt, { moving: 0, grounded: false, vy: 4 });
  e.ch.pivot.rotation.x = -0.35 + Math.sin(this.time * 5) * 0.1;
  if (Math.floor(was * 6) !== Math.floor(e.zipT * 6)) this.game.audio.noise(0.14, { vol: 0.05, freq: 2400 + e.zipT * 1500 });
  if (k >= 1 || inp.aPressed) zipOff.call(this, e, S);
}

function zipOff(e) {
  e.busy = null; e.vy = 2; e.vx = 1.5; e.vz = 1.5; e.grounded = false; e.ch.pivot.rotation.x = 0;
}

function updateTree(dt, S, ents) {
  // the lift: up while somebody winds, else slowly down
  let wind = 0;
  for (const e of ents) if (e.winding) { if (this.input(e.p)?.b && !e.busy && !e.heldBy && (by(e, S, WHEEL, 1.7) || (high(e) && by(e, S, TOPWHEEL, 1.3)))) { wind++; e.ch.pivot.rotation.x = 0.2 + Math.sin(this.time * 10) * 0.12; } else { e.winding = false; e.ch.pivot.rotation.x = 0; } }
  const max = H + 0.02 - 0.14, old = S.lift, riders = ents.filter((e) => e.grounded && Math.abs(e.y - S.deck.top) < 0.12 && Math.abs(e.x - S.deck.x) < 0.95 && Math.abs(e.z - S.deck.z) < 0.95);
  S.lift = THREE.MathUtils.clamp(S.lift + dt * (wind ? 1.35 + 0.5 * (wind - 1) : old > 0 ? -0.55 : 0), 0, max);
  const dy = S.lift - old;
  S.basket.position.y = S.lift; S.deck.top = S.lift + 0.14;
  for (const e of riders) { e.y = S.deck.top; e.vy = 0; }
  if (dy) { S.w1.rotation.z += dy * 3.5; S.w2.rotation.z += dy * 3.5; S.clickT = (S.clickT || 0) + Math.abs(dy); if (S.clickT > 0.34) { S.clickT = 0; this.game.audio.tone(dy > 0 ? 500 + S.lift * 60 : 300, 0.03, { type: 'square', vol: 0.03 }); } }
  if (dy > 0 && S.lift === max) this.game.audio.play('rescue');
  const a = _p.set(LIFT.x, S.lift + 0.3, LIFT.z), b = _q.set(LIFT.x * 0.93, H + 3.1, LIFT.z), len = a.distanceTo(b);
  S.rope.scale.y = len; S.rope.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, LIFT.z);
  // somebody under the platform: see through it
  const under = ents.some((e) => e.y < H - 1 && Math.hypot(e.x - S.x, e.z - S.z + 1.6) < R + 0.7), want = under ? 0.32 : 1;
  for (const m of [S.floorM, S.rimM]) { m.opacity += (want - m.opacity) * Math.min(1, dt * 6); m.depthWrite = m.opacity > 0.9; }
  S.cloth.forEach((m, i) => { m.rotation.y = Math.sin(this.time * 2.1 + i * 0.12) * 0.22; m.scale.x = 0.96 + Math.sin(this.time * 3 + i * 0.2) * 0.04; });
  for (const e of ents) if (e.wet > 0) { e.wet -= dt; if (Math.random() < dt * 14) this.puffs.burst(_p.set(e.x, e.y + 0.7, e.z), 0x7fd8ff, { count: 1, size: 0.13, speed: 1.6, up: 1.4, life: 0.5 }); if (e.wet > 1.8 && !e.act) e.ch.pivot.rotation.z = Math.sin(this.time * 34) * 0.09; else if (e.wet > 1.7) e.ch.pivot.rotation.z = 0; }
}
