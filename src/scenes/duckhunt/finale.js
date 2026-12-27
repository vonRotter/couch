import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { timingScale, calmOn } from '../../core/assist.js';
import { addStrings, t } from '../../core/i18n.js';
import { say } from '../../core/voice.js';
import { makeDuck, DUCK_TYPES } from './models.js';

// Laser Ducks, the last act (mixed into DuckHuntScene): after six skies Baron Quack comes back in his airship, with
// the pond's eggs hanging under it on ropes. The crosshair does two things at once here: it aims, and the dog
// down on the path runs to wherever it points. So an egg is shot loose only when the dog stands under it.
//   ropes     they are wound in, each at its own pace: an egg that reaches the ship is gone (that is the clock: no timer)
//   pies      thrown at the dog: shoot them down, or lead him away (a hit, and he licks cream for a moment)
//   the golden egg   when the seven ropes are empty the Baron flees with the last one in his own basket: three
//             hits and he drops it, wherever he happens to be
// Two eggs may be lost, the third loses the hunt. All that is needed to win or lose is on the screen all the time.

addStrings({
  en: {
    'duckhunt.fin.name': "The Baron's airship", 'duckhunt.fin.start': 'He took all the eggs!', 'duckhunt.fin.how': 'The dog runs where you aim. Shoot an egg loose when he is under it!',
    'duckhunt.fin.lose': 'you may lose {n} more', 'duckhunt.fin.home': 'Caught!', 'duckhunt.fin.gone': 'Wound in!', 'duckhunt.fin.miss': 'Lost in the grass!',
    'duckhunt.fin.lick': 'Mmm, cream!', 'duckhunt.fin.gold': 'He has the golden egg!', 'duckhunt.fin.goldHow': 'Three hits and he drops it. Is the dog there?', 'duckhunt.fin.again': 'He hooked it up again!',
    'duckhunt.fin.away': 'The Baron got away!', 'duckhunt.fin.win': 'All safe!', 'duckhunt.fin.title': 'The eggs are home!', 'duckhunt.fin.sub': '{n} of 8 eggs home · {score} points',
    'duckhunt.tries': 'Tries left: {n}', 'duckhunt.faster': 'The next hunt is faster', 'duckhunt.lostSub': 'Reached round {r} of {of} · {score} points', 'duckhunt.lostFin': 'So close! {n} eggs home · {score} points',
  },
  no: {
    'duckhunt.fin.name': 'Baronens luftskip', 'duckhunt.fin.start': 'Han tok alle eggene!', 'duckhunt.fin.how': 'Hunden løper dit du sikter. Skyt løs et egg når han er under det!',
    'duckhunt.fin.lose': 'du kan miste {n} til', 'duckhunt.fin.home': 'Reddet!', 'duckhunt.fin.gone': 'Heist opp!', 'duckhunt.fin.miss': 'Borte i gresset!',
    'duckhunt.fin.lick': 'Mmm, krem!', 'duckhunt.fin.gold': 'Han har gullegget!', 'duckhunt.fin.goldHow': 'Tre treff, så slipper han det. Er hunden der?', 'duckhunt.fin.again': 'Han fikk det på kroken igjen!',
    'duckhunt.fin.away': 'Baronen kom seg unna!', 'duckhunt.fin.win': 'Alle er trygge!', 'duckhunt.fin.title': 'Eggene er hjemme!', 'duckhunt.fin.sub': '{n} av 8 egg hjemme · {score} poeng',
    'duckhunt.tries': 'Forsøk igjen: {n}', 'duckhunt.faster': 'Neste jakt går fortere', 'duckhunt.lostSub': 'Nådde runde {r} av {of} · {score} poeng', 'duckhunt.lostFin': 'Så nære! {n} egg hjemme · {score} poeng',
  },
});

export const EGGS = 7; // on the ropes; the golden one comes after them
export const MAY_LOSE = 2;
const DOG_Z = 4.6, DOG_Y = 2;
const RUN = 9; // how fast the dog runs
const CATCH = 1.75; // this near the dog an egg lands in his basket
const WIND = [27, 43, 33, 50, 23, 57, 38]; // seconds until each rope is wound in
const LEN = [3.0, 4.5, 3.6, 5.0, 3.1, 4.6, 3.4];
const SPOTS = [0xff8fc0, 0x7fc8ff, 0xffc04d, 0x9be07a, 0xc9a2ff, 0xff9a7a, 0x6fd8c8];
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = THREE.MathUtils.clamp;
const _v = new THREE.Vector3();

