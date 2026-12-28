import * as THREE from 'three';
import { t, addStrings } from '../../core/i18n.js';
import { guestGot, GUEST_WON } from '../../core/guestlink.js';
import { FAIR, heightAt } from './map.js';
import { MOON, TRACK } from './fairmodels.js';

// The fairground (map.js FAIR, models in fairmodels.js): the only place where the guest games start, an attraction for
// each, in one row along the road to the Laser Ducks tent. An attraction rests until you come near, then does what it
// does: the tower lights its windows one by one, the little ships lift and fly round, the cars drive, paint flies at
// the wall, the tin bugs go under, the tiny people stop and wave, and on the moon bounce you weigh next to nothing.
// Nothing here is a prize or saved; the one thing that shows a win is the tower's lamp (Soulspire's last fight).

addStrings({
  en: {
    'isl.fair': 'The Fairground', 'st.t.moon': 'The moon bounce! You weigh almost nothing here.',
    'isl.mail.fair': 'Hi {name}! There is a fairground on the island now, by the road to the Laser Ducks tent. All our guest games have moved in there: a haunted tower, a moon bounce, small cars, and more. The rest of the island is its quiet old self again. Coach Bo',
  },
  no: {
    'isl.fair': 'Tivoliet', 'st.t.moon': 'Månehoppet! Her veier du nesten ingenting.',
    'isl.mail.fair': 'Hei {name}! Nå er det tivoli på øya, ved veien til Laserender-teltet. Alle gjestespillene har flyttet inn der: et spøkelsestårn, et månehopp, småbiler og mer. Resten av øya er sitt rolige, gamle jeg igjen. Trener Bo',
  },
});

const WAKE = 5.2, SLEEP = 6.8; // (m) it wakes when you are this near, and rests when you are this far off
const FLOAT = 0.34; // on the moon bounce: how much of your weight is left
const HELLO = 40; // (s) at least, between two greetings of the same attraction
const ease = (v, to, dt, k = 3) => v + (to - v) * Math.min(1, dt * k);
const DARK = new THREE.Color(0x1d1830), WARM = new THREE.Color(0xffc060);

export class Fair {
  constructor(host) {
    this.host = host; this.t = 0; this.signT = 0;
    this.list = FAIR.map((s) => ({ ...s, y: heightAt(s.x, s.z), m: host.map.fair[s.key], k: 0, near: false, said: -99, d: 99 }));
    this.by = Object.fromEntries(this.list.map((s) => [s.key, s]));
    this.tuneSpire(true);
  }

  /** How much of your weight is left where you are (island.js updateVertical). */
  gravity(P) { const s = this.by.starhop; return Math.hypot(P.x - s.x, P.z - s.z) < MOON.r + 0.2 ? FLOAT : 1; }

  /** The lamp at the top of the tower burns, and its light goes round, once the game's last fight is won. */
  tuneSpire(first = false) {
    const m = this.by.soulspire.m, won = GUEST_WON.soulspire.every((e) => guestGot(this.host.save, 'soulspire', e));
    if (!first && won === this.won) return;
    this.won = won; m.lamp.material.color.set(won ? 0xfff0b8 : 0x4a4a66); m.rays.visible = won;
  }

  update(dt) {
    const P = this.host.player, H = this.host, away = !P || H.indoors || H.isle2?.here();
    this.t += dt;
    if ((this.signT -= dt) <= 0) { this.signT = 1; for (const s of this.list) s.m.sign(); H.map.fairSign.sign(); } // (the language, and the font once it is here)
    let nearest = null;
    for (const s of this.list) { s.d = away ? 99 : Math.hypot(P.x - s.x, P.z - s.z); if (!nearest || s.d < nearest.d) nearest = s; }
    for (const s of this.list) {
      const was = s.near;
      s.near = s.d < (was ? SLEEP : WAKE);
      s.k = ease(s.k, s.near ? 1 : 0, dt, s.near ? (s.key === 'soulspire' ? 0.6 : 1.6) : 1.1);
      if (s === nearest && s.d < 3.4 && this.t - s.said > HELLO) { s.said = this.t; if (H.mode === 'walk' && this.t > 1.5) this.hello(s.key); } // (one voice at a time: they stand side by side)
      if (s.d < 45 || s.k > 0.01) this[s.key](s, dt, P);
    }
  }

