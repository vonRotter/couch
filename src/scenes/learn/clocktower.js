import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { makeFlower, seeded } from '../../core/world.js';
import { makeGrumble } from '../../core/critters.js';
import { speak } from '../../core/edu.js';
import { addStrings, t } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { Finale } from './finale.js';
import { HD, textMaterial, splitPhrase } from './common.js';
import { timePhrase, spokenTime, randomTime, shiftTime, clockSVG } from './klokka.js';

// Klokka's master test: the town's clock has stopped, and its face is laid down on the square. You walk on it and push
// the LONG hand round with your body; the short one follows through the gears, as in a real clock. The sign on the
// tower says what the time should be, and jump rings the bell. Reading a clock turns into making the time: which way is
// shorter, and is the short hand really between three and four at "halv fire"? Near the middle the hand turns fast but
// is hard to stop, at its tip it is slow and exact.
// A sleepy grumble leans on the hand and pushes it the wrong way until somebody runs at him.

const S = {
  'clocktower.title': 'Tårnklokka', 'clocktower.hint': 'Klokka i byen har stoppet! Dytt den lange viseren rundt til klokka er det som står på tårnet. Trykk hopp for å ringe.',
  'tower.ask': 'Klokka skal være', 'tower.ring': 'Trykk hopp: ring!', 'tower.now': 'Nå er klokka {now}!',
  'tower.short': 'Se på den korte viseren!', 'tower.push': 'Dytt den lange viseren!',
  'tower.sleepy': 'Trøtte-Truls dytter klokka feil vei! Løp på ham!', 'tower.shoo': 'Takk!',
  'tower.lost': 'Klokka var {now}, men den skulle være {want}.',
  'tower.how': 'Den lange viseren viser minutter. Den korte følger etter og viser timen.',
  'tower.d.60': 'én time etter', 'tower.d.-60': 'én time før', 'tower.d.30': 'en halvtime etter', 'tower.d.-30': 'en halvtime før', 'tower.d.15': 'et kvarter etter', 'tower.d.-15': 'et kvarter før',
};
addStrings({ en: S, no: S });

export const TOWER = { time: [140, 110, 80], steps: 5 };
const R = 7.2, LONG = 5.7, SHORT = 3.6, HUB = 1.0, THICK = 0.34;
const PR = 0.42;
const MAX_TURN = 2.2; // radians a second: the hand is heavy
const TAU = Math.PI * 2;
const wrapPi = (a) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const pick = (l) => l[Math.floor(Math.random() * l.length)];

/** Minutes past twelve (0-719) of h:m, and the way from a to b: -360..360, the shorter one. */
export const minutesOf = (h, m) => (h % 12) * 60 + m;
export const wayTo = (a, b) => ((b - a + 360) % 720 + 720) % 720 - 360;

/** What a bell stroke at `min` (a number with decimals) counts as: the nearest five minutes. */
export function struck(min) {
  const x = ((Math.round(min / 5) * 5) % 720 + 720) % 720;
  return { h: Math.floor(x / 60) || 12, m: x % 60 };
}

/** Is the task one with a "before" or "after" in it? Later in the test, and from the second grade on. */
const SHIFTED = {
  easy: [[], [60, -60], [60, -60, 30, -30]],
  medium: [[30, -30], [30, -30, 60, -60], [30, -30, 15, -15]],
  hard: [[30, -30, 15, -15], [30, -30, 15, -15], [15, -15, 30, -30]],
};

/** The next time to make: { h, m, text, say }, from 20 to 95 minutes away from `now` (minutes past twelve). */
export function towerTask(level, grade, step, now) {
  const shifts = SHIFTED[level][grade - 1];
  const from = 5 - grade; // the first grade asks it in the last task only, the third from the third
  for (let i = 0; i < 500; i++) {
    const base = randomTime(level);
    const d = shifts.length && step >= from && (step === TOWER.steps - 1 || Math.random() < 0.6) ? pick(shifts) : 0;
    const want = shiftTime(base.h, base.m, d);
    const way = Math.abs(wayTo(now, minutesOf(want.h, want.m)));
    if (way < 20 || way > 95) continue;
    return { ...want, d, base, text: d ? `${t(`tower.d.${d}`)} ${timePhrase(base.h, base.m)}` : timePhrase(want.h, want.m), say: d ? `${t(`tower.d.${d}`)} ${spokenTime(base.h, base.m)}` : spokenTime(want.h, want.m) };
  }
  const w = struck(now + 60);
  return { ...w, d: 0, base: w, text: timePhrase(w.h, w.m), say: spokenTime(w.h, w.m) };
}