const mesh = (geo, mat, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(geo, typeof mat === 'number' ? toon(mat) : mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m; };
const sph = () => sharedGeo('dhf-sph', () => new THREE.SphereGeometry(1, 20, 14));
const box = () => sharedGeo('dhf-box', () => new THREE.BoxGeometry(1, 1, 1));

function makeEgg(gold, color) {
  const g = new THREE.Group();
  g.add(mesh(sph(), gold ? toon(0xffcf3a, { emissive: 0x5a3c00 }) : 0xfff6e2, 0, 0, 0, 0.52, 0.68, 0.52));
  for (const [x, y, z, r] of [[-0.2, 0.2, 0.4, 0.13], [0.24, -0.08, 0.42, 0.16], [-0.12, -0.32, 0.4, 0.12], [0.08, 0.42, 0.32, 0.09]]) g.add(mesh(sph(), gold ? 0xfff3b0 : color, x, y, z, r, r, 0.06));
  // the sling it hangs in, and its bow (cut that, and it falls)
  const sling = mesh(sharedGeo('dhf-sling', () => new THREE.TorusGeometry(0.56, 0.05, 6, 24)), 0x8a5a34);
  sling.scale.set(1, 1.26, 1);
  g.add(sling);
  for (const s of [-1, 1]) g.add(mesh(sph(), 0xff4d6d, s * 0.2, 0.86, 0.04, 0.2, 0.12, 0.1));
  g.userData = { parts: [], wings: [], sling };
  return g;
}

/** The airship: a striped envelope with a beak, fins and a long wicker gondola with lamps. */
function makeShip() {
  const g = new THREE.Group(), n = 9, hull = new THREE.Group();
  for (let i = 0; i < n; i++) hull.add(mesh(sharedGeo(`dhf-hull${i}`, () => new THREE.SphereGeometry(1, 26, 4, 0, Math.PI * 2, (i / n) * Math.PI, Math.PI / n)), i % 2 ? 0xfff0d2 : 0x8a5fe0));
  hull.rotation.z = -Math.PI / 2;
  hull.scale.set(2.1, 8.6, 2.1);
  g.add(hull);
  // its nose is a duck's: a beak, and two cross eyes
  g.add(mesh(sph(), 0xffa630, 8.5, -0.1, 0.2, 1.1, 0.34, 0.8), mesh(sph(), 0xf08a1c, 8.3, -0.45, 0.2, 0.8, 0.2, 0.6));
  g.add(mesh(sph(), 0xffffff, 6.3, 0.6, 1.25, 0.55, 0.62, 0.3), mesh(sph(), COLORS.ink, 6.5, 0.5, 1.5, 0.24, 0.3, 0.14));
  const brow = mesh(box(), 0x4b2f92, 6.3, 1.2, 1.4, 1.4, 0.2, 0.2); brow.rotation.z = -0.35; g.add(brow);
  for (const [y, z, rx] of [[1.5, 0, 0], [-1.4, 0, 0], [0, 1.4, Math.PI / 2]]) { const f = mesh(box(), 0xe8455c, -7.5, y, z, 1.9, 1.7, 0.18); f.rotation.x = rx; f.rotation.z = y ? Math.sign(y) * 0.35 : 0; g.add(f); }
  // the gondola, as long as the row of ropes, and the winches on it
  g.add(mesh(box(), 0xd8985a, 0, -2.75, 0, 15.6, 0.7, 1.5), mesh(box(), 0x8a5a34, 0, -2.36, 0, 15.9, 0.16, 1.7), mesh(box(), 0x9a6a3e, 0, -2.8, 0.02, 15.64, 0.12, 1.52));
  for (const x of [-6, -2, 2, 6]) g.add(mesh(box(), 0x5a3a24, x, -2.05, 0.6, 0.1, 0.8, 0.1), mesh(sph(), basic(0xffe08a), x, -2.7, 0.86, 0.17, 0.17, 0.12));
  const props = [];
  for (const s of [-1, 1]) { const p = new THREE.Group(); p.position.set(-8.4, -2.7 + s * 0.02, s * 0.5); p.add(mesh(box(), 0xe8455c, 0, 0, 0, 0.1, 1.9, 0.24)); g.add(p); props.push(p); }
  g.userData = { props };
  return g;
}

function makeBasket() {
  const g = new THREE.Group();
  g.add(mesh(sharedGeo('dhf-basket', () => new THREE.CylinderGeometry(0.62, 0.46, 0.5, 14, 1, false)), 0xe0a468, 0, 0, 0), mesh(sharedGeo('dhf-rim', () => new THREE.TorusGeometry(0.62, 0.07, 6, 20)), 0x8a5a34, 0, 0.25, 0));
  g.children[1].rotation.x = Math.PI / 2;
  g.position.set(-0.1, 1.55, 0);
  const eggs = [];
  for (let i = 0; i < EGGS + 1; i++) { const a = i * 2.4, r = i ? 0.34 : 0; const e = mesh(sph(), i === EGGS ? 0xffcf3a : 0xfff6e2, Math.cos(a) * r, 0.28 + (i > 4 ? 0.2 : 0), Math.sin(a) * r, 0.2, 0.26, 0.2); e.visible = false; eggs.push(e); g.add(e); }
  const cream = new THREE.Group();
  for (const [x, y, z, r] of [[0.9, 0.35, 0, 0.42], [0.75, 0.55, 0.25, 0.26], [0.45, 0.2, 0.3, 0.3], [1.15, 0.15, 0.2, 0.2]]) cream.add(mesh(sph(), 0xfffaf0, x, y, z, r, r * 0.7, r));
  cream.visible = false;
  g.add(cream);
  g.userData = { eggs, cream };
  return g;
}

export const DuckFinale = {
  /** The hunt's last act, in the evening. */
  startFinale() {
    this.phase = 'finale';
    this.clearTargets();
    for (const x of this.extras) this.scene.remove(x.model);
    this.extras = [];
    this.gift = null;
    this.setLook(2);
    const ship = makeShip();
    ship.position.set(-this.halfW - 14, this.shipY, -1.5);
    this.scene.add(ship);
    const F = this.fin = { t: 0, ship, eggs: [], saved: 0, lost: 0, stage: 0, pieT: 9, dogX: 0, dogV: 0, lick: 0, jump: 0, ready: 0, golden: false };
    const order = [...WIND].sort(() => Math.random() - 0.5);
    const hard = 1 + 0.12 * (this.tour || 0) + 0.05 * (this.players.length - 1);
    F.hard = hard;
    // forgiving timing ("Help me play"): the ropes go slower and the basket is wider
    F.ease = Math.max(...this.players.map((p) => timingScale(p)));
    for (let i = 0; i < EGGS; i++) {
      const x = this.extra('egg', makeEgg(false, SPOTS[i]), new THREE.Vector3(0, -9, 0), new THREE.Vector3(), 0.85);
      x.i = i; x.ox = (i - (EGGS - 1) / 2) * 2.35; x.len = LEN[i]; x.wind = LEN[i] / (order[i] / hard * F.ease); x.shut = true;
      x.rope = mesh(box(), 0x6a4a30, 0, 0, 0, 0.07, 1, 0.07);
      this.scene.add(x.rope);
      F.eggs.push(x);
    }
    F.basket = makeBasket();
    this.dogAnim = null;
    this.dog.visible = true;
    this.dog.userData.bang.visible = false;
    this.dog.add(F.basket);
    this.dog.rotation.set(0, 0, 0);
    F.ring = mesh(sharedGeo('dhf-ring', () => new THREE.RingGeometry(0.8, 1.15, 28)), basic(0xffffff, { transparent: true, opacity: 0.85, depthWrite: false }), 0, DOG_Y + 0.06, DOG_Z);
    F.ring.rotation.x = -Math.PI / 2;
    F.ring.visible = false;
    this.scene.add(F.ring);
    for (const s of this.shooters) s.ammo = 3;
    this.showCallout(t('duckhunt.fin.start'), t('duckhunt.fin.how'), 5.5);
    say(`${t('duckhunt.fin.start')} ${t('duckhunt.fin.how')}`, 'narrator');
    this.game.audio.play('dizzy');
  },

  get shipY() { return this.top - 2.5; },
  /** How much smaller the world is on the dog's path than on the ducks' plane, for the same place on the screen. */
  get near() { return (this.camD - DOG_Z) / this.camD; },
  get catchR() { return CATCH * (this.fin.ease > 1 ? 1.35 : 1); },

  updateFinale(dt) {
    const F = this.fin;
    F.t += dt;
    for (const s of this.shooters) { // (the lasers charge themselves here)
      s.charge = (s.charge || 0) + dt;
      if (s.ammo < 3 && s.charge > 0.42) { s.ammo++; s.charge = 0; }
    }
    this.finDog(dt);
    this.finShip(dt);
    this.finFalls(dt);
    if (F.over !== undefined) { F.over -= dt; if (F.over <= 0) this.end(); return; }
    // his pies: at the dog, where he is when they are thrown
    F.pieT -= dt;
    if (F.pieT <= 0) {
      const from = F.golden ? F.baron.model.position : F.ship.position;
      const p = this.extra('pie', this.makePie(), from, new THREE.Vector3(), 0.7);
      p.from = from.clone().add(new THREE.Vector3(F.golden ? 0 : rnd(-6, 6), F.golden ? 0.4 : -2.2, 1));
      p.to = new THREE.Vector3(F.dogX, DOG_Y + 1.1, DOG_Z);
      p.life = 2.5 / F.hard;
      F.pieT = Math.max(2.6, 5.4 - (F.saved + F.lost) * 0.3) / F.hard;
      this.game.audio.play('whoosh');
    }
    if (F.lost > MAY_LOSE) { this.finOver(false); return; }
    if (!F.golden && F.eggs.every((x) => x.state === 'done')) this.startGolden();
  },

  /** The dog runs to where the crosshair points (to the middle of several). */
  finDog(dt) {
    const F = this.fin, d = this.dog, u = d.userData, lim = this.halfW * this.near - 1.4;
    const want = clamp((this.shooters.reduce((n, s) => n + s.x, 0) / this.shooters.length) * this.near, -lim, lim);
    F.lick = Math.max(0, F.lick - dt);
    F.jump = Math.max(0, F.jump - dt);
    const dx = want - F.dogX, v = F.lick > 0 || F.over !== undefined ? 0 : clamp(dx * 7, -RUN, RUN);
    F.dogV += (v - F.dogV) * Math.min(1, dt * 14);
    F.dogX += F.dogV * dt;
    const run = Math.abs(F.dogV) > 0.6;
    if (run) F.face = Math.sign(F.dogV);
    const face = (F.face ||= 1) > 0 ? 0 : Math.PI;
    d.position.set(F.dogX, DOG_Y + (F.jump > 0 ? Math.sin((F.jump / 0.45) * Math.PI) * 0.8 : 0), DOG_Z);
    d.rotation.set(0, d.rotation.y + (face - d.rotation.y) * Math.min(1, dt * 14), 0);
    F.step = (F.step || 0) + Math.abs(F.dogV) * dt * 2.2;
    u.legs.forEach((l, i) => { l.rotation.z = run ? Math.sin(F.step * 2 + (i % 2 ? Math.PI : 0) + (i > 1 ? 1.6 : 0)) * 0.75 : 0; });
    u.head.rotation.z = F.lick > 0 ? Math.sin(F.lick * 18) * 0.12 - 0.1 : 0.32; // (looks up at the eggs)
    u.tail.rotation.z = 0.6 + Math.sin(F.t * (F.lick > 0 ? 20 : 11)) * 0.35;
    F.basket.userData.cream.visible = F.lick > 0;
  },

  finShip(dt) {
    const F = this.fin, S = F.ship;
    for (const p of S.userData.props) p.rotation.x += dt * 24;
    if (F.flee) { // it is over, or only the golden egg is left: off with the ship
      S.position.x += dt * (F.flee += dt * 9); S.position.y += dt * 2.4; S.rotation.z += (0.22 - S.rotation.z) * Math.min(1, dt * 2);
      S.visible = S.position.x < this.halfW + 30;
    } else {
      const go = Math.min(1, F.t / 4.2), e = 1 - (1 - go) ** 3, sway = Math.max(0, F.t - 4.2), lim = Math.max(1.5, this.halfW - 9.5);
      S.position.x = (-this.halfW - 14) * (1 - e) + Math.sin(sway * 0.32 * F.hard) * lim;
      S.position.y = this.shipY + Math.sin(F.t * 0.9) * 0.22;
      S.rotation.z = Math.cos(sway * 0.32) * -0.025;
    }
    F.ready = F.t > 4.6;
    for (const x of F.eggs) {
      x.shut = !F.ready;
      if (x.state !== 'fly') continue;
      if (F.ready && F.over === undefined) x.len -= x.wind * dt;
      const left = (x.len - 0.7) / x.wind, y0 = S.position.y - 3.05, soon = F.ready && left < 6;
      const sw = Math.sin(F.t * 1.6 + x.i) * 0.07 + (soon ? Math.sin(F.t * 17) * 0.05 : 0);
      x.pos.set(S.position.x + x.ox + Math.sin(sw) * x.len, y0 - Math.cos(sw) * x.len, 0);
      x.model.rotation.z = sw;
      x.model.scale.setScalar(soon ? 1 + Math.sin(F.t * 9) * (calmOn() ? 0.03 : 0.08) : 1);
      x.rope.position.set(S.position.x + x.ox + Math.sin(sw) * x.len * 0.5, y0 - (x.len - 0.8) * 0.5, 0);
      x.rope.scale.y = Math.max(0.05, x.len - 0.8);
      x.rope.rotation.z = sw;
      if (soon && !x.told) { x.told = true; this.game.audio.play('beep'); this.floater('!', '#ff3b5c', x.pos.clone().add(_v.set(0.9, 0.6, 0))); }
      if (left <= 0) { // wound in
        this.scene.remove(x.rope);
        x.state = 'done';
        this.finLose('duckhunt.fin.gone', x.pos);
      }
    }
    if (F.baron) this.finBaron(dt);
  },

  /** Loose eggs fall; the ring on the path shows where the next one lands. */
  finFalls(dt) {
    const F = this.fin, falling = this.extras.filter((x) => x.state === 'loose');
    for (const x of falling) {
      x.vy = Math.min(11, x.vy + 8.5 * dt);
      const k0 = (x.y0 - DOG_Y - 1.6) || 1;
      x.pos.y -= x.vy * dt;
      const k = clamp((x.y0 - x.pos.y) / k0, 0, 1);
      x.pos.z = DOG_Z * k;
      x.pos.x = x.x0 * (1 + (this.near - 1) * k); // (straight down on the screen)
      x.model.rotation.z += dt * 3;
      if (x.pos.y > DOG_Y + 1.7) continue;
      const near = Math.abs(x.pos.x - F.dogX) < this.catchR && F.lick <= 0;
      if (!near && x.pos.y > DOG_Y + 0.4) continue;
      x.state = 'done';
      if (near) this.finSave(x);
      else if (x.gold) this.dropGold(x);
      else this.finLose('duckhunt.fin.miss', x.pos);
    }
    const next = falling.filter((x) => x.state === 'loose').sort((a, b) => a.pos.y - b.pos.y)[0];
    F.ring.visible = !!next;
    if (next) { F.ring.position.x = next.x0 * this.near; F.ring.scale.setScalar(1 + Math.max(0, next.pos.y - DOG_Y) * 0.09); }
  },

  finSave(x) {
    const F = this.fin;
    F.saved++;
    F.jump = 0.45;
    F.basket.userData.eggs[x.gold ? EGGS : Math.min(EGGS - 1, F.saved - 1)].visible = true;
    const s = x.by, pts = (x.gold ? 5000 : 1500) * this.mult(s);
    s.score += pts;
    this.floater(`${t('duckhunt.fin.home')} +${pts}`, s.p.css, new THREE.Vector3(F.dogX, DOG_Y + 3, DOG_Z));
    this.confetti.burst(new THREE.Vector3(F.dogX, DOG_Y + 1.8, DOG_Z), 0, { count: x.gold ? 70 : 18, speed: x.gold ? 9 : 4, up: 3, colors: [0xfff6e2, 0xffcf3a, 0xffffff], life: 1.1, gravity: -7, size: 0.2 });
    this.game.audio.play(x.gold ? 'star' : 'coin');
    if (x.gold) this.finOver(true); else this.finStage();
  },

  finLose(key, at) {
    const F = this.fin;
    F.lost++;
    this.floater(t(key), '#e63950', at.clone().add(_v.set(0, 0.8, 0)));
    this.puffs.burst(at.clone(), 0xffffff, { count: 8, size: 0.4, life: 0.5, speed: 2 });
    this.game.audio.play('leave');
    this.finStage();
  },

  /** The evening goes on with the eggs: it gets dark half way. */
  finStage() {
    const F = this.fin;
    if (!F.stage && F.saved + F.lost >= 3 && !F.golden) { F.stage = 1; this.setLook(3); }
  },

  // ---------- the golden egg ----------

  startGolden() {
    const F = this.fin;
    F.golden = true;
    F.flee = 2;
    F.goldT = 0;
    F.pieT = 3.5;
    this.setLook(1); // morning comes
    const g = this.makeBaronBasket();
    F.baron = this.extra('hook', g, F.ship.position.clone().add(new THREE.Vector3(0, -2.5, 1)), new THREE.Vector3(), 1.3);
    F.baron.flap = 0;
    F.baron.hp = F.baron.max = 3 + Math.floor((this.players.length - 1) / 2) + Math.min(2, this.tour || 0);
    F.baron.shut = true;
    // three small balloons carry it
    [0xff6fae, 0xffd23f, 0x4cc9f0].forEach((c, i) => { const k = i - 1; g.add(mesh(sph(), c, k * 1.2, 3.1 - Math.abs(k) * 0.4, 0, 0.72, 0.84, 0.72), mesh(box(), 0xffffff, k * 0.8, 1.7, 0, 0.04, 1.9, 0.04)); });
    F.egg = makeEgg(true);
    F.egg.position.set(0, -2.1, 0.1);
    g.add(mesh(box(), 0x6a4a30, 0, -1.3, 0.1, 0.07, 0.6, 0.07), F.egg);
    this.showCallout(t('duckhunt.fin.gold'), t('duckhunt.fin.goldHow'), 3.6);
    say(`${t('duckhunt.fin.gold')} ${t('duckhunt.fin.goldHow')}`, 'narrator');
    this.game.audio.play('beep');
  },

  finBaron(dt) {
    const F = this.fin, b = F.baron;
    if (b.state !== 'fly') return;
    F.goldT += dt;
    b.shut = F.goldT < 1.4 || F.hookT > 0 || F.over !== undefined;
    if (F.hookT > 0) { F.hookT -= dt; if (F.hookT <= 0) { F.egg.visible = true; this.showCallout(t('duckhunt.fin.again'), '', 1.4); } }
    const away = F.goldT > 32 * F.ease || F.over !== undefined, k = 0.62 * F.hard + (b.max - b.hp) * 0.1;
    F.gx = (F.gx || 0) + dt * k;
    const gx = Math.sin(F.gx) * (this.halfW - 3.5), gy = away ? this.top + 9 : this.top * 0.62 + Math.sin(F.gx * 2.3) * 1.6;
    b.model.rotation.z = clamp((b.pos.x - gx) * 0.05, -0.25, 0.25);
    b.pos.x += (gx - b.pos.x) * Math.min(1, dt * 2.2);
    b.pos.y += (gy - b.pos.y) * Math.min(1, dt * (away ? 0.9 : 1.8));
    b.model.userData.prop.rotation.x += dt * 22;
    b.flap += dt * 16;
    for (const w of b.model.userData.wings) w.rotation.x = w.userData.side * (0.4 + Math.sin(b.flap) * 0.6);
    if (b.flash > 0) { b.flash -= dt; this.zap(b.model, b.flash > 0); }
    if (away && F.over === undefined && b.pos.y > this.top + 4) this.finOver(false);
  },

  /** What a laser does here (called from hitExtra). */
  hitFinale(x, s, pay) {
    const F = this.fin;
    if (x.kind === 'egg' && !x.shut) {
      this.loosen(x, s);
      this.scene.remove(x.rope);
      return;
    }
    if (x.kind !== 'hook' || x.shut) { this.game.audio.play('bump'); return; }
    x.hp--;
    x.flash = 0.12;
    pay(400, [0xb79ae0, 0xffffff]);
    this.game.audio.play('boing');
    if (x.hp > 0) return;
    F.egg.visible = false;
    const e = this.extra('egg', makeEgg(true), x.pos.clone().add(_v.set(0, -2.1, 0)), new THREE.Vector3(), 0.85);
    e.gold = true;
    x.shut = true;
    F.hookT = 99; // (nothing on the hook until it is home, or lost)
    this.loosen(e, s);
  },

  loosen(x, s) {
    Object.assign(x, { state: 'loose', by: s, vy: 0, y0: x.pos.y, x0: x.pos.x });
    x.model.userData.sling.visible = false;
    x.model.scale.setScalar(1);
    this.game.audio.play('pop');
    this.confetti.burst(x.pos, 0, { count: 8, speed: 3, up: 1, colors: [0xff4d6d, 0xffffff], life: 0.6, gravity: -6, size: 0.14 });
  },

  /** Nobody under the golden egg: that is one lost, and with one to spare the Baron hooks it up again. */
  dropGold(x) {
    const F = this.fin;
    this.finLose('duckhunt.fin.miss', x.pos);
    if (F.lost > MAY_LOSE) return;
    F.baron.hp = Math.max(2, F.baron.max - 1);
    F.hookT = 1.6;
    F.goldT = Math.min(F.goldT, 18);
  },

  /** A pie came down: on the dog, or on the path. */
  finSplat(x) {
    const F = this.fin;
    x.state = 'done';
    this.puffs.burst(x.pos.clone(), 0xfffaf0, { count: 10, size: 0.4, life: 0.5, speed: 3 });
    this.game.audio.play('splat');
    if (F.over !== undefined || Math.abs(x.to.x - F.dogX) > 1.5) return;
    F.lick = 2.2;
    this.floater(t('duckhunt.fin.lick'), '#e63950', new THREE.Vector3(F.dogX, DOG_Y + 3, DOG_Z));
  },

  finOver(won) {
    const F = this.fin;
    if (F.over !== undefined) return;
    this.won = won;
    F.over = won ? 4.2 : 3;
    F.flee ||= 2;
    F.ring.visible = false;
    for (const q of this.extras) if (q.kind === 'pie') q.state = 'done';
    this.showCallout(t(won ? 'duckhunt.fin.win' : 'duckhunt.fin.away'), '', F.over);
    this.game.audio.play(won ? 'fanfare' : 'leave');
    if (!won) return;
    F.jump = 0.45;
    // the flock comes over to say thanks
    this.flock = Array.from({ length: 7 }, (_, i) => {
      const m = makeDuck(Object.values(DUCK_TYPES)[i % 3]), k = i - 3;
      m.position.set(-this.halfW - 3 - Math.abs(k) * 1.8, this.top * 0.6 + k * 1.05, -1);
      m.rotation.y = -0.3;
      this.scene.add(m);
      return m;
    });
    this.confetti.burst(new THREE.Vector3(0, this.top * 0.55, 0), 0, { count: 90, speed: 11, up: 5, colors: [0xff6fae, 0xffd23f, 0x4cc9f0, 0xffffff], life: 2, gravity: -6, size: 0.28 });
  },

  updateFlock(dt) {
    if (!this.flock) return;
    this.flockT = (this.flockT || 0) + dt;
    this.flock.forEach((m, i) => {
      m.position.x += dt * 9;
      m.position.y += Math.sin(this.flockT * 3 + i) * dt * 0.5;
      for (const w of m.userData.wings) w.rotation.x = w.userData.side * (0.2 + Math.sin(this.flockT * 16 + i) * 0.75);
    });
  },
};
