import * as THREE from 'three';
import { t, addStrings } from '../../core/i18n.js';
import { guestGot, GUEST_WON } from '../../core/guestlink.js';
import { SITES, heightAt } from './map.js';
import { PLANET, PUDDLES } from './sitemodels.js';

// The guest games' own places (map.js SITES, models in sitemodels.js): each game can be started where it belongs, on
// top of its door in the Guest House. A place sleeps until you come, then does something of its own: the spire lights
// its windows one by one, the fighter lifts off its legs, the dome opens, the tiny people stop and wave, the car
// starts, the two paints push at each other (and stick to your feet), and round the little planet you weigh next to
// nothing, so you can hop from rock to rock and stand on top of it.
// Nothing here is a prize or saved; the one thing that shows a win is the spire's lamp (the game's last fight).

addStrings({
  en: {
    'isl.mail.sites': 'Hi {name}! Have you seen? The guest games have places of their own on the island now: a rocket by the lighthouse, a red car by the road, a tiny country by the beach... and across the river stands a dark tower that lights up when you come close. They are all on your map, and the doors in the Guest House still work. Pip',
    'st.t.planet': 'You are standing on a planet of your own!',
  },
  no: {
    'isl.mail.sites': 'Hei {name}! Har du sett? Gjestespillene har fått sine egne steder på øya nå: en rakett ved fyret, en rød bil ved veien, et bitte lite land ved stranda... og på andre siden av elva står et mørkt tårn som tenner lysene når du kommer nær. Alle er på kartet ditt, og dørene i Gjestehuset virker fortsatt. Pip',
    'st.t.planet': 'Du står på din egen planet!',
  },
});

const WAKE = 7.5, SLEEP = 9.5; // (m) it wakes when you are this near, and settles when you are this far off
const FLOAT_R = 6.2, FLOAT = 0.34; // round the little planet: how far out, and how much of your weight is left
const HELLO = 25; // (s) at least, between two greetings of the same place
const PRINTS = 36;
const ease = (v, to, dt, k = 3) => v + (to - v) * Math.min(1, dt * k);
const DARK = new THREE.Color(0x1d1830), WARM = new THREE.Color(0xffc060);