let faceMat = null;
function dialMaterial() {
  if (faceMat) return faceMat;
  const s = 1024, c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const circle = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(s / 2, s / 2, s * r, 0, TAU); g.fill(); };
  circle(0.5, '#fff3d2');
  circle(0.405, '#fffaf0');
  circle(0.2, '#ffe9b8');
  g.strokeStyle = '#5b4a86';
  g.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * TAU, big = i % 5 === 0;
    g.lineWidth = big ? 13 : 5;
    g.beginPath();
    g.moveTo(s / 2 + Math.sin(a) * s * (big ? 0.445 : 0.46), s / 2 - Math.cos(a) * s * (big ? 0.445 : 0.46));
    g.lineTo(s / 2 + Math.sin(a) * s * 0.485, s / 2 - Math.cos(a) * s * 0.485);
    g.stroke();
  }
  g.fillStyle = '#2b2340';
  g.font = '700 92px Fredoka, "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (let n = 1; n <= 12; n++) { const a = (n / 12) * TAU; g.fillText(String(n), s / 2 + Math.sin(a) * s * 0.345, s / 2 - Math.cos(a) * s * 0.345 + 6); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.userData.shared = true;
  faceMat = new THREE.MeshLambertMaterial({ map: tex, transparent: true }); // (lit, so the players' shadows fall on it)
  faceMat.userData.shared = true;
  return faceMat;
}

/** A hand lying on the face: a bar, an arrow head, a round end. It points to -z at rotation 0. */
function makeHand(len, w, color, y) {
  const g = new THREE.Group();
  const bar = new THREE.Mesh(new RoundedBoxGeometry(w, 0.5, len - 0.7, 2, 0.12), toon(color));
  bar.position.z = -(len - 0.7) / 2 - 0.1;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(w * 1.35, 1.1, 4), toon(color));
  tip.rotation.x = -Math.PI / 2;
  tip.rotation.y = Math.PI / 4;
  tip.scale.z = 0.55;
  tip.position.z = -len + 0.45;
  for (const m of [bar, tip]) { m.castShadow = true; g.add(m); }
  g.position.y = y;
  return g;
}

export class ClockTower extends Finale {
  static key = 'klokka';

  constructor(mix) {
    super(mix, { time: TOWER.time, field: { field: 0xd9cdf0, fences: [0xc9a8ff, 0x8fd8ff, 0xffe47a, 0xff9fd0], seed: 23, flowers: 0 } });
    this.steps = TOWER.steps;
    this.min = 160; // twenty to three
    this.swing = 0;
    this.build();
    this.ents.forEach((e, i) => { const a = 2.2 + i * 0.55; e.x = Math.sin(a) * 4.4; e.z = -Math.cos(a) * 4.4; });
  }

  get title() { return t('clocktower.title'); }
  get hint() { return t('clocktower.hint'); }

  howto() {
    return `<div style="display:flex;gap:18px;justify-content:center;align-items:center;margin:8px 0"><div style="width:96px">${clockSVG(3, 30, '#7a4fd0', '96px')}</div>
      <div class="edu-word">halv fire</div></div><div class="party-hint" style="margin-top:4px">${esc(t('tower.how'))}</div>`;
  }

