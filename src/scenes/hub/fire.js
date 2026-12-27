import * as THREE from 'three';
import { addStrings, t, tFor } from '../../core/i18n.js';
import { calmOn } from '../../core/assist.js';
import { toon, basic, sharedGeo } from '../../core/palette.js';
import { esc } from '../../core/ui.js';
import { nameList } from '../../core/coop.js';
import { SITES, isBuilt } from '../../core/place.js';
import { put } from './place.js';

// The campfire (Our place). [B] at a log sits down, [A] gets up. When everybody sits, evening falls over the island:
// the sky darkens, fireflies come, and the fire remembers out loud what this group has really won, built and managed
// (core/place.js, the log). Sitting, hold [B] to toast a marshmallow and let go in time: golden is best, and a little
// later it burns. A toasted one is yours to eat ([B]), or a gift: hold the stick toward a friend and press [B].

addStrings({
  en: {
    'fire.sit': 'Sit down: [B]', 'fire.all': 'Everybody sits: evening falls', 'fire.toast': 'hold [B]: toast · [A]: get up', 'fire.eat': '[B]: eat · toward a friend + [B]: give',
    'fire.raw': 'Still cold', 'fire.warm': 'Nice and warm', 'fire.gold': 'Golden!', 'fire.brown': 'Well done', 'fire.burnt': 'Burnt!', 'fire.yum': 'Yum!', 'fire.crunch': 'Crunch...', 'fire.gave': 'For {name}!',
    'fire.m.win': 'Remember when {who} won {what}?', 'fire.m.wins': '{what}, {n} times won. Always a good one.', 'fire.m.built': '{who} built the {what}. It still stands.',
    'fire.m.tower': 'The tallest tower: {n} beans on top of each other.', 'fire.m.bulls': '{n} times right on the target, out of a cannon.', 'fire.m.gigs': '{n} concerts, and the grumbles wanted more.', 'fire.m.five': '{n} high fives so far.', 'fire.m.next': 'What shall we build next?',
    'fire.b.fire': 'campfire', 'fire.b.stage': 'stage', 'fire.b.tree': 'treehouse', 'fire.b.bridge': 'bridge',
  },
  no: {
    'fire.sit': 'Sett deg: [B]', 'fire.all': 'Når alle sitter, faller kvelden på', 'fire.toast': 'hold [B]: grill · [A]: reis deg', 'fire.eat': '[B]: spis · mot en venn + [B]: gi',
    'fire.raw': 'Kald ennå', 'fire.warm': 'God og varm', 'fire.gold': 'Gyllen!', 'fire.brown': 'Godt stekt', 'fire.burnt': 'Brent!', 'fire.yum': 'Nam!', 'fire.crunch': 'Knas...', 'fire.gave': 'Til {name}!',
    'fire.m.win': 'Husker dere da {who} vant {what}?', 'fire.m.wins': '{what}, vunnet {n} ganger. Den er like god hver gang.', 'fire.m.built': '{who} bygde {what}. Den står her ennå.',
    'fire.m.tower': 'Det høyeste tårnet: {n} bønner oppå hverandre.', 'fire.m.bulls': '{n} ganger midt i blinken, skutt ut av en kanon.', 'fire.m.gigs': '{n} konserter, og grumlingene ville ha mer.', 'fire.m.five': '{n} high fives til nå.', 'fire.m.next': 'Hva skal vi bygge neste gang?',
    'fire.b.fire': 'leirbålet', 'fire.b.stage': 'scenen', 'fire.b.tree': 'trehytta', 'fire.b.bridge': 'brua',
  },
});

const SEATS = 6, SEAT_R = 2.25;
const GOLD = [2.6, 4.2], BURN = 6.2; // seconds over the fire (each marshmallow a little different)
const cyl = (k, a, b, h, n = 12) => sharedGeo(`fire-${k}`, () => new THREE.CylinderGeometry(a, b, h, n));
const _p = new THREE.Vector3();
const MALLOW = [[0, 0xffffff], [2.4, 0xffe9b8], [3.4, 0xf2b04a], [4.6, 0xa8642c], [6.2, 0x33251f]];

function mallowColor(v) {
  for (let i = 1; i < MALLOW.length; i++) if (v < MALLOW[i][0]) return new THREE.Color(MALLOW[i - 1][1]).lerp(new THREE.Color(MALLOW[i][1]), (v - MALLOW[i - 1][0]) / (MALLOW[i][0] - MALLOW[i - 1][0]));
  return new THREE.Color(MALLOW.at(-1)[1]);
}

