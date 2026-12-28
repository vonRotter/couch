import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { markA11y } from '../../core/outline.js';
import { skyTexture } from '../../core/world.js';
import { addStrings, t } from '../../core/i18n.js';
import { makeDuck, zapTint } from './models.js';

// Laser Ducks, the second layer (mixed into DuckHuntScene):
//   skies     every round has its own time of day and weather (LOOKS)
//   streak    hits without a miss: x2 from 3, x3 from 6, x4 from 10. A shot into the empty sky ends it.
//   extras    the mail pigeon (do NOT shoot it), gift balloons (wide beam, slow ducks, a fourth shot),
//             and the golden goose (fast; worth a lot, and it turns one of the round's misses into a hit)
//   the Baron after the third round: Baron Quack in his balloon basket. Pop his balloons, shoot his pies out of the
//             air before they reach you, then hit the Baron himself. He gets away after 45 seconds (nothing is lost).
//             After the sixth round he is back for the last act: finale.js.

addStrings({
  en: {
    'duckhunt.mail': 'Oh no, that was the mail! Never shoot the white pigeon.', 'duckhunt.mailTip': 'The white pigeon carries the mail. Let it pass!',
    'duckhunt.gold': 'The golden goose!', 'duckhunt.goldSave': 'The golden goose! A miss became a hit',
    'duckhunt.gift.wide': 'Wide beam!', 'duckhunt.gift.slow': 'Sleepy ducks!', 'duckhunt.gift.ammo': 'Four shots!',
    'duckhunt.streak': 'Streak x{n}', 'duckhunt.streakTip': 'Hit without missing: your points double, then triple!',
    'duckhunt.baron': 'Baron Quack!', 'duckhunt.baronGoal': 'Pop his balloons and shoot down his pies!',
    'duckhunt.baronNow': 'Now the Baron himself!', 'duckhunt.baronWin': 'The Baron is down! +{n}', 'duckhunt.baronAway': 'He got away!', 'duckhunt.pie': 'Splat!',
  },
  no: {
    'duckhunt.mail': 'Å nei, det var posten! Skyt aldri den hvite duen.', 'duckhunt.mailTip': 'Den hvite duen bærer posten. La den passere!',
    'duckhunt.gold': 'Gullgåsa!', 'duckhunt.goldSave': 'Gullgåsa! En bom ble til et treff',
    'duckhunt.gift.wide': 'Bred stråle!', 'duckhunt.gift.slow': 'Søvnige ender!', 'duckhunt.gift.ammo': 'Fire skudd!',
    'duckhunt.streak': 'Rekke x{n}', 'duckhunt.streakTip': 'Treff uten å bomme: poengene dobles, så tredobles!',
    'duckhunt.baron': 'Baron Kvakk!', 'duckhunt.baronGoal': 'Sprekk ballongene og skyt ned kakene hans!',
    'duckhunt.baronNow': 'Nå selve baronen!', 'duckhunt.baronWin': 'Baronen er nede! +{n}', 'duckhunt.baronAway': 'Han kom seg unna!', 'duckhunt.pie': 'Splæsj!',
  },
});

export const LOOKS = [
  { sky: ['#5fc2ff', '#d8f3ff'], sun: [0xfff2dd, 1.9], hemi: [0xffffff, 0x9ad48a, 1.5] },
  { sky: ['#ff8f6b', '#ffe3a8'], sun: [0xffb070, 2.1], hemi: [0xffdcc8, 0xa89060, 1.25], air: { c: 0xfff0b0, n: 24, v: 0.25, s: 0.06, glow: true } }, // sunset, midges
  { sky: ['#0f1c4d', '#5560a8'], sun: [0xb8c8ff, 1.15], hemi: [0x9fb0f0, 0x32486a, 0.95], night: true, air: { c: 0xf6ff8a, n: 30, v: 0.2, s: 0.09, glow: true } }, // night, fireflies
  { sky: ['#a9d3cf', '#f4fff0'], sun: [0xf0ffe8, 1.5], hemi: [0xf4fffa, 0x9ab8a0, 1.7], air: { c: 0xffffff, n: 14, v: 0.6, s: 0.05 } }, // misty morning
  { sky: ['#8b6fd0', '#ffd0e4'], sun: [0xffc6dd, 1.8], hemi: [0xf4dcff, 0x9a8ab8, 1.35], air: { c: 0xffa8cf, n: 40, v: -1.1, s: 0.13 } }, // blossom evening
  { sky: ['#9fb8e0', '#ffffff'], sun: [0xf4f8ff, 1.7], hemi: [0xffffff, 0xd0dcf0, 1.75], air: { c: 0xffffff, n: 110, v: -2.2, s: 0.1 } }, // snow
];