  build() {
    const g = this.group;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.45, R + 0.6, 0.3, 56), toon(0xe0a83c));
    rim.position.y = 0.02;
    rim.receiveShadow = true;
    const face = new THREE.Mesh(new THREE.CircleGeometry(R, 64), dialMaterial());
    face.rotation.x = -Math.PI / 2;
    face.position.y = 0.185;
    face.receiveShadow = true;
    g.add(rim, face);
    this.short = makeHand(SHORT, 0.62, 0x4c8bd6, 0.42);
    this.long = makeHand(LONG, THICK * 1.5, 0xff5d73, 0.72);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(HUB - 0.25, HUB - 0.1, 1.25, 24), toon(COLORS.gold));
    hub.position.y = 0.6;
    hub.castShadow = true;
    g.add(this.short, this.long, hub);
    // the bell tower behind the square: the sign with the time, five windows that light up, and the bell
    const tw = (this.tower = new THREE.Group());
    tw.position.set(-7.4, -0.6, -HD - 3);
    const box = (w, h, d, c, x, y, z, r = 0.12) => { const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, r), toon(c)); m.position.set(x, y, z); m.castShadow = true; tw.add(m); return m; };
    box(9.6, 3.6, 2.6, 0xf6ddb0, 0, 1.8, 0);
    box(10, 0.35, 3, 0xb98a5a, 0, 3.6, 0);
    this.wins = Array.from({ length: this.steps }, (_, i) => box(0.8, 0.8, 0.2, 0x5a4a78, (i - 2) * 1.7, 0.95, 1.3, 0.1));
    this.board = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 1.9), textMaterial(['?']));
    const back = box(9, 1.95, 0.2, 0xffffff, 0, 2.55, 1.35);
    this.board.position.set(0, 2.55, 1.48);
    tw.add(this.board);
    back.castShadow = false;
    // the town round the square
    [[1.2, 3.4, 0xffc7d4, 0x7a6cc0], [5.6, 4.1, 0xcfeedd, 0xd9803f], [10.2, 3.2, 0xffe3a8, 0xc85a7a]].forEach(([x, h, c, r], i) => {
      const at = x + 7.4;
      box(3.7, h, 2.6, c, at, h / 2, -0.6);
      const top = new THREE.Mesh(sharedGeo('twRoof', () => new THREE.ConeGeometry(2.95, 1.6, 4)), toon(r));
      top.rotation.y = Math.PI / 4;
      top.scale.z = 0.8;
      top.position.set(at, h + 0.8, -0.6);
      tw.add(top);
      box(0.8, 1.4, 0.1, 0x8a5a32, at - 0.8, 0.7, 0.74, 0.04);
      for (const [wx, wy] of [[0.7, 1.1], [0.7, h - 0.75], [-0.8, h - 0.75]]) box(0.75, 0.75, 0.1, i === 1 ? 0xfff0a8 : 0xbfe8ff, at + wx, wy, 0.74, 0.05);
    });
    const roof = new THREE.Mesh(new THREE.ConeGeometry(2.9, 1.7, 4), toon(0xd94a6a));
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 4.6;
    tw.add(roof);
    g.add(tw);
    // the bell hangs in a frame on the square, and the other corners have lamps and flower tubs
    const put = (geo, c, x, y, z) => { const m = new THREE.Mesh(geo, toon(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    for (const s of [-1, 1]) put(sharedGeo('twPost', () => new RoundedBoxGeometry(0.36, 3.4, 0.36, 2, 0.1)), 0xb98a5a, -10.6 + s * 1.35, 1.7, -4.4);
    put(sharedGeo('twBeam', () => new RoundedBoxGeometry(3.5, 0.4, 0.5, 2, 0.12)), 0xa0704a, -10.6, 3.4, -4.4);
    this.solids.push({ x: -10.6, z: -4.4, w: 3.1, d: 0.6 });
    const bell = (this.bell = new THREE.Group());
    const cup = new THREE.Mesh(sharedGeo('twBell', () => new THREE.CylinderGeometry(0.34, 0.85, 1.15, 20)), toon(COLORS.gold));
    cup.position.y = -0.75;
    cup.castShadow = true;
    const lip = new THREE.Mesh(sharedGeo('twLip', () => new THREE.TorusGeometry(0.85, 0.12, 8, 24)), toon(0xe0a100));
    lip.rotation.x = Math.PI / 2;
    lip.position.y = -1.3;
    const knob = new THREE.Mesh(sharedGeo('twKnob', () => new THREE.SphereGeometry(0.22, 10, 8)), toon(COLORS.ink));
    knob.position.y = -1.42;
    bell.add(cup, lip, knob);
    bell.position.set(-10.6, 3.25, -4.4);
    g.add(bell);
    const rand = seeded(5);
    for (const [x, z] of [[10.9, -5.6], [-10.9, 5.6], [10.9, 5.6]]) {
      put(sharedGeo('twTub', () => new THREE.CylinderGeometry(0.95, 0.75, 0.8, 14)), 0xd98a5a, x, 0.4, z);
      for (let i = 0; i < 9; i++) { const f = makeFlower(rand), a = i * 2.4; f.position.set(x + Math.cos(a) * 0.55 * Math.sqrt(i / 9), 0.75, z + Math.sin(a) * 0.55 * Math.sqrt(i / 9)); f.scale.setScalar(1.7); g.add(f); }
      this.solids.push({ x, z, w: 1.7, d: 1.7 });
    }
    for (const [x, z] of [[10.9, 0], [-10.9, 1]]) {
      put(sharedGeo('twLamp', () => new THREE.CylinderGeometry(0.1, 0.16, 3.2, 8)), 0x5a4a78, x, 1.6, z);
      put(sharedGeo('twGlow', () => new THREE.SphereGeometry(0.42, 14, 10)), 0xfff0a8, x, 3.4, z);
      this.solids.push({ x, z, w: 0.4, d: 0.4 });
    }
    // Trøtte-Truls, in his night cap
    const gr = (this.truls = { g: makeGrumble(0x6fa8dc), state: 'away', t: 6, a: 0 });
    gr.g.scale.setScalar(1.7);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.6, 12), toon(0xffffff));
    cap.position.set(0.05, 1.08, 0);
    cap.rotation.z = -0.4;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), toon(0xff9fd0));
    pom.position.set(0.18, 1.36, 0);
    gr.g.add(cap, pom);
    gr.g.visible = false;
    g.add(gr.g);
    this.pose();
  }

  frame() {
    const tilt = THREE.MathUtils.degToRad(54);
    const d = this.mix.fitDistance(26, 23);
    this.camera.position.set(0, Math.sin(tilt) * d, Math.cos(tilt) * d - 0.4);
    this.camera.lookAt(0, 0, -0.4);
    this.mix.confettiOrigin = new THREE.Vector3(0, 3, 0);
  }

  prepare() { this.next(); }

  next() {
    this.touched = false;
    this.task = towerTask(this.levelKey(this.turn), this.grade, this.step, struckMin(this.min));
    this.board.material = textMaterial(splitPhrase(this.task.text, 14), { w: 1024, h: 226 });
    if (this.started) speak(this.task.say);
  }

  start() { this.started = true; speak(this.task.say); }

  pose() {
    this.long.rotation.y = -(this.min / 60) * TAU;
    this.short.rotation.y = -(this.min / 720) * TAU;
  }

  /** Turn the long hand by da radians (clockwise is later). */
  turnBy(da) {
    const tick = Math.floor(this.min / 5);
    this.min += (da / TAU) * 60;
    this.min = (this.min % 720 + 720) % 720;
    if (Math.floor(this.min / 5) !== tick) this.game.audio.play('land');
    this.moved = this.touched = true;
  }

  /** A walker against the long hand: the hand gives way, as fast as it can; what it can not, stops the walker. */
  pushFrom(b, dt, max = MAX_TURN) {
    const r = Math.hypot(b.x, b.z);
    if (r < HUB + PR) { const k = (HUB + PR) / (r || 1); b.x = (b.x || 0.01) * k; b.z *= k; return; }
    if (r > LONG + PR) return;
    const lim = Math.asin(Math.min(1, (PR + THICK) / r));
    const phi = Math.atan2(b.x, -b.z);
    let d = wrapPi(phi - (this.min / 60) * TAU);
    if (Math.abs(d) >= lim) return;
    const side = d < 0 ? -1 : 1; // -1: before the hand, so it is pushed on, clockwise
    const want = lim - Math.abs(d), can = Math.min(want, max * dt);
    this.turnBy(-side * can);
    this.used = Math.max(this.used || 0, can);
    d = side * lim;
    if (want > can) { const a = (this.min / 60) * TAU + d; b.x = Math.sin(a) * r; b.z = -Math.cos(a) * r; }
  }

  ring(e) {
    this.swing = 1;
    if (!this.touched) { this.game.audio.play('bump'); this.say(e, t('tower.push'), 1.4); return; } // nobody has moved the hand yet: no stroke
    const now = struck(this.min), w = this.task;
    this.touched = false;
    const nowT = timePhrase(now.h, now.m), wantT = timePhrase(w.h, w.m);
    if (now.h === w.h && now.m === w.m) {
      this.min = minutesOf(w.h, w.m);
      this.wins[this.step].material = toon(0xffe14a, { emissive: 0x553300 });
      speak(spokenTime(w.h, w.m));
      this.flash = `${wantT} ✓`;
      this.flashT = 1.8;
      this.right(0, -HD);
      if (this.won) { this.truls.state = 'out'; return; }
      this.later(1.6, () => { if (this.live) this.next(); });
      return;
    }
    this.wrong(t('tower.lost', { now: nowT, want: wantT }));
    this.says = t('tower.now', { now: nowT }); // the task stays on the card, with what the clock shows instead under it
    this.saysT = 3.5;
    this.say(e, `${esc(this.says)}${now.m === w.m ? `<br>${esc(t('tower.short'))}` : ''}`, 2.6);
    speak(spokenTime(now.h, now.m));
    this.cool = 1.4;
  }

  // ---------- Trøtte-Truls ----------

  updateTruls(dt) {
    const T = this.truls;
    T.t -= dt;
    const first = 4 - this.grade; // the first grade meets him from the fourth task
    if (T.state === 'away') {
      if (T.t > 0 || this.step < first || this.flashT > 0) return;
      const way = wayTo(this.min, minutesOf(this.task.h, this.task.m));
      T.dir = way > 0 ? -1 : 1; // against the short way
      const a = (this.min / 60) * TAU - T.dir * 0.8;
      Object.assign(T, { state: 'come', x: Math.sin(a) * (R + 3), z: -Math.cos(a) * (R + 3) });
      T.g.visible = true;
      if (!this.told) { this.told = true; this.game.ui.toast(t('tower.sleepy'), 3200); }
      this.game.audio.play('beep');
    }
    if (T.state === 'come' || T.state === 'push') {
      const hand = (this.min / 60) * TAU, r = 4.4;
      const a = hand - T.dir * Math.asin((PR + THICK + 0.3) / r);
      const tx = Math.sin(a) * r, tz = -Math.cos(a) * r, d = Math.hypot(tx - T.x, tz - T.z);
      const v = Math.min(d, (T.state === 'push' ? 6 : 3.2) * dt);
      if (d > 0.01) { T.x += ((tx - T.x) / d) * v; T.z += ((tz - T.z) / d) * v; }
      if (d < 0.25) { T.state = 'push'; this.turnBy(T.dir * (0.16 + 0.06 * this.grade) * dt); }
      T.g.rotation.y = Math.atan2(Math.sin(hand) * r - T.x, -Math.cos(hand) * r - T.z);
      T.g.rotation.z = Math.sin(this.time * 3) * 0.12;
      for (const e of this.ents) if (Math.hypot(e.x - T.x, e.z - T.z) < 1.25) {
        T.state = 'out';
        this.game.audio.play('boing');
        this.mix.puffs.burst(new THREE.Vector3(T.x, 0.8, T.z), 0xffffff, { count: 12, size: 0.35, life: 0.5 });
        this.say(e, t('tower.shoo'), 0.9, '#16a46a');
        break;
      }
    } else if (T.state === 'out') {
      const r = Math.hypot(T.x, T.z) || 1;
      T.x += (T.x / r) * 9 * dt;
      T.z += (T.z / r) * 9 * dt;
      T.g.rotation.y += dt * 12;
      if (r > R + 5) { T.state = 'away'; T.t = 13 - this.grade * 2.5; T.g.visible = false; }
    }
    T.g.position.set(T.x || 0, 0.2 + Math.abs(Math.sin(this.time * 6)) * 0.15, T.z || 0);
  }

  update(dt, playing) {
    this.tick(dt, playing);
    const go = playing && this.live;
    this.cool = Math.max(0, (this.cool || 0) - dt);
    this.flashT = Math.max(0, (this.flashT || 0) - dt);
    this.saysT = Math.max(0, (this.saysT || 0) - dt);
    this.moved = false;
    for (const e of this.ents) {
      const inp = this.walk(e, dt, go);
      this.pushFrom(e, dt);
      e.y = Math.hypot(e.x, e.z) < R + 0.4 ? 0.18 : 0;
      if (go && inp.aPressed && this.cool <= 0 && this.flashT <= 0) { this.cool = 0.5; this.ring(e); }
    }
    this.apart();
    if (go && this.flashT <= 0) this.updateTruls(dt);
    else if (this.truls.state === 'out') this.updateTruls(dt);
    // left alone, the hand clicks to the nearest five minutes
    if (!this.moved) { const to = Math.round(this.min / 5) * 5; this.min += THREE.MathUtils.clamp(to - this.min, -dt * 12, dt * 12); }
    this.pose();
    this.swing = Math.max(0, this.swing - dt * 0.6);
    this.bell.rotation.z = Math.sin(this.time * 11) * this.swing * 0.7;
    for (const e of this.ents) this.draw(e, dt);
    if (this.quiet) return;
    this.labelsNow(dt);
    this.hearted(esc(t('tower.ask')), `<div class="edu-word math">${esc(this.flashT > 0 ? this.flash : this.task?.text || '')}</div><div class="fin-tip">${this.saysT > 0 ? `<span style="color:#e03a55">${esc(this.says)}</span>` : `${esc(t('tower.push'))} ${esc(t('tower.ring'))}`}</div>`, this.flashT > 0);
  }
}

const struckMin = (min) => { const s = struck(min); return minutesOf(s.h, s.m); };