/** The campfire's one part: a ring of stones, logs to sit on, and the wood. */
export function makeFire() {
  const part = new THREE.Group(), seats = [];
  for (let i = 0; i < SEATS; i++) { // (the camera looks from the south: nobody sits with their back to it)
    const a = Math.PI + (i - (SEATS - 1) / 2) * 0.86, x = Math.sin(a) * SEAT_R, z = Math.cos(a) * SEAT_R;
    const log = put(part, cyl('log', 0.3, 0.3, 1.35), toon(i % 2 ? 0x9a6a3f : 0xa8744a), x, 0.26, z);
    log.rotation.set(0, a, Math.PI / 2, 'YXZ');
    seats.push({ x, z, a, who: null });
  }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, s = put(part, sharedGeo('fire-stone', () => new THREE.DodecahedronGeometry(0.24)), toon(i % 2 ? 0x9aa0b4 : 0x7f869c), Math.sin(a) * 0.82, 0.12, Math.cos(a) * 0.82); s.rotation.y = a * 2; }
  for (let i = 0; i < 4; i++) { const w = put(part, cyl('wood', 0.09, 0.11, 1.0, 8), toon(0x7a4d2b), 0, 0.3, 0); w.rotation.set(0.85, (i / 4) * Math.PI * 2, 0, 'YXZ'); w.position.set(Math.sin(i * Math.PI / 2) * 0.22, 0.3, Math.cos(i * Math.PI / 2) * 0.22); }
  return { parts: [part], seats, open: openFire, useB: sitDown, busy: sitting, leave: getUp, update: updateFire, sign: fireSign };
}

function openFire(S) {
  const flame = (r, h, c, y) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), basic(c, { transparent: true, opacity: 0.92 })); m.position.y = y; S.g.add(m); return m; };
  S.flames = [flame(0.46, 1.15, 0xff7a2e, 0.75), flame(0.32, 0.85, 0xffb52e, 0.66), flame(0.17, 0.5, 0xfff0a8, 0.52)];
  S.light = new THREE.PointLight(0xff9a48, 0, 16, 1.1);
  S.light.position.y = 2.4;
  S.g.add(S.light);
  S.flies = Array.from({ length: 18 }, (_, i) => {
    const m = new THREE.Mesh(sharedGeo('fire-fly', () => new THREE.SphereGeometry(0.06, 6, 5)), basic(0xe8ff8a, { transparent: true, opacity: 0 }));
    m.userData.a = i * 2.4; m.userData.r = 3.6 + (i % 5) * 1.3; this.scene.add(m); return m;
  });
  this.obstacles.push({ x: S.x, z: S.z, r: 0.95 });
  this.eve = 0; this.told = []; this.tellT = 3;
  S.say = this.game.ui.label('label hub-tale');
  S.say.style.display = 'none';
  S.sayPos = new THREE.Vector3(S.x, 0, S.z + 3.1); // (in front of the fire, not over the faces)
}

function fireSign(S, ents) {
  const near = ents.filter((e) => Math.hypot(e.x - S.x, e.z - S.z) < 5.5), sit = ents.filter((e) => e.busyAt === 'fire' && e.busy);
  if (!near.length || sit.length === ents.length) return '';
  return `${t('place.fire')}<small>${t('fire.sit')} · ${sit.length ? `${sit.length}/${ents.length}` : t('fire.all')}</small><small>${this.builtLine('fire')}</small>`;
}

function sitDown(e, S) {
  let best = null, bd = 1.5;
  for (const s of S.seats) { const d = Math.hypot(S.x + s.x - e.x, S.z + s.z - e.z); if (!s.who && d < bd) { bd = d; best = s; } }
  if (!best || e.y > 0.6) return null;
  best.who = e;
  Object.assign(e, { busy: 'sit', busyAt: 'fire', seat: best, sitT: 0, on: null, vx: 0, vz: 0, vy: 0, roast: 0, mState: 'raw', mWait: 0.3 });
  if (!e.stick) {
    e.stick = new THREE.Group();
    const rod = put(e.stick, cyl('rod', 0.022, 0.03, 1.5, 6), toon(0x9a6a3f), 0, 0, 0.75); rod.rotation.x = Math.PI / 2;
    e.mallow = new THREE.Mesh(cyl('mallow', 0.13, 0.13, 0.22, 12), new THREE.MeshToonMaterial({ color: 0xffffff })); e.mallow.position.z = 1.45; e.stick.add(e.mallow);
    e.mFlame = new THREE.Mesh(sharedGeo('fire-mf', () => new THREE.ConeGeometry(0.13, 0.4, 7)), basic(0xff8a2e)); e.mFlame.position.set(0, 0.26, 1.45); e.stick.add(e.mFlame);
  }
  e.ch.group.add(e.stick);
  this.game.audio.play('select');
  e.ch.squash(0.75);
  return 'sit';
}