export class Sites {
  constructor(host) {
    this.host = host;
    this.t = 0;
    this.list = SITES.map((s) => ({ ...s, y: heightAt(s.x, s.z), m: host.map.sites[s.key], k: 0, near: false, said: -99, d: 99 }));
    this.by = Object.fromEntries(this.list.map((s) => [s.key, s]));
    this.tuneSpire(true);
    // the paint you carry off on your feet
    this.prints = new THREE.InstancedMesh(new THREE.CircleGeometry(0.15, 10).rotateX(-Math.PI / 2).scale(0.75, 1, 1.15), new THREE.MeshBasicMaterial({ color: 0xffffff }), PRINTS);
    this.prints.frustumCulled = false; this.prints.visible = false;
    for (let i = 0; i < PRINTS; i++) this.prints.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0));
    host.scene.add(this.prints);
    this.step = { n: 0, left: 0, c: new THREE.Color(), x: 0, z: 0, side: 1 };
  }

  /** How much of your weight is left where you are (island.js updateVertical). */
  gravity(P) { const s = this.by.starhop; return Math.hypot(P.x - s.x, P.z - s.z) < FLOAT_R ? FLOAT : 1; }

  /** The lamp at the top of the spire burns, and its light goes round, once the game's last fight is won. */
  tuneSpire(first = false) {
    const m = this.by.soulspire.m, won = GUEST_WON.soulspire.every((e) => guestGot(this.host.save, 'soulspire', e));
    if (!first && won === this.won) return;
    this.won = won;
    m.lamp.material.color.set(won ? 0xfff0b8 : 0x4a4a66); m.rays.visible = won;
  }

  update(dt) {
    const P = this.host.player, H = this.host;
    this.t += dt;
    const away = !P || H.indoors || H.isle2?.here();
    for (const s of this.list) {
      s.d = away ? 99 : Math.hypot(P.x - s.x, P.z - s.z);
      const was = s.near;
      s.near = s.d < (was ? SLEEP : WAKE);
      s.k = ease(s.k, s.near ? 1 : 0, dt, s.near ? (s.key === 'soulspire' ? 0.6 : 1.6) : 1.1);
      if (s.near && !was && this.t - s.said > HELLO) { s.said = this.t; if (H.mode === 'walk' && this.t > 1.5) this.hello(s.key); }
      if (s.d < 45 || s.k > 0.01) this[s.key](s, dt, P);
    }
    this.walkPaint(P, away);
  }

  /** The sound a place greets you with. */
  hello(key) {
    const A = this.host.game.audio, tone = (f, d, o) => A.tone(f, d, o);
    if (key === 'soulspire') for (const [f, dl] of [[131, 0], [196, 0.05], [311, 0.1], [131, 1.5], [196, 1.55]]) tone(f, 2.2, { type: 'sine', vol: 0.06, delay: dl, attack: 0.01 });
    if (key === 'foothold') { A.noise(0.7, { vol: 0.1, freq: 1500, q: 0.5 }); tone(880, 0.09, { type: 'sine', vol: 0.06, delay: 0.5 }); tone(1174, 0.12, { type: 'sine', vol: 0.06, delay: 0.62 }); }
    if (key === 'tachyon') { tone(70, 1.6, { type: 'sawtooth', vol: 0.05, slide: 2.6, attack: 0.3 }); tone(420, 1.4, { type: 'sine', vol: 0.03, slide: 2, attack: 0.4 }); }
    if (key === 'starhop') [72, 79, 84, 91].forEach((n, i) => tone(440 * 2 ** ((n - 69) / 12), 0.5, { type: 'sine', vol: 0.05, delay: i * 0.13 }));
    if (key === 'starlite') { A.play('splat'); tone(520, 0.12, { type: 'triangle', vol: 0.07, slide: 1.5, delay: 0.2 }); }
    if (key === 'beanopocene') [0, 1, 2, 3, 4].forEach((i) => tone(1300 + ((i * 370) % 700), 0.07, { type: 'triangle', vol: 0.035, slide: 1.3, delay: i * 0.09 }));
    if (key === 'tenning') { for (const dl of [0, 0.2]) { tone(392, 0.13, { type: 'square', vol: 0.045, delay: dl }); tone(494, 0.13, { type: 'square', vol: 0.04, delay: dl }); } A.noise(0.6, { vol: 0.07, freq: 130, q: 0.8, type: 'lowpass', delay: 0.35 }); }
  }

  // ---------- each place, every frame: s.k goes from 0 (asleep) to 1 (awake) ----------

  soulspire(s) {
    const m = s.m, night = this.host.night || 0;
    m.lit.forEach((q, i) => { const on = THREE.MathUtils.clamp(s.k * 7.5 - i, 0, 1), base = this.won ? 0.6 : 0.12 * night; q.color.lerpColors(DARK, WARM, Math.max(on, base) * (0.88 + 0.12 * Math.sin(this.t * (5 + i) + i * 2))); });
    m.flames.forEach((f, i) => { f.position.y = 1.96 + Math.sin(this.t * 2.1 + i * 2) * 0.05; f.scale.setScalar(0.45 + s.k * 0.65 + Math.sin(this.t * 9 + i) * 0.06); });
    if (this.won) { m.rays.rotation.y = this.t * 0.5; m.lamp.scale.setScalar(1 + Math.sin(this.t * 2) * 0.06); }
    this.tuneSpire();
  }

  foothold(s, dt, P) {
    const m = s.m;
    m.door.position.y = 0.66 + THREE.MathUtils.smoothstep(s.k, 0.25, 0.8) * 1.0; m.door.scale.y = Math.max(0.04, 1 - THREE.MathUtils.smoothstep(s.k, 0.25, 0.8)); // (up into the frame)
    m.inside.material.color.setHex(0x3a4256).lerp(WARM, s.k * 0.85);
    // the dish turns to whoever comes, else it searches the sky
    const want = s.near && P ? Math.atan2(P.x - (s.x + 2.3), P.z - (s.z - 0.2)) : Math.sin(this.t * 0.25) * 1.4, y = m.dish.rotation.y;
    m.dish.rotation.y = y + Math.atan2(Math.sin(want - y), Math.cos(want - y)) * Math.min(1, dt * 2.2);
    m.lamps.forEach((l, i) => l.material.color.setHex(Math.sin(this.t * 3 + i * Math.PI) > 0 ? 0xffb050 : 0x7a4a2a));
    m.cloth.rotation.y = Math.sin(this.t * 2.4) * 0.22;
  }

  tachyon(s) {
    const m = s.m, up = THREE.MathUtils.smoothstep(s.k, 0.1, 0.9);
    m.ship.position.y = 0.92 + up * (0.42 + Math.sin(this.t * 1.7) * 0.06); m.ship.rotation.z = up * Math.sin(this.t * 1.1) * 0.05; m.ship.rotation.x = -up * 0.05;
    m.canopy.rotation.x = -up * 0.75;
    m.legs.scale.y = Math.max(0.02, 1 - up); m.legs.position.y = up * 0.2;
    for (const f of m.fire) { f.visible = up > 0.03; f.scale.set(0.5 + up * 0.5, 0.5 + up * 0.5, up * (0.8 + Math.sin(this.t * 31) * 0.12)); }
    m.edge.forEach((q, i) => q.color.setHex(0x35508a).lerp(WARM, Math.max(0, Math.sin(this.t * 4 - i * 1.047)) * (0.25 + 0.75 * s.k)));
  }

  starhop(s, dt, P) {
    const m = s.m, on = !!P && P.on?.planet && !P.air;
    m.body.rotation.y += dt * (on ? 0.12 : 0.3 + s.k * 0.4); m.orbit.rotation.y += dt * 0.9;
    m.rocks.forEach((r, i) => { r.position.y = s.m.plats[i].top - s.y + (P?.on === s.m.plats[i] && !P.air ? 0 : Math.sin(this.t * 1.3 + i * 2) * 0.03); });
    if (on && !this.up) {
      this.up = true;
      const A = this.host.game.audio; A.play('star');
      this.host.confetti.burst(new THREE.Vector3(s.x + PLANET.x, P.fy + 1.2, s.z + PLANET.z), 0, { count: 36, speed: 5, up: 4, life: 1.6, gravity: -2, colors: [0xffd23f, 0xffffff, 0xb7a4ff, 0x8ff0ff] });
      if (!this.toldPlanet) { this.toldPlanet = true; this.host.game.ui.toast(t('st.t.planet'), 2400); }
    }
    if (P && !P.air && !P.on?.planet) this.up = false;
  }

  starlite(s, dt) {
    const m = s.m, push = Math.sin(this.t * 0.7) * 0.07 * (0.3 + 0.7 * s.k);
    m.pud[0].scale.set(1 + push, 1, 1 + push * 0.6); m.pud[1].scale.set(1 - push, 1, 1 - push * 0.6); m.pud[2].scale.setScalar(1 + Math.sin(this.t * 1.3) * 0.05);
    m.crystal.rotation.y += dt * (0.5 + s.k * 1.6); m.crystal.position.y = 1.55 + Math.sin(this.t * 1.5) * 0.1;
    for (const b of m.bots) { const { side, k } = b.userData, go = (Math.sin(this.t * (0.9 + k * 0.25) + k * 2.4 + (side > 0 ? 1.1 : 0)) + 1) / 2; b.position.set(side * (1.75 - go * 1.15 * (0.4 + 0.6 * s.k)), 0.05 + Math.abs(Math.sin(this.t * 7 + k)) * 0.03, 0.3 + k * 0.85 - (side > 0 ? 0.25 : 0)); b.rotation.y = -side * 1.2; }
  }

  beanopocene(s, dt, P) {
    const m = s.m; m.mill.rotation.z += dt * 1.1;
    for (const [i, b] of m.folk.entries()) {
      const u = b.userData, look = s.near && P && s.d < 5.2;
      if (!look) u.a += u.v * dt;
      b.position.set(u.cx + Math.cos(u.a) * u.r, u.y + (look ? Math.abs(Math.sin(this.t * 6 + i)) * 0.13 : Math.abs(Math.sin(this.t * 8 + i)) * 0.02), u.cz + Math.sin(u.a) * u.r);
      const want = look ? Math.atan2(P.x - s.x - b.position.x, P.z - s.z - b.position.z) : Math.atan2(-Math.sin(u.a) * u.v, Math.cos(u.a) * u.v);
      b.rotation.y += Math.atan2(Math.sin(want - b.rotation.y), Math.cos(want - b.rotation.y)) * Math.min(1, dt * 8);
    }
    m.lights.color.setHex(0x6a5a48).lerp(WARM, this.host.night || 0);
    m.glass.rotation.y = Math.sin(this.t * 0.8) * 0.18;
  }

  tenning(s) {
    const m = s.m, run = s.k > 0.35;
    m.body.position.y = run ? Math.sin(this.t * 34) * 0.012 : 0; m.body.rotation.z = run ? Math.sin(this.t * 17) * 0.007 : 0;
    for (const e of m.eyes) e.color.setHex(run ? 0xfff6c8 : 0xb8b09a);
    if (run && (this.smoke = (this.smoke || 0) + 1) % 22 === 0 && s.d < 20) this.host.puffs.burst(new THREE.Vector3(s.x - 0.75, s.y + 0.35, s.z + 0.66), 0xe8e4ee, { count: 1, speed: 0.5, up: 0.7, size: 0.2, life: 0.9 });
  }

  // ---------- paint on your feet ----------

  walkPaint(P, away) {
    const S = this.step, s = this.by.starlite;
    if (away || P.air || this.host.mode !== 'walk') return;
    if (s.d < 6) for (const p of PUDDLES) if (Math.hypot(P.x - s.x - p.x, P.z - s.z - p.z) < p.r * 0.85) { S.left = 14; S.c.setHex(p.c); }
    if (!S.left || Math.hypot(P.x - S.x, P.z - S.z) < 0.55) return;
    const a = Math.atan2(P.x - S.x, P.z - S.z), first = Math.hypot(P.x - S.x, P.z - S.z) > 3; S.x = P.x; S.z = P.z; if (first) return;
    S.side *= -1; S.left--;
    const x = P.x + Math.cos(a) * 0.17 * S.side, z = P.z - Math.sin(a) * 0.17 * S.side, k = 0.55 + 0.45 * (S.left / 14), i = S.n++ % PRINTS;
    this.prints.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, P.y + 0.085, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a), new THREE.Vector3(k, 1, k)));
    this.prints.setColorAt(i, S.c); this.prints.instanceMatrix.needsUpdate = true; this.prints.instanceColor.needsUpdate = true; this.prints.visible = true;
  }

  dispose() { this.prints.geometry.dispose(); this.prints.material.dispose(); }
}