  /** The sound an attraction greets you with. */
  hello(key) {
    const A = this.host.game.audio, tone = (f, d, o) => A.tone(f, d, o);
    if (key === 'soulspire') for (const [f, dl] of [[131, 0], [196, 0.05], [311, 0.1], [131, 1.5], [196, 1.55]]) tone(f, 2.2, { type: 'sine', vol: 0.05, delay: dl, attack: 0.01 });
    if (key === 'foothold') [660, 520, 780].forEach((f, i) => tone(f, 0.08, { type: 'square', vol: 0.03, delay: i * 0.12 }));
    if (key === 'tachyon') tone(300, 1.4, { type: 'sine', vol: 0.04, slide: 2, attack: 0.3 });
    if (key === 'starhop') [72, 79, 84, 91].forEach((n, i) => tone(440 * 2 ** ((n - 69) / 12), 0.5, { type: 'sine', vol: 0.045, delay: i * 0.13 }));
    if (key === 'starlite') A.play('splat');
    if (key === 'beanopocene') [0, 1, 2, 3, 4].forEach((i) => tone(1300 + ((i * 370) % 700), 0.07, { type: 'triangle', vol: 0.03, slide: 1.3, delay: i * 0.09 }));
    if (key === 'tenning') for (const dl of [0, 0.2]) { tone(392, 0.13, { type: 'square', vol: 0.035, delay: dl }); tone(494, 0.13, { type: 'square', vol: 0.03, delay: dl }); }
  }

  // ---------- each one, every frame: s.k goes from 0 (at rest) to 1 (going) ----------

  soulspire(s) {
    const m = s.m, night = this.host.night || 0;
    m.lit.forEach((q, i) => { const on = THREE.MathUtils.clamp(s.k * 7.5 - i, 0, 1), base = this.won ? 0.6 : 0.4 * night; q.color.lerpColors(DARK, WARM, Math.max(on, base) * (0.88 + 0.12 * Math.sin(this.t * (5 + i) + i * 2))); });
    for (const [i, g] of m.ghosts.entries()) { const out = THREE.MathUtils.smoothstep(s.k, 0.5, 1), a = Math.PI + g.userData.s * out * (1.55 + 0.35 * Math.sin(this.t * 0.8 + i * 2)); g.position.set(Math.sin(a) * 1.62, 2.75 + Math.sin(this.t * 1.7 + i * 2) * 0.16, Math.cos(a) * 1.62); g.visible = out > 0.02; }
    if (this.won) { m.rays.rotation.y = this.t * 0.5; m.lamp.scale.setScalar(1 + Math.sin(this.t * 2) * 0.06); }
    this.tuneSpire();
  }

  foothold(s, dt) {
    const m = s.m, S = m.shot;
    for (const b of m.bugs) {
      const u = b.userData, span = m.w - 0.7, k = ((this.t * 0.16 * (0.25 + 0.75 * s.k) + u.i / 4 + u.row * 0.12) % 1), x = (u.row ? 1 - k : k) * span - span / 2;
      u.down = Math.max(0, u.down - dt); b.position.x = x; b.position.y = u.y - 0.05 + Math.abs(Math.sin(this.t * 6 + u.i)) * 0.03 - (u.down > 0 ? Math.min(1, u.down * 4) * 0.4 : 0);
      b.scale.setScalar(Math.min(1, (span / 2 - Math.abs(x)) * 8 + 0.05)); // (they come out of one side and go in at the other)
    }
    if (!S.visible && s.k > 0.7 && (this.aim = (this.aim ?? 1) - dt) <= 0) { const up = m.bugs.filter((b) => !(b.userData.down > 0) && Math.abs(b.position.x) < 0.8); this.goal = up[Math.floor(Math.random() * up.length)]; if (this.goal) { S.visible = true; S.userData.k = 0; } }
    if (S.visible) {
      const G = this.goal, k = (S.userData.k += dt * 3.4); m.gun.rotation.y = Math.atan2(m.gun.position.x - G.position.x, m.gun.position.z - G.position.z);
      S.position.lerpVectors(m.gun.position, G.position, Math.min(1, k)).add(new THREE.Vector3(0, 0.15 + Math.sin(Math.min(1, k) * Math.PI) * 0.15, 0));
      if (k >= 1) { S.visible = false; G.userData.down = 1.6; this.aim = 0.9; }
    }
  }

