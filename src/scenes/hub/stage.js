import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addStrings, t, tFor } from '../../core/i18n.js';
import { calmOn } from '../../core/assist.js';
import { COLORS, PLAYER_COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { makeGrumble } from '../../core/critters.js';
import { put } from './place.js';

// The stage (Our place): six instruments to stand at. [B] steps up to one, [A] steps away. The stick's four directions
// and [B] are five notes; whatever is played fits, because every note is one of five that go with each other and falls on
// the beat (at most a sixteenth later). The band's bass line and beat start with the first player and grow with every
// one more. When several play at the same time, with room for each other, listeners come hopping out of the meadow; a
// full meadow is a finished concert. Hammering away without a pause drives nobody off, but does not count as playing.

addStrings({
  en: { 'st.up': '[B]: play the {what}', 'st.play': 'stick and [B]: play · [A]: step away', 'st.drum': 'drums', 'st.bass': 'bass', 'st.bells': 'bells', 'st.guitar': 'guitar', 'st.flute': 'flute', 'st.horn': 'horn', 'st.more': 'Listeners come when several play', 'st.crowd': 'Listeners {n} of 8', 'st.encore': 'What a concert! Encore!', 'st.busy': 'Leave room for each other', 'st.together': 'Keep it going together!' },
  no: { 'st.up': '[B]: spill {what}', 'st.play': 'stikke og [B]: spill · [A]: gå bort', 'st.drum': 'trommer', 'st.bass': 'bass', 'st.bells': 'klokkespill', 'st.guitar': 'gitar', 'st.flute': 'fløyte', 'st.horn': 'horn', 'st.more': 'Når flere spiller, kommer det lyttere', 'st.crowd': 'Lyttere: {n} av 8', 'st.encore': 'For en konsert! Ekstranummer!', 'st.busy': 'Gi hverandre plass', 'st.together': 'Hold det gående sammen!' },
});

const TOP = 0.3, HW = 4.0, HD = 2.35;
const KINDS = ['bells', 'drum', 'bass', 'guitar', 'flute', 'horn'];
const BPM = 104, STEP = 60 / BPM / 4; // a sixteenth
const PENTA = [0, 2, 4, 7, 9];
const ROOT = [0, 9, 5, 7]; // C, a, F, G: one bar each
const CROWD = 8;
const hz = (n) => 440 * 2 ** ((n - 69) / 12);
const cyl = (k, a, b, h, n = 16) => sharedGeo(`st-${k}`, () => new THREE.CylinderGeometry(a, b, h, n));
const bx = (k, w, h, d, r = 0.04) => sharedGeo(`st-${k}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
const _p = new THREE.Vector3();

function makeInstrument(kind) {
  const g = new THREE.Group();
  if (kind === 'drum') {
    put(g, cyl('dr', 0.36, 0.34, 0.5), toon(0xff5d73), 0, 0.42, 0); put(g, cyl('drt', 0.37, 0.37, 0.05), toon(COLORS.white), 0, 0.69, 0);
    put(g, cyl('tom', 0.22, 0.2, 0.28), toon(0x4cc9f0), 0.5, 0.62, -0.05); put(g, cyl('tomt', 0.23, 0.23, 0.04), toon(COLORS.white), 0.5, 0.78, -0.05);
    put(g, cyl('cymp', 0.025, 0.025, 1.0, 6), toon(0x8d94a8), -0.5, 0.5, 0); const c = put(g, cyl('cym', 0.3, 0.3, 0.02), toon(0xffc93c), -0.5, 1.0, 0); c.rotation.z = 0.15;
  } else if (kind === 'bells') {
    put(g, bx('bt', 1.2, 0.1, 0.5), toon(0x8a5a32), 0, 0.55, 0); for (const s of [-0.5, 0.5]) put(g, cyl('bl', 0.04, 0.04, 0.55, 6), toon(0x8a5a32), s, 0.27, 0);
    [0xff5d73, 0xff9f1c, 0xffc93c, 0x3ddc97, 0x4cc9f0].forEach((c, i) => put(g, bx(`bk${i}`, 0.17, 0.05, 0.62 - i * 0.07, 0.02), toon(c), -0.44 + i * 0.22, 0.63, 0));
  } else if (kind === 'bass' || kind === 'guitar') {
    const b = kind === 'bass', body = put(g, sharedGeo('st-gb', () => new THREE.SphereGeometry(0.34, 16, 12)), toon(b ? 0xa8713f : 0x9b5de5), 0, b ? 0.5 : 0.62, 0); body.scale.set(1, b ? 1.35 : 1.1, 0.4);
    put(g, bx(b ? 'bn' : 'gn', 0.09, b ? 1.15 : 0.8, 0.07, 0.02), toon(0x4a3426), 0, b ? 1.3 : 1.15, 0); put(g, cyl('hole', 0.1, 0.1, 0.03, 14), toon(COLORS.ink), 0, b ? 0.55 : 0.64, 0.13).rotation.x = Math.PI / 2;
    g.rotation.z = b ? 0.08 : 0.4;
  } else if (kind === 'flute') {
    put(g, cyl('fs', 0.03, 0.03, 0.9, 6), toon(0x8d94a8), 0, 0.45, 0); const f = put(g, cyl('fl', 0.05, 0.05, 0.95, 10), toon(0x3ddc97), 0, 0.95, 0); f.rotation.z = 1.2;
  } else {
    put(g, cyl('hs', 0.03, 0.03, 0.8, 6), toon(0x8d94a8), 0, 0.4, 0); const h = put(g, sharedGeo('st-horn', () => new THREE.ConeGeometry(0.3, 0.7, 18, 1, true)), toon(0xffc93c, { side: THREE.DoubleSide }), 0, 0.95, 0.12); h.rotation.x = -1.7;
  }
  return g;
}

export function makeStage() {
  const base = new THREE.Group(), gear = new THREE.Group(), spots = [];
  put(base, bx('floor', HW * 2, 0.3, HD * 2, 0.08), toon(0xd9a066), 0, 0.15, 0);
  for (let i = 0; i < 6; i++) put(base, bx('plank', 1.2, 0.03, HD * 2 - 0.14, 0.01), toon(i % 2 ? 0xe5b47e : 0xdba86c), -HW + 0.73 + i * 1.31, 0.3, 0, false);
  for (const s of [-1, 1]) { put(base, cyl('pole', 0.11, 0.13, 3.7, 10), toon(0xff5d73), s * (HW - 0.25), 1.85, -HD + 0.3); put(base, sharedGeo('st-knob', () => new THREE.SphereGeometry(0.2, 12, 10)), toon(0xffc93c), s * (HW - 0.25), 3.8, -HD + 0.3); }
  // back: a painted cloth, bunting, and the instruments
  const cloth = put(gear, bx('cloth', HW * 2 - 0.7, 1.9, 0.08), toon(0x6a4fd8), 0, 2.15, -HD + 0.3); cloth.castShadow = true;
  const sun = put(gear, sharedGeo('st-sun', () => new THREE.CircleGeometry(0.55, 24)), toon(0xffc93c), 0, 2.15, -HD + 0.36, false); sun.receiveShadow = false;
  const flags = new THREE.Group(); gear.add(flags);
  for (let i = 0; i < 11; i++) { const x = -HW + 0.6 + i * 0.68, m = put(flags, sharedGeo('st-flag', () => { const q = new THREE.CircleGeometry(0.24, 3); q.rotateZ(-Math.PI / 2); return q; }), toon(PLAYER_COLORS[i % PLAYER_COLORS.length].hex, { side: THREE.DoubleSide }), x, 3.35 - Math.sin((i / 10) * Math.PI) * 0.4, -HD + 0.42, false); m.receiveShadow = false; }
  KINDS.forEach((kind, i) => {
    const back = i < 3, x = (i % 3 - 1) * 2.55 + (back ? 0 : 0.35), z = back ? -0.75 : 1.35;
    const m = makeInstrument(kind);
    m.position.set(x, TOP, z + 0.12);
    gear.add(m);
    spots.push({ kind, x, z: z - 0.62, m, who: null });
  });
  return { parts: [base, gear], moves: spots.map((s) => s.m), spots, open: openStage, useB: stepUp, busy: playing, leave: stepAway, update: updateStage, sign: stageSign };
}

function openStage(S) {
  this.decks.push({ x: S.x, z: S.z, hw: HW, hd: HD, top: TOP });
  for (const s of [-1, 1]) this.obstacles.push({ x: S.x + s * (HW - 0.25), z: S.z - HD + 0.3, r: 0.2 });
  S.fans = []; S.groove = 0; S.beat = 0; S.step = 0;
  S.lamps = [-1, 0, 1].map((i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(1.15, 28), basic([0xff7eb6, 0xffc93c, 0x4cc9f0][i + 1], { transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(i * 2.6, TOP + 0.03, 0.3); S.g.add(m); return m; });
}

function stageSign(S, ents) {
  const playing = S.spots.filter((s) => s.who).length;
  if (playing) return `${t('st.crowd', { n: S.fans.filter((f) => !f.leaving).length })}<small>${t(S.crowded ? 'st.busy' : playing > 1 ? 'st.together' : 'st.more')}</small>`;
  if (!ents.some((e) => Math.hypot(e.x - S.x, e.z - S.z) < 6)) return '';
  const near = ents.map((e) => spotNear(e, S)).find(Boolean);
  return `${t('place.stage')}<small>${near ? t('st.up', { what: t(`st.${near.kind}`) }) : t('st.more')}</small><small>${this.builtLine('stage')}</small>`;
}

function spotNear(e, S) {
  let best = null, bd = 1.25;
  for (const s of S.spots) { const d = Math.hypot(S.x + s.x - e.x, S.z + s.z - e.z); if (!s.who && d < bd) { bd = d; best = s; } }
  return best;
}

function stepUp(e, S) {
  const s = spotNear(e, S);
  if (!s || e.y > 0.8) return null;
  s.who = e;
  Object.assign(e, { busy: 'play', busyAt: 'stage', spot: s, playT: 0, on: null, vx: 0, vz: 0, vy: 0, notes: [], lastSX: 0, lastSY: 0 });
  if (S.spots.filter((q) => q.who).length === 1) { this.game.audio.stopMusic(); S.beat = 0; S.step = 0; }
  this.game.audio.play('select');
  return 'play';
}

function stepAway(e, S) {
  if (e.spot) { e.spot.who = null; e.spot = null; }
  e.busy = null;
  if (S && !S.spots.some((q) => q.who)) { this.game.audio.playMusic('hub'); }
}

/** One note of an instrument: i 0 to 4 (the button, left, down, right, up). delay: to the beat. */
function sound(audio, kind, i, bar, delay) {
  const n = PENTA[i];
  if (kind === 'drum') {
    if (i === 0) { audio.tone(120, 0.2, { type: 'sine', vol: 0.34, slide: 0.35, delay }); audio.noise(0.04, { vol: 0.1, freq: 300, delay }); }
    else if (i === 1) audio.noise(0.13, { vol: 0.2, freq: 1900, q: 0.6, delay });
    else if (i === 2) audio.tone(170, 0.16, { type: 'triangle', vol: 0.24, slide: 0.6, delay });
    else if (i === 3) audio.tone(230, 0.14, { type: 'triangle', vol: 0.22, slide: 0.65, delay });
    else audio.noise(0.35, { vol: 0.11, freq: 7000, q: 0.5, delay });
  } else if (kind === 'bass') {
    // (always from the chord that sounds now)
    audio.tone(hz(36 + ROOT[bar] + [0, -5, 7, 12, 19][i]), 0.32, { type: 'triangle', vol: 0.3, slide: 0.99, delay });
  } else if (kind === 'bells') { audio.tone(hz(84 + n), 0.5, { type: 'sine', vol: 0.13, delay }); audio.tone(hz(96 + n), 0.18, { type: 'sine', vol: 0.05, delay }); }
  else if (kind === 'guitar') for (const [q, d] of [[0, 0], [2, 0.02], [4, 0.04]]) audio.tone(hz(60 + PENTA[(i + q) % 5] + (i + q > 4 ? 12 : 0)), 0.3, { type: 'sawtooth', vol: 0.045, delay: delay + d, slide: 0.995 });
  else if (kind === 'flute') { audio.tone(hz(72 + n), 0.34, { type: 'sine', vol: 0.17, attack: 0.04, delay }); audio.noise(0.08, { vol: 0.02, freq: 4000, delay }); }
  else audio.tone(hz(60 + n), 0.3, { type: 'square', vol: 0.075, attack: 0.02, delay });
}

function playing(e, inp, dt, S) {
  const s = e.spot;
  if (inp.aPressed) { stepAway.call(this, e, S); e.vy = 6; e.grounded = false; this.game.audio.play('jump'); return; }
  const k = Math.min(1, dt * 12);
  e.x += (S.x + s.x - e.x) * k; e.z += (S.z + s.z - e.z) * k; e.y = TOP;
  e.ch.targetYaw = 0;
  let i = -1;
  // a stick pushed to a side, or a key pressed: one note
  const sx = Math.abs(inp.x) > 0.55 ? Math.sign(inp.x) : 0, sy = Math.abs(inp.y) > 0.55 ? Math.sign(inp.y) : 0;
  if (sx && sx !== e.lastSX) i = sx < 0 ? 1 : 3; else if (sy && sy !== e.lastSY) i = sy < 0 ? 2 : 4;
  e.lastSX = sx; e.lastSY = sy;
  if (inp.bPressed) i = 0;
  if (i >= 0) {
    const late = STEP - (S.beat % STEP), delay = late > STEP * 0.8 ? 0 : late; // onto the next sixteenth (or just after one: now)
    sound(this.game.audio, s.kind, i, Math.floor(S.step / 16) % 4, delay);
    e.notes.push(this.time);
    e.ch.squash(1.16);
    s.kick = 1;
    if (e.notes.length % 3 === 1) this.emotes.floatText(_p.set(e.x, e.y + 1.5, e.z), i % 2 ? '♫' : '♪', { kind: 'note', css: e.p.css, dx: (i - 2) * 0.25 });
  }
  e.notes = e.notes.filter((q) => this.time - q < 2.4);
  s.kick = Math.max(0, (s.kick || 0) - dt * 6);
  s.m.scale.setScalar(1 + s.kick * 0.14);
  e.ch.group.position.set(e.x, e.y, e.z);
  e.ch.update(dt, { moving: 0, grounded: true });
  e.ch.pivot.position.y += Math.abs(Math.sin((S.beat / (STEP * 8)) * Math.PI * 2)) * 0.05;
  e.playT += dt;
  if (e.playT < 6) this.hintOver(e, tFor(e.p, 'st.play'));
}

function updateStage(dt, S, ents) {
  const band = S.spots.filter((s) => s.who), n = band.length, audio = this.game.audio;
  if (n) {
    S.beat += dt;
    const step = Math.floor(S.beat / STEP);
    while (S.step < step) {
      S.step++;
      const q = S.step % 16, bar = Math.floor(S.step / 16) % 4;
      // the band's own beat: a soft one with one player, fuller with more; what somebody plays themselves is left to them
      if (!band.some((s) => s.kind === 'drum')) { if (q % 8 === 0) audio.tone(110, 0.14, { type: 'sine', vol: 0.16, slide: 0.4 }); if (n > 1 && q % 4 === 2) audio.noise(0.03, { vol: 0.03, freq: 7000 }); }
      if (!band.some((s) => s.kind === 'bass') && (q === 0 || q === 6 || q === 10)) audio.tone(hz(36 + ROOT[bar] + (q === 10 ? 7 : 0)), 0.26, { type: 'triangle', vol: 0.13 });
      if (n > 1 && q === 0) for (const d of [0, bar === 1 ? 3 : 4, 7]) audio.tone(hz(60 + ROOT[bar] - (ROOT[bar] > 6 ? 12 : 0) + d), 1.9, { type: 'sine', vol: 0.03, attack: 0.15 });
    }
  }
  // who is really playing: 2 to 13 notes in the last bar (more is hammering away)
  const good = band.filter((s) => s.who.notes.length >= 2 && s.who.notes.length <= 13).length;
  S.crowded = band.some((s) => s.who.notes.length > 13);
  const enough = Math.min(2, ents.length);
  S.groove = THREE.MathUtils.clamp(S.groove + dt * (good >= enough && good ? 0.03 + 0.012 * (good - enough) : -0.02), 0, 1);
  const want = n ? Math.floor(S.groove * (CROWD + 0.99)) : 0, here = S.fans.filter((f) => !f.leaving);
  if (here.length < want) {
    const i = [0, 1, 2, 3, 4, 5, 6, 7].find((q) => !here.some((f) => f.i === q)), side = i % 2 ? 1 : -1;
    const g = makeGrumble(PLAYER_COLORS[(i * 2 + 1) % PLAYER_COLORS.length].hex);
    for (const m of g.children) if (m.geometry.parameters?.width === 0.16) m.visible = false; // (no frown at a concert)
    g.position.set(S.x + side * 9, 0, S.z + 7);
    this.scene.add(g);
    S.fans.push({ i, g, tx: S.x + (Math.floor(i / 2) + 0.5) * side * 1.15, tz: S.z + HD + 1.15 + (i % 4 < 2 ? 0 : 0.75), ph: i * 0.7 });
    audio.play('boing');
  } else if (here.length > want && !n) for (const f of here) f.leaving = true;
  const beatK = (S.beat / (STEP * 4)) % 1;
  for (const f of [...S.fans]) {
    const tx = f.leaving ? f.g.position.x + Math.sign(f.tx - S.x || 1) * 3 : f.tx, tz = f.leaving ? f.g.position.z + 2 : f.tz, dx = tx - f.g.position.x, dz = tz - f.g.position.z, d = Math.hypot(dx, dz);
    if (d > 0.08) { const v = Math.min(d, dt * 4.5); f.g.position.x += (dx / d) * v; f.g.position.z += (dz / d) * v; f.g.rotation.y = Math.atan2(dx, dz); } else f.g.rotation.y = Math.PI + Math.sin(this.time * 2 + f.ph) * 0.2;
    f.g.position.y = Math.abs(Math.sin((n ? beatK * Math.PI : this.time * 6 + f.ph))) * (d > 0.08 ? 0.35 : 0.22 + (S.joy > 0 ? 0.5 : 0));
    f.t = (f.t || 0) + (f.leaving ? dt : 0);
    if (f.t > 2.5) { this.puffs.burst(_p.copy(f.g.position), 0xffffff, { count: 8, size: 0.3 }); this.scene.remove(f.g); S.fans = S.fans.filter((q) => q !== f); }
  }
  S.joy = Math.max(0, (S.joy || 0) - dt);
  const calm = calmOn();
  S.lamps.forEach((m, i) => { m.material.opacity = n ? 0.12 + S.groove * (calm ? 0.2 : 0.2 + 0.16 * Math.max(0, Math.sin((S.beat / (STEP * 8)) * Math.PI + i * 2.1))) : 0; });
  if (S.groove >= 1 && here.length >= CROWD) {
    S.groove = 0.45; S.joy = 4;
    this.P.gigs = (this.P.gigs || 0) + 1; this.game.roster.save();
    audio.play('fanfare');
    this.game.ui.toast(t('st.encore'), 3000);
    for (let i = 0; i < 4; i++) this.later(i * 0.3, () => this.confetti.burst(_p.set(S.x + (i - 1.5) * 2, 2.6, S.z), 0, { count: 40, speed: 7, colors: PLAYER_COLORS.map((c) => c.hex) }));
    for (const f of here.slice(4)) f.leaving = true; // (half go home, happy: an encore brings them back)
  }
}
