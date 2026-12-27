import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addStrings, t, tFor } from '../../core/i18n.js';
import { COLORS, PLAYER_COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { put, BRIDGE_DIR as D } from './place.js';

// The bridge and the bean cannon (Our place). The bridge leads to an islet with a cannon that takes two: one climbs in
// ([B] at the mouth), the other stands behind it ([B]), turns it and sets the distance with the stick, sees the spot it
// would land on, and fires with [B]. The one who flies can still steer a little. A target lies somewhere on the big
// island; right on it counts, and it moves to a new place.

addStrings({
  en: { 'cn.in': '[B] at the mouth: climb in', 'cn.behind': '[B] behind it: aim', 'cn.aim': 'stick: aim · [B]: fire! · [A]: step away', 'cn.aimEmpty': 'stick: aim · it needs a bean inside', 'cn.inside': 'wait for it... · [A]: climb out', 'cn.boom': 'BOOM!', 'cn.bull': 'Right on the target! ({n})', 'cn.near': '{n} m from the target', 'cn.two': 'It takes two', 'cn.steer': 'steer!' },
  no: { 'cn.in': '[B] ved munningen: klatre inn', 'cn.behind': '[B] bak den: sikt', 'cn.aim': 'stikke: sikt · [B]: fyr av! · [A]: gå bort', 'cn.aimEmpty': 'stikke: sikt · den trenger en bønne', 'cn.inside': 'vent på det... · [A]: klatre ut', 'cn.boom': 'BOM!', 'cn.bull': 'Midt i blinken! ({n})', 'cn.near': '{n} m fra blinken', 'cn.two': 'Det må to til', 'cn.steer': 'styr!' },
});

const IR = 6, ALONG = 58.5, G = 32;
const BACK = Math.atan2(-D.x, -D.z); // the way home, over the big island
const cyl = (k, a, b, h, n = 16) => sharedGeo(`cn-${k}`, () => new THREE.CylinderGeometry(a, b, h, n));
const bx = (k, w, h, d, r = 0.05) => sharedGeo(`cn-${k}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
const _p = new THREE.Vector3();
const TARGETS = [[-6, 24], [10, 22], [-22, 4], [22, -3], [12, -22], [-12, -21], [0, -31], [-28, -4], [28, 5], [-9, -13], [10, -13], [-20, 12]];

/** The whole building sits at the bridge's start; along: metres out from the island's middle. */
export function makeBridge() {
  const from = 41.4, at = (g, along, side = 0) => { g.position.set(D.x * (along - from) + D.z * side, 0, D.z * (along - from) - D.x * side); g.rotation.y = Math.atan2(D.x, D.z); return g; };
  const near = new THREE.Group(), isle = new THREE.Group(), gun = new THREE.Group();
  for (let i = 0; i < 13; i++) {
    const p = at(new THREE.Group(), 44.4 + i * 0.68), arch = Math.sin((i / 12) * Math.PI) * 0.12;
    put(p, bx('plank', 2.1, 0.13, 0.58), toon(i % 3 === 1 ? 0xb87a48 : 0xc98f55), 0, -0.05 + arch, 0);
    if (i % 3 === 0) for (const s of [-1, 1]) { put(p, cyl('post', 0.09, 0.11, 2.0, 8), toon(0x8a5a32), s * 1.02, -0.2, 0); put(p, sharedGeo('cn-knob', () => new THREE.SphereGeometry(0.13, 10, 8)), toon(0xffc93c), s * 1.02, 0.85, 0); }
    if (i % 3 !== 0) for (const s of [-1, 1]) put(p, bx('hand', 0.07, 0.07, 0.7, 0.03), toon(COLORS.white), s * 1.02, 0.58, 0);
    near.add(p);
  }
  const land = at(new THREE.Group(), ALONG);
  put(land, cyl('sand', IR + 0.9, IR + 1.6, 1.2, 40), toon(COLORS.sand), 0, -0.72, 0, false); put(land, cyl('grass', IR - 0.1, IR + 0.3, 1, 40), toon(COLORS.grass), 0, -0.5, 0, false);
  isle.add(land);
  for (const [a, r, h] of [[2.3, 4.7, 2.6], [-2.1, 4.8, 2.1], [2.85, 5.0, 1.8]]) { // palms, at the back
    const p = new THREE.Group(), o = at(new THREE.Group(), ALONG); p.position.copy(o.position).add(_p.set(Math.sin(a + BACK) * r, 0, Math.cos(a + BACK) * r));
    const tr = put(p, cyl('palm', 0.13, 0.2, 1, 8), toon(0xa8713f), 0.1, h / 2, 0); tr.scale.y = h; tr.rotation.z = -0.1;
    for (let i = 0; i < 6; i++) { const l = put(p, sharedGeo('cn-leaf', () => { const q = new THREE.SphereGeometry(0.75, 8, 5); q.scale(1, 0.12, 0.3); q.translate(0.68, 0, 0); return q; }), toon(i % 2 ? 0x4aa83c : 0x66c454), 0.2, h, 0); l.rotation.set(0, i * 1.05, -0.35, 'YXZ'); }
    isle.add(p);
  }
  const mount = at(new THREE.Group(), ALONG); mount.rotation.y = BACK;
  put(mount, cyl('base', 1.15, 1.3, 0.3, 28), toon(0x8d94a8), 0, 0.15, 0);
  for (const s of [-1, 1]) { const w = put(mount, cyl('wheel', 0.62, 0.62, 0.2, 20), toon(0xff5d73), s * 0.72, 0.72, 0); w.rotation.z = Math.PI / 2; const h = put(mount, cyl('whub', 0.2, 0.2, 0.26, 12), toon(0xffc93c), s * 0.72, 0.72, 0); h.rotation.z = Math.PI / 2; }
  const tube = new THREE.Group(); tube.position.y = 0.95; tube.rotation.x = 0.75; mount.add(tube);
  put(tube, cyl('tube', 0.52, 0.66, 2.2, 24), toon(0x3f4a78), 0, 0.55, 0); const lip = put(tube, sharedGeo('cn-lip', () => new THREE.TorusGeometry(0.55, 0.11, 10, 26)), toon(0xffc93c), 0, 1.65, 0); lip.rotation.x = Math.PI / 2;
  put(tube, cyl('dark', 0.44, 0.44, 0.04, 20), toon(COLORS.ink), 0, 1.66, 0, false); put(tube, sharedGeo('cn-butt', () => new THREE.SphereGeometry(0.66, 18, 12)), toon(0x3f4a78), 0, -0.5, 0);
  [0xff5d73, 0x4cc9f0].forEach((c, i) => { const r = put(tube, sharedGeo('cn-band', () => new THREE.TorusGeometry(0.62, 0.05, 8, 26)), toon(c), 0, 0.2 + i * 0.6, 0, false); r.rotation.x = Math.PI / 2; });
  gun.add(mount);
  return { parts: [near, isle, gun], moves: [mount, tube], mount, tube, open: openCannon, useB: cannonB, busy: atCannon, leave: leaveCannon, update: updateCannon, sign: cannonSign };
}

function openCannon(S) {
  S.islet = { x: D.x * ALONG, z: D.z * ALONG, r: IR, along: ALONG };
  this.obstacles.push({ x: S.islet.x, z: S.islet.z, r: 1.25 });
  S.yaw = BACK; S.dist = 46; S.inside = null; S.gunner = null; S.kick = 0;
  S.mark = new THREE.Mesh(new THREE.RingGeometry(0.55, 0.85, 28), basic(0xff3b54, { transparent: true, opacity: 0.9, depthWrite: false })); S.mark.rotation.x = -Math.PI / 2; S.mark.position.y = 0.09; S.mark.visible = false; this.scene.add(S.mark);
  S.target = new THREE.Group(); [[1.5, 0xff5d73], [1.05, 0xffffff], [0.6, 0xff5d73], [0.22, 0xffc93c]].forEach(([r, c], i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 32), toon(c)); m.rotation.x = -Math.PI / 2; m.position.y = 0.05 + i * 0.012; m.receiveShadow = true; S.target.add(m); });
  this.scene.add(S.target);
  moveTarget.call(this, S);
}

function moveTarget(S) {
  const free = TARGETS.filter(([x, z]) => !this.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1.7) && !this.pads.some((p) => Math.hypot(p.x - x, p.z - z) < 4.4) && Math.hypot(x - S.target.position.x, z - S.target.position.z) > 6);
  const [x, z] = free[Math.floor(Math.random() * free.length)] || [0, 24];
  S.target.position.set(x, 0, z);
}

const mouth = (S) => _p.set(S.islet.x + Math.sin(S.yaw) * 1.9, 0, S.islet.z + Math.cos(S.yaw) * 1.9);
const behind = (S) => _p.set(S.islet.x - Math.sin(S.yaw) * 1.95, 0, S.islet.z - Math.cos(S.yaw) * 1.95);

function cannonSign(S, ents) {
  if (!ents.some((e) => Math.hypot(e.x - S.islet.x, e.z - S.islet.z) < 8.5) || S.gunner) return '';
  S.labelPos.set(S.islet.x, 3.6, S.islet.z);
  return `${t('place.bridge')}<small>${S.inside ? t('cn.behind') : t('cn.in')}</small><small>${t('cn.two')}</small>`;
}

function cannonB(e, S) {
  if (Math.hypot(e.x - S.islet.x, e.z - S.islet.z) > IR) return null;
  const q = mouth(S), dm = Math.hypot(e.x - q.x, e.z - q.z), b = behind(S), db = Math.hypot(e.x - b.x, e.z - b.z);
  if (!S.inside && dm < 1.6 && dm <= db) { S.inside = e; Object.assign(e, { busy: 'inside', busyAt: 'bridge', on: null, vx: 0, vz: 0, vy: 0 }); this.game.audio.play('pop'); e.ch.squash(1.3); return 'inside'; }
  if (!S.gunner && db < 1.6) { S.gunner = e; Object.assign(e, { busy: 'aim', busyAt: 'bridge', on: null, vx: 0, vz: 0, vy: 0 }); this.game.audio.play('select'); return 'aim'; }
  return null;
}

function leaveCannon(e, S) {
  if (S.inside === e) S.inside = null;
  if (S.gunner === e) S.gunner = null;
  e.busy = null;
}

/** Where a shot lands: always on the big island. */
function landing(S) {
  let d = S.dist;
  for (; d > 12; d -= 0.5) { const x = S.islet.x + Math.sin(S.yaw) * d, z = S.islet.z + Math.cos(S.yaw) * d; if (Math.hypot(x, z) < 43) return { x, z }; }
  return { x: S.islet.x + Math.sin(S.yaw) * 20, z: S.islet.z + Math.cos(S.yaw) * 20 };
}

function atCannon(e, inp, dt, S) {
  if (e.busy === 'inside') {
    const tilt = S.tube.rotation.x, len = 1.35 + S.kick * 0.2;
    e.x = S.islet.x + Math.sin(S.yaw) * Math.sin(tilt) * len; e.z = S.islet.z + Math.cos(S.yaw) * Math.sin(tilt) * len; e.y = 0.95 + Math.cos(tilt) * len;
    e.ch.targetYaw = S.yaw;
    e.ch.group.position.set(e.x, e.y, e.z);
    e.ch.update(dt, { moving: 0, grounded: true });
    this.hintOver(e, tFor(e.p, 'cn.inside'));
    if (inp.aPressed) { leaveCannon.call(this, e, S); const q = mouth(S); e.x = q.x; e.z = q.z; e.y = 0.6; e.vy = 5; e.grounded = false; this.game.audio.play('jump'); }
    return;
  }
  if (inp.aPressed) { leaveCannon.call(this, e, S); e.vy = 5; e.grounded = false; this.game.audio.play('jump'); return; }
  // the stick moves the landing spot over the ground as the player sees it
  const L = landing(S), nx = L.x + inp.x * dt * 13, nz = L.z - inp.y * dt * 13;
  if (Math.hypot(inp.x, inp.y) > 0.2) {
    const dx = nx - S.islet.x, dz = nz - S.islet.z; let yaw = Math.atan2(dx, dz) - BACK; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
    S.yaw = BACK + THREE.MathUtils.clamp(yaw, -0.72, 0.72); S.dist = THREE.MathUtils.clamp(Math.hypot(dx, dz), 20, 100);
    const l2 = landing(S); S.dist = Math.min(S.dist, Math.hypot(l2.x - S.islet.x, l2.z - S.islet.z) + 0.6);
    S.crank = (S.crank || 0) + dt; if (S.crank > 0.13) { S.crank = 0; this.game.audio.tone(240 + S.dist * 3, 0.03, { type: 'square', vol: 0.025 }); }
  }
  const b = behind(S);
  e.x = b.x; e.z = b.z; e.y = 0; e.ch.targetYaw = S.yaw;
  e.ch.group.position.set(e.x, 0, e.z);
  e.ch.update(dt, { moving: Math.min(1, Math.hypot(inp.x, inp.y)), grounded: true });
  this.hintOver(e, tFor(e.p, S.inside ? 'cn.aim' : 'cn.aimEmpty'));
  if (inp.bPressed) { if (S.inside) fire.call(this, S); else this.game.audio.play('bump'); }
}

function fire(S) {
  const e = S.inside, L = landing(S), d = Math.hypot(L.x - e.x, L.z - e.z), T = 1.35 + d * 0.016;
  leaveCannon.call(this, e, S);
  e.vx = (L.x - e.x) / T; e.vz = (L.z - e.z) / T; e.vy = (0 - e.y) / T + (G * T) / 2;
  e.grounded = false; e.shot = { t: 0, T }; e.ch.squash(1.6);
  S.kick = 1;
  const m = mouth(S); m.y = 2;
  this.puffs.burst(m, 0xffffff, { count: 40, speed: 7, size: 0.55, life: 0.9 }); this.confetti.burst(m, 0, { count: 40, speed: 9, colors: PLAYER_COLORS.map((c) => c.hex) });
  this.game.audio.play('thud'); this.game.audio.play('boing');
  this.emotes.floatText(m, t('cn.boom'), { css: '#ff5d73' });
}

/** A bean in the air from the cannon: flies free of everything, steers a little, lands. Returns true while it flies. */
export function flyShot(e, inp, dt) {
  const f = e.shot;
  f.t += dt;
  e.vx += inp.x * dt * 3.2; e.vz -= inp.y * dt * 3.2;
  e.vy -= G * dt;
  e.x += e.vx * dt; e.z += e.vz * dt; e.y += e.vy * dt;
  e.ch.face(e.vx, e.vz);
  e.ch.group.position.set(e.x, e.y, e.z);
  e.ch.update(dt, { moving: 0, grounded: false, vy: e.vy });
  e.ch.pivot.rotation.x = Math.min(1.35, f.t * 5) + Math.max(0, f.t - f.T * 0.8) * -3; // head first, feet down again before landing
  if (Math.random() < dt * 22) this.puffs.burst(_p.set(e.x, e.y + 0.5, e.z), 0xffffff, { count: 1, size: 0.3, speed: 0.4, up: 0, life: 0.7, gravity: 0 });
  if (f.t > 0.3 && f.t < f.T * 0.75) this.hintOver(e, t('cn.steer'));
  if (e.vy > 0 || e.y > 1.3) return true;
  e.shot = null; e.shotLand = true; e.ch.pivot.rotation.x = 0;
  return false;
}

/** The first touch of the ground after a shot: how near the target? */
export function shotLanded(e) {
  e.shotLand = false;
  const S = this.sites.bridge, q = S.target.position, d = Math.hypot(e.x - q.x, e.z - q.z);
  e.ch.squash(0.55);
  e.vx *= 0.3; e.vz *= 0.3;
  this.game.audio.play('thud');
  this.puffs.burst(_p.set(e.x, 0.2, e.z), 0xffffff, { count: 20, speed: 5, size: 0.4 });
  if (d < 1.55) {
    this.P.bulls = (this.P.bulls || 0) + 1; this.game.roster.save();
    this.game.audio.play('fanfare');
    this.game.ui.toast(t('cn.bull', { n: this.P.bulls }), 2600);
    this.confetti.burst(_p.set(e.x, 1.5, e.z), 0, { count: 60, speed: 8, colors: PLAYER_COLORS.map((c) => c.hex) });
    moveTarget.call(this, S);
  } else if (d < 12) this.game.ui.toast(t('cn.near', { n: d.toFixed(1).replace('.', t('lang.name') === 'Norsk' ? ',' : '.') }), 1800);
}

function updateCannon(dt, S) {
  S.kick = Math.max(0, S.kick - dt * 2.4);
  S.mount.rotation.y = S.yaw;
  S.tube.rotation.x += ((0.95 - 0.35 * (1 - (S.dist - 20) / 80)) - S.tube.rotation.x) * Math.min(1, dt * 6);
  S.tube.position.set(0, 0.95, -S.kick * 0.45);
  S.mark.visible = !!S.gunner;
  if (S.gunner) { const L = landing(S); S.mark.position.set(L.x, 0.09, L.z); S.mark.scale.setScalar(1 + Math.sin(this.time * 6) * 0.1); }
  if (!S.mount.visible) S.mount.visible = true;
  S.target.children[3].scale.setScalar(1 + Math.sin(this.time * 3) * 0.15);
}