  tachyon(s, dt) {
    const m = s.m, up = THREE.MathUtils.smoothstep(s.k, 0.1, 0.95);
    m.spin.rotation.y += dt * 1.7 * up;
    m.arms.forEach((a, i) => { a.rotation.z = -0.62 + up * (0.9 + Math.sin(this.t * 1.3 + i * 2) * 0.14); });
    m.ships.forEach((q, i) => { q.rotation.z = -m.arms[i].rotation.z; q.rotation.y = Math.PI; }); // (level, nose the way it flies)
    for (const f of m.fire) { f.visible = up > 0.05; f.scale.z = up * (0.8 + Math.sin(this.t * 31) * 0.15); }
  }

  starhop(s, dt, P) {
    const m = s.m, on = !!P && !!P.on?.moon && !P.air;
    m.body.rotation.y += dt * 0.3; m.orbit.rotation.y += dt * 0.9; m.P.position.y = 3.1 + Math.sin(this.t * 0.9) * 0.08;
    if (on && !this.on) { this.dip = 1; if (!this.told) { this.told = true; this.host.game.ui.toast(t('st.t.moon'), 2400); } }
    this.on = on; this.dip = Math.max(0, (this.dip || 0) - dt * 1.4); m.mat.scale.y = 1 - Math.sin(this.dip * 14) * this.dip * 0.22; // (the cushion gives, and settles)
  }

  starlite(s, dt) {
    const m = s.m;
    for (const q of m.spots) { const u = q.userData; u.k = Math.min(1, u.k + dt * 7); q.visible = u.k > 0; q.scale.setScalar(Math.max(0.01, u.size * u.k)); if (u.wait) { u.k = 0; } }
    for (const b of m.balls) {
      const u = b.userData;
      if (u.t < 0) { u.t += dt; if (u.t >= 0) { if (s.k < 0.6) u.t = -0.3; else { this.nth = ((this.nth || 0) + 1) % 4; u.spot = m.spots[u.i + this.nth * 3]; u.spot.userData.wait = true; b.visible = true; } } continue; }
      const k = Math.min(1, (u.t += dt * 1.9)), T = u.spot.position; b.position.set((u.i - 1) * 0.72 * (1 - k) + T.x * k, 1.25 + (T.y - 1.25) * k + Math.sin(k * Math.PI) * 0.5, m.F - 0.1 + (T.z - m.F + 0.1) * k);
      if (k >= 1) { b.visible = false; u.spot.userData.wait = false; u.spot.userData.k = 0.01; u.t = -0.7 - u.i * 0.35; }
    }
  }

  beanopocene(s, dt, P) {
    const m = s.m; m.mill.rotation.z += dt * 1.1;
    for (const [i, b] of m.folk.entries()) {
      const u = b.userData, look = s.near && P && s.d < 3.6;
      if (!look) u.a += u.v * dt;
      b.position.set(u.cx + Math.cos(u.a) * u.r, u.y + (look ? Math.abs(Math.sin(this.t * 6 + i)) * 0.16 : Math.abs(Math.sin(this.t * 8 + i)) * 0.02), u.cz + Math.sin(u.a) * u.r);
      const want = look ? Math.atan2(P.x - s.x - b.position.x, P.z - s.z - b.position.z) : Math.atan2(-Math.sin(u.a) * u.v, Math.cos(u.a) * u.v);
      b.rotation.y += Math.atan2(Math.sin(want - b.rotation.y), Math.cos(want - b.rotation.y)) * Math.min(1, dt * 8);
    }
    m.lights.color.setHex(0x6a5a48).lerp(WARM, this.host.night || 0);
    m.glass.rotation.y = Math.sin(this.t * 0.8) * 0.18; m.glass.rotation.x = -0.5;
  }

  tenning(s, dt) {
    for (const [i, c] of s.m.cars.entries()) {
      const u = c.userData; u.v = ease(u.v, s.near ? 1.5 + i * 0.12 : 0, dt, 1.4); u.a += u.v * dt;
      c.position.set(Math.sin(u.a) * TRACK.a, 0.23, Math.cos(u.a) * TRACK.b); c.rotation.y = Math.atan2(Math.cos(u.a) * TRACK.a, -Math.sin(u.a) * TRACK.b);
      u.eyes.color.setHex(u.v > 0.2 ? 0xfff6c8 : 0xb8b09a);
    }
    if (s.near && this.host.mode === 'walk') { // (they keep apart: the one behind waits if it comes too close)
      const [a, b] = s.m.cars.map((c) => c.userData), gap = ((b.a - a.a) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2); if (gap > Math.PI * 1.6) b.v = Math.min(b.v, a.v * 0.8);
    }
  }
}