function getUp(e) {
  if (e.seat) { const s = e.seat; s.who = null; e.seat = null; }
  e.stick?.removeFromParent();
  e.busy = null;
}

function sitting(e, inp, dt, S) {
  const s = e.seat;
  if (inp.aPressed) { getUp.call(this, e); e.x = S.x + s.x * 1.42; e.z = S.z + s.z * 1.42; e.y = 0; e.vy = 5; e.grounded = false; this.game.audio.play('jump'); return; }
  const k = Math.min(1, dt * 12);
  e.x += (S.x + s.x - e.x) * k; e.z += (S.z + s.z - e.z) * k; e.y += (0.36 - e.y) * k;
  e.ch.targetYaw = Math.atan2(-s.x, -s.z);
  e.ch.group.position.set(e.x, e.y, e.z);
  e.ch.update(dt, { moving: 0, grounded: true });
  // the marshmallow
  e.mWait -= dt;
  const audio = this.game.audio, note = (key, css) => this.emotes.floatText(_p.set(e.x, e.y + 1.5, e.z), t(key), { css });
  const over = e.mState === 'raw' && inp.b && e.mWait <= 0 && !e.mUp;
  if (!inp.b) e.mUp = false;
  if (over) {
    e.rate ??= 0.85 + Math.random() * 0.35;
    const was = e.roast;
    e.roast += dt * e.rate;
    if (was < BURN && e.roast >= BURN) { audio.play('zap'); note('fire.burnt', '#c0392b'); }
    if (Math.random() < dt * 2.2) audio.noise(0.05, { vol: 0.04, freq: 2600 });
  } else if (e.mState === 'raw' && e.wasOver) { // taken out
    const r = e.roast;
    if (r < 1) note('fire.raw', '#8aa0c8');
    else {
      e.mState = r >= BURN ? 'burnt' : r >= GOLD[1] + 0.6 ? 'brown' : r >= GOLD[0] ? 'gold' : 'warm';
      e.mWait = 0.15;
      if (e.mState !== 'burnt') note(`fire.${e.mState}`, { gold: '#e09a00', warm: '#8aa0c8', brown: '#a8642c' }[e.mState]);
      if (e.mState === 'gold') audio.play('star');
    }
  } else if (e.mState !== 'raw' && e.mState !== 'none' && inp.bPressed && e.mWait <= 0) {
    // toward a friend by the fire: a gift
    let to = null;
    if (Math.hypot(inp.x, inp.y) > 0.4) {
      let bd = 0.35;
      for (const o of this.entities.values()) if (o !== e && o.busyAt === 'fire' && o.busy) { const dx = o.x - e.x, dz = o.z - e.z, d = Math.hypot(dx, dz) || 1, c = (dx * inp.x - dz * inp.y) / d - d * 0.06; if (c > bd) { bd = c; to = o; } }
    }
    const eater = to || e;
    if (to) { this.emotes.heartsAt(_p.set(to.x, to.y + 1.3, to.z), 3); this.emotes.heartsAt(_p.set(e.x, e.y + 1.3, e.z), 1); audio.play('emoteHeart'); note('fire.gave', e.p.css); this.emotes.floatText(_p.set(e.x, e.y + 1.5, e.z), t('fire.gave', { name: to.p.name }), { css: e.p.css }); }
    this.emotes.floatText(_p.set(eater.x, eater.y + 1.5, eater.z), t(e.mState === 'burnt' ? 'fire.crunch' : 'fire.yum'), { css: eater.p.css, delay: to ? 0.7 : 0 });
    if (!to) audio.play(e.mState === 'burnt' ? 'break' : 'bubble');
    eater.ch.squash(1.25);
    e.mState = 'none'; e.mWait = 0.8;
  } else if (e.mState === 'none' && e.mWait <= 0) { e.mState = 'raw'; e.roast = 0; e.rate = undefined; e.mWait = 0; e.mUp = inp.b; }
  e.wasOver = over;
  // the stick: over the fire while [B] is held, else up by the shoulder
  const out = over ? 1 : 0;
  e.stickK = (e.stickK ?? 0) + (out - (e.stickK ?? 0)) * Math.min(1, dt * 9);
  e.stick.position.set(0.34, 0.5 + (1 - e.stickK) * 0.1, 0.1);
  e.stick.rotation.set(-0.95 + e.stickK * 0.95, -0.24 * e.stickK, 0);
  e.mallow.visible = e.mState !== 'none';
  e.mallow.material.color.copy(mallowColor(e.roast));
  e.mFlame.visible = e.mState === 'raw' && e.roast >= BURN;
  e.mFlame.scale.y = 1 + Math.sin(this.time * 17) * 0.25;
  e.sitT += dt;
  const cold = e.mState === 'raw' || e.mState === 'none';
  if (!cold || (e.sitT < 7 && !over)) this.hintOver(e, tFor(e.p, cold ? 'fire.toast' : 'fire.eat')); // (then the evening is left in peace)
}