const STILL = new Set(['balloon', 'baron', 'egg', 'hook']); // (moved by the Baron's own code)
const GIFTS = { wide: 0xff8fc0, slow: 0x8fd0ff, ammo: 0xffd23f };
const rnd = (a, b) => a + Math.random() * (b - a);
const _v = new THREE.Vector3();
const ball = (r, col, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = new THREE.Mesh(sharedGeo(`dh-b${r}`, () => new THREE.SphereGeometry(r, 18, 12)), toon(col));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};
const box = (w, h, d, col, x, y, z) => { const m = new THREE.Mesh(sharedGeo(`dh-x${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), toon(col)); m.position.set(x, y, z); return m; };
const finish = (g, wings = []) => { const parts = []; g.traverse((o) => { if (o.isMesh) { o.userData.mat = o.material; parts.push(o); } }); g.userData.parts = parts; g.userData.wings = wings; return g; };

function makePigeon() {
  const g = makeDuck({ body: 0xffffff, wing: 0xe6ebf5, belly: 0xffffff });
  g.userData.head.children[1].material = toon(0xffffff);
  // a red cap, a bag, and a letter with a heart in its feet: nothing like a duck
  g.userData.head.add(ball(0.24, 0xe8455c, -0.02, 0.24, 0, 1.1, 0.6, 1.1));
  g.add(box(0.62, 0.42, 0.06, 0xfffbe8, 0, -0.78, 0), box(0.16, 0.16, 0.08, 0xff5d73, 0, -0.76, 0.01));
  return finish(g, g.userData.wings);
}

function makeGift(kind) {
  const g = new THREE.Group(), b = ball(0.62, GIFTS[kind], 0, 0.5, 0, 1, 1.15, 1);
  g.add(b, ball(0.12, 0xffffff, -0.22, 0.78, 0.5), box(0.03, 0.8, 0.03, 0xffffff, 0, -0.45, 0), box(0.5, 0.42, 0.5, 0xffffff, 0, -0.98, 0), box(0.54, 0.12, 0.54, GIFTS[kind], 0, -0.98, 0));
  return markA11y(finish(g), 'item', [b]);
}

function makePie() {
  const g = new THREE.Group();
  g.add(ball(0.5, 0xe2a15c, 0, 0, 0, 1.2, 1.2, 0.35), ball(0.46, 0xfff6e4, 0, 0, 0.12, 1.1, 1.1, 0.4), ball(0.16, 0xe8344e, 0, 0, 0.36));
  return markA11y(finish(g), 'enemy');
}

function makeBaron() {
  const g = new THREE.Group();
  // a wicker basket with a crooked propeller, and a very grand duck in it
  g.add(box(2.6, 1.1, 1.5, 0xe0a468, 0, -0.5, 0), box(2.8, 0.22, 1.7, 0x8a5a34, 0, 0.08, 0), box(2.62, 0.12, 1.54, 0x9a6a3e, 0, -0.55, 0));
  const prop = new THREE.Group();
  prop.position.set(-1.55, -0.45, 0);
  prop.add(box(0.1, 1.5, 0.2, 0xe8455c, 0, 0, 0), box(0.1, 0.2, 1.5, 0xe8455c, 0, 0, 0));
  const duck = makeDuck({ body: 0x9d6cf0, wing: 0x7a4bd0, belly: 0xe0ccff });
  duck.scale.setScalar(1.15);
  duck.position.set(0.1, 0.75, 0);
  duck.userData.head.add(box(0.5, 0.42, 0.5, 0x2b2340, -0.05, 0.42, 0), box(0.8, 0.07, 0.8, 0x2b2340, -0.05, 0.22, 0), box(0.52, 0.1, 0.52, 0xe8455c, -0.05, 0.29, 0));
  duck.userData.head.add(ball(0.13, 0xffe27a, 0.16, 0.08, 0.27, 1, 1, 0.4)); // the monocle
  // two lanterns, so you see him at night, too
  for (let i = 0; i < 2; i++) g.add(new THREE.Mesh(sharedGeo('dh-lamp', () => new THREE.SphereGeometry(0.2, 12, 9)), basic(0xffe08a)));
  g.children.slice(-2).forEach((m, k) => m.position.set(k ? 1.2 : -1.2, 0.4, 0.8));
  g.add(prop, duck);
  finish(g, duck.userData.wings);
  g.userData.prop = prop;
  g.userData.duck = duck;
  return markA11y(g, 'enemy');
}

export const DuckMore = {
  makePie, makeBaronBasket: makeBaron,
  zap(m, on) { zapTint(m, on, 0xffffff); },

  // ---------- skies ----------

  setLook(round) {
    const lk = LOOKS[(round - 1) % LOOKS.length];
    this.look = lk;
    this.skyNormal?.dispose();
    this.skyNormal = skyTexture(...lk.sky);
    this.scene.background = this.skyNormal;
    const { sun, hemi } = this.lights;
    sun.color.setHex(lk.sun[0]); sun.intensity = lk.sun[1];
    hemi.color.setHex(lk.hemi[0]); hemi.groundColor.setHex(lk.hemi[1]); hemi.intensity = lk.hemi[2];
    if (!this.moon) {
      this.moon = new THREE.Group();
      const disc = new THREE.Mesh(new THREE.CircleGeometry(4.2, 36), basic(0xfff6d6));
      disc.position.set(26, 38, -80);
      this.moon.add(disc);
      const pts = new THREE.InstancedMesh(new THREE.CircleGeometry(0.22, 6), basic(0xffffff), 80), m = new THREE.Matrix4();
      for (let k = 0; k < 80; k++) pts.setMatrixAt(k, m.makeScale(rnd(0.5, 1.3), rnd(0.5, 1.3), 1).setPosition(rnd(-70, 70), rnd(14, 62), -84));
      pts.frustumCulled = false;
      this.moon.add(pts);
      this.scene.add(this.moon);
    }
    this.moon.visible = !!lk.night;
    if (this.airMesh) { this.scene.remove(this.airMesh); this.airMesh.material.dispose(); this.airMesh = null; }
    if (lk.air) {
      const A = lk.air;
      this.airMesh = new THREE.InstancedMesh(sharedGeo('dh-mote', () => new THREE.IcosahedronGeometry(1, 0)), A.glow ? new THREE.MeshBasicMaterial({ color: A.c }) : new THREE.MeshToonMaterial({ color: A.c, emissive: A.c, emissiveIntensity: 0.25 }), A.n);
      this.airMesh.frustumCulled = false;
      this.motes = Array.from({ length: A.n }, () => ({ x: rnd(-22, 22), y: rnd(2, 19), z: rnd(-8, 3), a: rnd(0, 6), v: rnd(0.6, 1.3) }));
      this.scene.add(this.airMesh);
    }
  },

  updateAir(dt) {
    if (!this.airMesh) return;
    const A = this.look.air, o = (this._o ||= new THREE.Object3D()), T = (this.airT = (this.airT || 0) + dt);
    this.motes.forEach((q, k) => {
      q.y += A.v * q.v * dt;
      if (q.y < 1) q.y = 19; else if (q.y > 19) q.y = 1;
      o.position.set(q.x + Math.sin(T * q.v + q.a) * 1.2, q.y, q.z);
      o.rotation.set(T * q.v, T, q.a);
      o.scale.setScalar(A.s * (A.glow ? 0.6 + Math.sin(T * 3 + q.a * 4) * 0.5 : 1));
      o.updateMatrix();
      this.airMesh.setMatrixAt(k, o.matrix);
    });
    this.airMesh.instanceMatrix.needsUpdate = true;
  },

  // ---------- streak ----------

  mult(s) { return s.streak >= 10 ? 4 : s.streak >= 6 ? 3 : s.streak >= 3 ? 2 : 1; },

  countHit(s) {
    const was = this.mult(s);
    s.streak = (s.streak || 0) + 1;
    s.bestStreak = Math.max(s.bestStreak || 0, s.streak);
    const m = this.mult(s);
    if (m > was) {
      this.floater(t('duckhunt.streak', { n: m }), '#ff6fae', new THREE.Vector3(s.x, s.y + 2, 0));
      this.game.audio.play('star');
      if (!this.toldStreak) { this.toldStreak = true; this.game.ui.toast(t('duckhunt.streakTip'), 3200); }
    }
    return m;
  },

  // ---------- extras ----------

  extra(kind, model, pos, vel, r) {
    model.position.copy(pos);
    this.scene.add(model);
    const x = { extra: true, kind, model, pos: model.position, vel, r, state: 'fly', t: 0, flap: 0, sx: pos.x, sy: pos.y, ss: 1, svx: 0, svy: 0 };
    this.extras.push(x);
    return x;
  },

  /** What else is in the air this flight (at most one thing at a time). */
  planExtras() {
    if (this.extras.length) return;
    const r = this.round, k = Math.random(), side = Math.random() < 0.5 ? -1 : 1, X = side * (this.halfW + 1.5);
    this.extraIn = rnd(0.5, 1.6);
    if (r >= 2 && !this.goldDone && this.flightIndex >= this.flights / 2 && k < 0.45) this.nextExtra = () => {
      this.goldDone = true;
      const g = makeDuck({ body: 0xffc93c, wing: 0xffa62b, belly: 0xfff0b0 });
      g.scale.setScalar(1.15);
      this.extra('gold', g, new THREE.Vector3(X, rnd(9, 12.5), 0), new THREE.Vector3(-side * (10 + r * 0.4), 0, 0), 0.9);
      this.game.audio.play('star');
      this.showCallout(t('duckhunt.gold'), '', 1.1);
    };
    else if (r >= 2 && k < 0.62) this.nextExtra = () => {
      const g = makePigeon();
      g.scale.setScalar(1.25);
      this.extra('mail', g, new THREE.Vector3(X, rnd(6.5, 12), 0), new THREE.Vector3(-side * rnd(4.5, 6), 0, 0), 0.85);
      if (!this.toldMail) { this.toldMail = true; this.game.ui.toast(t('duckhunt.mailTip'), 3200); }
    };
    else if (k > 0.72 && !this.gift) this.nextExtra = () => {
      const kinds = this.clay ? ['wide', 'ammo'] : ['wide', 'slow', 'ammo'], kind = kinds[Math.floor(Math.random() * kinds.length)];
      this.extra('gift', makeGift(kind), new THREE.Vector3(rnd(-0.7, 0.7) * this.halfW, 3, -0.5), new THREE.Vector3(0, 2.6, 0), 0.85).gift = kind;
    };
    else this.nextExtra = null;
  },

  updateExtras(dt) {
    if (this.nextExtra && this.phase === 'flight') { this.extraIn -= dt; if (this.extraIn <= 0) { this.nextExtra(); this.nextExtra = null; } }
    for (const x of this.extras) {
      x.t += dt;
      const m = x.model;
      if (x.state === 'fly') {
        x.pos.addScaledVector(x.vel, dt);
        if (x.kind === 'pie') {
          x.pos.lerpVectors(x.from, x.to, Math.min(1, x.t / x.life));
          x.pos.y += Math.sin(Math.min(1, x.t / x.life) * Math.PI) * 1.6;
          m.scale.setScalar(0.8 + (x.t / x.life) * 0.7);
          m.rotation.z += dt * 5;
          if (x.t >= x.life) this.splat(x);
        } else if (x.kind === 'gift') { x.pos.x += Math.sin(x.t * 1.7) * dt * 1.2; m.rotation.z = Math.sin(x.t * 1.7) * 0.12; if (x.pos.y > this.top + 2) x.state = 'done'; } else if (!STILL.has(x.kind)) {
          x.pos.y += Math.sin(x.t * (x.kind === 'gold' ? 5 : 2.2)) * dt * (x.kind === 'gold' ? 7 : 2);
          m.rotation.y = x.vel.x > 0 ? -0.3 : Math.PI + 0.3;
          x.flap += dt * (x.kind === 'gold' ? 24 : 13);
          for (const w of m.userData.wings) w.rotation.x = w.userData.side * (0.2 + Math.sin(x.flap) * 0.75);
          if (x.kind === 'gold' && Math.random() < dt * 18) this.confetti.burst(x.pos, 0, { count: 1, speed: 1, up: 0, colors: [0xffe27a, 0xffffff], life: 0.7, gravity: -2, size: 0.18 });
          if (Math.abs(x.pos.x) > this.halfW + 3) x.state = 'done';
        }
      } else if (x.state === 'drop') { x.vel.y -= 14 * dt; x.pos.addScaledVector(x.vel, dt); m.rotation.z += dt * 6; if (x.pos.y < 2) x.state = 'done'; }
      const pr = this.project(x.pos);
      if (dt > 0 && x.t > dt) { x.svx = (pr.x - x.sx) / dt; x.svy = (pr.y - x.sy) / dt; }
      x.sx = pr.x; x.sy = pr.y; x.ss = pr.s * (x.kind === 'pie' ? m.scale.x : 1);
    }
    for (const x of this.extras) if (x.state === 'done') this.scene.remove(x.model);
    this.extras = this.extras.filter((x) => x.state !== 'done');
    for (const s of this.splats || []) { s.t -= dt; s.el.style.opacity = String(Math.min(1, s.t)); s.el.style.marginTop = `${(3 - s.t) * 1.2}vh`; if (s.t <= 0) s.el.remove(); }
    if (this.splats) this.splats = this.splats.filter((s) => s.t > 0);
  },

  hitExtra(x, s) {
    const at = x.pos.clone().add(_v.set(0, 1, 0)), pay = (n, burst) => {
      const pts = Math.round((n * this.mult(s)) / 100) * 100;
      s.score += pts;
      this.floater(`+${pts}`, s.p.css, at);
      this.confetti.burst(x.pos, 0, { count: 20, speed: 6, up: 1.5, colors: burst, life: 0.9, gravity: -5, size: 0.2 });
    };
    if (x.kind === 'mail') {
      x.state = 'drop'; x.vel.set(0, 3, 0);
      s.streak = 0;
      const cost = Math.min(s.score, 500);
      s.score -= cost;
      this.mailHits = (this.mailHits || 0) + 1;
      this.floater(cost ? `-${cost}` : '!', '#e63950', at);
      this.game.ui.toast(t('duckhunt.mail'), 2600);
      this.game.audio.play('leave');
      return;
    }
    this.countHit(s);
    if (this.fin && x.kind !== 'pie') { this.hitFinale(x, s, pay); return; }
    if (x.kind === 'gold') {
      x.state = 'done';
      pay(3000, [0xffe27a, 0xffc93c, 0xffffff]);
      const miss = this.marks.find((m) => m.state === 'miss');
      if (miss) { miss.state = 'hit'; miss.css = '#ffc93c'; }
      this.showCallout(t(miss ? 'duckhunt.goldSave' : 'duckhunt.gold'), '', 1.6);
      this.game.audio.play('fanfare');
    } else if (x.kind === 'gift') {
      x.state = 'done';
      pay(300, [GIFTS[x.gift], 0xffffff]);
      this.gift = x.gift; // (for the rest of the round, for everyone)
      if (x.gift === 'ammo') for (const q of this.shooters) q.ammo++;
      this.showCallout(t(`duckhunt.gift.${x.gift}`), '', 1.4);
      this.game.audio.play('coin');
    } else if (x.kind === 'pie') { x.state = 'done'; pay(200, [0xfff6e4, 0xe2a15c, 0xe8344e]); this.game.audio.play('pop'); } else this.hitBaron(x, s, pay);
  },

  // ---------- Baron Quack ----------

  startBaron() {
    const n = this.players.length, lv = Math.max(1, Math.round(this.round / 3));
    this.phase = 'baron';
    this.clearTargets();
    this.gift = null;
    const g = makeBaron();
    const b = this.extra('baron', g, new THREE.Vector3(0, this.top + 4, -1), new THREE.Vector3(), 1.25);
    b.hp = b.max = 4 + lv + n;
    b.shut = true;
    this.baron = { b, lv, t: 0, pieT: 3, balloons: [], hp0: 0, lost: 0 };
    for (let k = -1; k <= 1; k++) {
      const m = new THREE.Group(), skin = ball(0.95, [0xff6fae, 0xffd23f, 0x4cc9f0][k + 1], 0, 0, 0, 1, 1.15, 1);
      m.add(skin, ball(0.2, 0xffffff, -0.32, 0.45, 0.72), box(0.04, 2.4, 0.04, 0xffffff, 0, -2.1, 0));
      const x = this.extra('balloon', markA11y(finish(m), 'target', [skin]), b.pos, new THREE.Vector3(), 1.0);
      x.k = k; x.hp = 1 + Math.ceil((lv + n) / 2);
      this.baron.balloons.push(x);
      this.baron.hp0 += x.hp;
    }
    for (const s of this.shooters) s.ammo = 3;
    this.showCallout(t('duckhunt.baron'), t('duckhunt.baronGoal'), 2.6);
    this.game.audio.play('dizzy');
  },

  updateBaron(dt) {
    const B = this.baron, b = B.b;
    B.t += dt;
    for (const s of this.shooters) { // (the lasers charge themselves here)
      s.charge = (s.charge || 0) + dt;
      if (s.ammo < 3 && s.charge > 0.42) { s.ammo++; s.charge = 0; }
    }
    if (B.end) { B.end -= dt; if (B.end <= 0) this.endBaron(); return; }
    const left = B.balloons.filter((x) => x.state === 'fly').length, wild = 1 + (3 - left) * 0.28 + B.lv * 0.08;
    B.px = (B.px || 0) + dt * wild;
    const away = B.t > 45, goalY = away ? this.top + 9 : this.top * 0.66 + Math.sin(B.px * 1.3) * 1.7;
    const gx = Math.sin(B.px * 0.75) * (this.halfW - 4);
    const dx = gx - b.pos.x;
    b.pos.x += dx * Math.min(1, dt * 2);
    b.pos.y += (goalY - b.pos.y) * Math.min(1, dt * (away ? 1.2 : 1.6));
    b.model.rotation.z = Math.max(-0.25, Math.min(0.25, -dx * 0.06)) + Math.sin(B.t * 3) * 0.05 * (4 - left);
    b.model.userData.prop.rotation.x += dt * 22;
    b.flap += dt * 16;
    for (const w of b.model.userData.wings) w.rotation.x = w.userData.side * (0.5 + Math.sin(b.flap) * (b.shut ? 0.25 : 0.7));
    if (b.flash > 0) { b.flash -= dt; zapTint(b.model, b.flash > 0, 0xffffff); }
    for (const x of B.balloons) if (x.state === 'fly') {
      x.pos.set(b.pos.x + x.k * 1.75, b.pos.y + 3.6 - Math.abs(x.k) * 0.5 + Math.sin(B.t * 2 + x.k) * 0.12, b.pos.z);
      x.model.rotation.z = -x.k * 0.22;
      if (x.flash > 0) { x.flash -= dt; zapTint(x.model, x.flash > 0, 0xffffff); }
    }
    B.pieT -= dt;
    if (B.pieT <= 0 && !away) {
      const shots = B.lv > 1 && left < 3 ? 2 : 1;
      for (let k = 0; k < shots; k++) {
        const p = this.extra('pie', makePie(), b.pos, new THREE.Vector3(), 0.62);
        p.from = b.pos.clone().add(new THREE.Vector3(0, 0.4, 1));
        p.to = new THREE.Vector3(rnd(-0.6, 0.6) * this.halfW, rnd(5, 9), 5);
        p.life = Math.max(1.5, 2.7 - B.lv * 0.2);
      }
      B.pieT = Math.max(1.1, 2.5 - B.lv * 0.2 - (3 - left) * 0.3);
      this.game.audio.play('whoosh');
    }
    if (away && b.pos.y > this.top + 6) { this.showCallout(t('duckhunt.baronAway'), '', 2); this.game.audio.play('leave'); B.end = 1.8; }
  },

  hitBaron(x, s, pay) {
    const B = this.baron;
    if (x.kind === 'balloon') {
      x.hp--;
      x.flash = 0.1;
      pay(300, [0xffffff]);
      this.game.audio.play('boing');
      if (x.hp > 0) return;
      x.state = 'done';
      pay(1000, [0xff6fae, 0xffd23f, 0x4cc9f0, 0xffffff]);
      this.game.audio.play('pop');
      if (B.balloons.every((q) => q.state !== 'fly')) { x = B.b; x.shut = false; this.showCallout(t('duckhunt.baronNow'), '', 1.6); this.game.audio.play('beep'); }
    } else if (x.shut) { this.floater('!', '#ffffff', x.pos.clone().add(_v.set(0, 2, 0))); this.game.audio.play('bump'); } else {
      x.hp--;
      x.flash = 0.12;
      pay(400, [0xb79ae0, 0xffffff]);
      this.game.audio.play('boing');
      if (x.hp > 0) return;
      x.state = 'drop'; x.vel.set(2, 7, 0);
      zapTint(x.model, false);
      const won = 5000 * B.lv;
      if (this.versus) s.score += won; else this.teamBonus += won;
      this.baronsDown = (this.baronsDown || 0) + 1;
      this.showCallout(t('duckhunt.baronWin', { n: won }), '', 2.4);
      this.game.audio.play('fanfare');
      this.confetti.burst(x.pos, 0, { count: 90, speed: 10, up: 5, colors: [0xff6fae, 0xffd23f, 0x4cc9f0, 0xffffff, COLORS.gold], life: 1.8, gravity: -7, size: 0.3 });
      for (const q of this.extras) if (q.kind === 'pie') q.state = 'done';
      B.end = 2.4;
    }
  },

  /** A pie got through: cream on the screen for three seconds, and the streaks are gone. */
  splat(x) {
    if (this.fin) { this.finSplat(x); return; }
    x.state = 'done';
    for (const s of this.shooters) s.streak = 0;
    const el = this.game.ui.label('duck-splat');
    el.style.left = `${50 + (x.sx / this.halfW) * 45}%`;
    el.style.top = `${100 - (x.sy / this.top) * 100}%`;
    (this.splats ||= []).push({ el, t: 3 });
    this.floater(t('duckhunt.pie'), '#e63950', new THREE.Vector3(x.sx, x.sy + 1.5, 0));
    this.game.audio.play('splat');
  },

  endBaron() {
    for (const x of this.extras) this.scene.remove(x.model);
    this.extras = [];
    this.baron = null;
    this.startRound(this.round + 1);
  },
};