/** What the fire can tell: only things that really happened (the log and the records). */
export function fireTales(P) {
  const out = [], wins = {}, last = {};
  for (const l of P.log) if (l.k === 'win') { wins[l.what] = (wins[l.what] || 0) + 1; last[l.what] = l; }
  for (const [what, l] of Object.entries(last)) {
    const name = t(`game.${what}`);
    out.push(t('fire.m.win', { who: nameList(l.who), what: name }));
    if (wins[what] >= 3) out.push(t('fire.m.wins', { what: name, n: wins[what] }));
  }
  for (const l of P.log) if (l.k === 'built') out.push(t('fire.m.built', { who: nameList(l.who), what: t(`fire.b.${l.what}`) }));
  if (P.tower > 2) out.push(t('fire.m.tower', { n: P.tower }));
  for (const k of ['bulls', 'gigs', 'five']) if (P[k] > 1) out.push(t(`fire.m.${k}`, { n: P[k] }));
  if (Object.keys(SITES).some((k) => !isBuilt(P, k))) out.push(t('fire.m.next'));
  return out;
}

function updateFire(dt, S, ents) {
  const calm = calmOn(), sit = ents.filter((e) => e.busyAt === 'fire' && e.busy).length;
  const goal = ents.length && sit === ents.length ? 1 : 0;
  this.eve += THREE.MathUtils.clamp(goal - this.eve, -dt * 0.8, dt * 0.38);
  const v = THREE.MathUtils.smoothstep(this.eve, 0, 1);
  this.scene.backgroundIntensity = 1 - v * 0.82;
  this.day ||= { hemi: this.lights.hemi.intensity, sun: this.lights.sun.intensity, fog: this.scene.fog.color.clone(), sunC: this.lights.sun.color.clone(), hemiC: this.lights.hemi.color.clone() };
  this.lights.hemi.intensity = this.day.hemi * (1 - v * 0.68);
  this.lights.sun.intensity = this.day.sun * (1 - v * 0.84);
  this.lights.hemi.color.copy(this.day.hemiC).lerp(_c.set(0x8fa0ff), v * 0.8);
  this.lights.sun.color.copy(this.day.sunC).lerp(_c.set(0xa8b8ff), v);
  this.scene.fog.color.copy(this.day.fog).lerp(_c.set(0x1d2550), v);
  const fl = calm ? 0.04 : 0.13;
  S.light.intensity = (1 + v * 6.5) * (1 + Math.sin(this.time * 8.3) * fl * 0.5 + Math.sin(this.time * 13.7) * fl * 0.4);
  S.flames.forEach((m, i) => { m.scale.set(1 + Math.sin(this.time * (6 + i) + i) * fl, 1 + Math.sin(this.time * (8 + i * 2) + i * 2) * fl * 1.6, 1 + Math.cos(this.time * 6 + i) * fl); });
  if (Math.random() < dt * 3) this.puffs.burst(_p.set(S.x, 1.3, S.z), 0xffb35a, { count: 1, size: 0.12, speed: 0.6, up: 2.4, life: 1.4, gravity: 1 });
  for (const m of S.flies) {
    m.material.opacity = v * (0.45 + 0.45 * Math.sin(this.time * 1.4 + m.userData.a * 3));
    const a = m.userData.a + this.time * 0.16;
    m.position.set(S.x + Math.sin(a) * m.userData.r, 0.8 + Math.sin(this.time * 0.9 + m.userData.a) * 0.5, S.z + Math.cos(a * 1.1) * m.userData.r);
  }
  // the fire tells
  if (this.eve > 0.85) {
    this.tellT -= dt;
    if (this.tellT <= 0) {
      if (S.say.style.display === 'none') {
        const all = fireTales(this.P), left = all.filter((q) => !this.told.includes(q));
        if (!left.length) this.told = [];
        const pick = left[Math.floor(Math.random() * left.length)] ?? all[0];
        if (pick) { this.told.push(pick); S.say.innerHTML = esc(pick); S.say.style.display = ''; this.game.audio.play('bubble'); }
        this.tellT = 6.5;
      } else { S.say.style.display = 'none'; this.tellT = 2.2; }
    }
  } else if (S.say.style.display !== 'none') S.say.style.display = 'none';
  if (S.say.style.display !== 'none') this.game.ui.place(S.say, S.sayPos, this.camera);
}
const _c = new THREE.Color();
