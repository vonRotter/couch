import * as THREE from 'three';
import { t } from '../../../core/i18n.js';
import { M, SPH, CYL, CONE, BOX, toon, basic, eyes } from './util.js';

// Echo Bells' place and its last act (mixed into SimonGame, simon.js). A stone mountain sleeps between the bells and a
// little village round them: every note the tune grows lights a house. When they are all lit the mountain wakes, and the
// two of you change places: now YOU make the tune, and he rings it back. He gets a note wrong. Strike the bell that should
// have rung before he is two notes further. Three rounds: as you made it; from its end; and with two mistakes. So a tune
// is worth thinking about: one you can still follow backwards is a better one than one that is only hard.
// While you make it, a dark bell sleeps: never the same bell twice in a row, and all four must be in it.
// A wrong bell, a bell struck when he was right, or a mistake that slips by costs a heart. After a won game the next
// one goes on to twelve notes, and he starts from the end.

export const NOTES_TO_WAKE = [8, 12];
const ROUNDS = [
  [{ len: 5 }, { len: 6, back: true }, { len: 7, slips: 2 }],
  [{ len: 6, back: true }, { len: 7, slips: 2 }, { len: 8, back: true, slips: 2 }],
];
// where the houses stand: one in every corner, then beside them
const LOTS = [[-3.1, -3.1], [3.1, -3.1], [3.1, 3.1], [-3.1, 3.1], [-3.2, -2.05], [3.2, -2.05], [3.2, 2.05], [-3.2, 2.05], [-2.05, -3.2], [2.05, -3.2], [2.05, 3.2], [-2.05, 3.2]];
const ROOFS = [0xff5d73, 0xffc93c, 0x4cc9f0, 0x3ddc97, 0xff9f1c];
const STONE = 0x9a94b2, STONE_DARK = 0x6f688c, MOSS = 0x5fae6a;

export const SimonFinale = {
  // ---------- the place ----------

  buildPlace(root) {
    this.finAt = NOTES_TO_WAKE[Math.min(1, this.tour)];
    root.add(M(BOX(7.4, 0.2, 7.4), 0x3f7f5c, 0, -0.22, 0), M(CYL(3.45, 3.5, 0.12, 44), 0x4f9468, 0, -0.1, 0), M(CYL(1.5, 1.6, 0.14, 28), STONE_DARK, 0, -0.04, 0));
    // paths of flat stones from the mountain to the bells, and tufts with flowers between them
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; for (let k = 0; k < 3; k++) { const r = 1.95 + k * 0.62; root.add(M(CYL(0.17, 0.19, 0.06, 9), 0xd8d0e8, Math.cos(a) * r + (k % 2 ? 0.1 : -0.08), -0.01, Math.sin(a) * r)); } }
    this.houses = [];
    const n = Math.min(LOTS.length, this.goal || this.finAt);
    for (let i = 0; i < n; i++) {
      const [x, z] = LOTS[i], g = new THREE.Group(), win = toon(0x3a3358, { emissive: 0x000000 }).clone();
      g.add(M(BOX(0.52, 0.42, 0.46), 0xfff3dc, 0, 0.2, 0));
      const roof = M(CONE(0.48, 0.38, 4), ROOFS[i % ROOFS.length], 0, 0.6, -0.06); roof.rotation.y = Math.PI / 4; g.add(roof);
      // the windows are on the front, tipped up a little, so they are seen from above
      for (const s of [-1, 1]) { const w = M(BOX(0.16, 0.2, 0.06), win, s * 0.13, 0.22, 0.27); w.rotation.x = -0.5; g.add(w); }
      const glow = M(CYL(0.42, 0.5, 0.02, 20), new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0, depthWrite: false }), 0, -0.02, 0.32);
      g.add(glow);
      g.position.set(x, -0.1, z);
      root.add(g);
      this.houses.push({ g, win, glow, on: 0 });
    }
    // the mountain: a stone face that looks up at you
    const F = this.face = new THREE.Group(), head = new THREE.Group();
    F.add(head);
    const rock = M(SPH(1.18, 20, 14), STONE); rock.scale.set(1, 0.95, 0.5); head.add(rock);
    for (const [x, y, r] of [[-0.8, 0.62, 0.34], [0.82, 0.55, 0.38], [0, 1.0, 0.4], [-0.42, 0.95, 0.28], [0.45, 0.93, 0.3]]) { const m = M(SPH(r, 12, 9), MOSS, x, y, 0.12); m.scale.z = 0.6; head.add(m); }
    for (const [x, y] of [[-0.62, 1.02], [0.7, 0.98]]) head.add(M(CONE(0.16, 0.36, 7), 0x2f7d4a, x, y, 0.42).rotateX(Math.PI / 2));
    this.eyesG = eyes(2.5, 0.15); this.eyesG.position.set(0, 0.16, 0.5); head.add(this.eyesG);
    this.lids = [-1, 1].map((s) => { const l = M(SPH(0.33, 14, 10), STONE_DARK, s * 0.38, 0.16, 0.55); head.add(l); return l; });
    // (shut eyes: a soft line under each lid)
    this.lashes = [-1, 1].map((s) => { const l = M(BOX(0.42, 0.05, 0.05), 0x3a3358, s * 0.38, 0.0, 0.84); l.rotation.z = s * 0.14; head.add(l); return l; });
    this.brows = [-1, 1].map((s) => { const b = M(BOX(0.5, 0.13, 0.16), STONE_DARK, s * 0.4, 0.54, 0.6); b.rotation.z = -s * 0.12; head.add(b); return b; });
    const nose = M(SPH(0.2, 12, 9), 0xb3aecb, 0, -0.12, 0.66); nose.scale.set(1, 0.85, 0.9); head.add(nose);
    this.mouth = M(SPH(0.24, 14, 10), basic(0x2b2340), 0, -0.52, 0.52); head.add(this.mouth);
    F.rotation.x = -Math.PI / 2 + 0.42; // (the camera's own tilt: he looks straight at you)
    F.position.set(0, 0.2, 0.16);
    this.faceS = 0.88;
    root.add(F);
    this.fists = [-1, 1].map((s) => { const f = new THREE.Group(); f.add(M(SPH(0.32, 12, 9), STONE)); for (let i = 0; i < 3; i++) f.add(M(SPH(0.12, 8, 6), STONE_DARK, -0.18 + i * 0.18, 0.06, 0.26)); f.position.set(s * 1.22, 0.1, 1.22); f.userData = { x: s * 1.22, z: 1.22, t: 0 }; root.add(f); return f; });
    // rings that spread from a bell when it rings
    this.waves = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(this.waveGeo ||= new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; root.add(m); return { m, t: 1 }; });
    this.awake = 0; // 0 asleep, 1 wide awake
    this.say = 0;
  },

  wave(b) {
    const w = this.waves.reduce((a, q) => (q.t > a.t ? q : a));
    w.t = 0;
    w.m.position.set(b.g.position.x, 0.12, b.g.position.z);
    w.m.material.color.setHex(b.color);
  },

  drawPlace(dt) {
    const calm = this.kit.calm(), F = this.fin, k = 1 - Math.exp(-6 * dt);
    this.pT = (this.pT || 0) + dt;
    this.houses.forEach((h, i) => {
      const on = i < this.score || this.won ? 1 : 0;
      if (on && h.on < 0.02) h.pop = 1;
      h.on += (on - h.on) * k;
      h.pop = Math.max(0, (h.pop || 0) - dt * 2.2);
      h.win.emissive.setHex(0xffb640).multiplyScalar(h.on);
      h.win.color.setHex(0x3a3358).lerp(_c.setHex(0xffe9a8), h.on);
      h.glow.material.opacity = h.on * 0.55;
      h.g.scale.setScalar(1 + Math.sin(h.pop * Math.PI) * 0.22);
    });
    for (const w of this.waves) {
      w.t += dt * 1.7;
      w.m.visible = w.t < 1;
      if (w.m.visible) { w.m.scale.setScalar(1.05 + w.t * 0.75); w.m.material.opacity = (1 - w.t) * (calm ? 0.35 : 0.75); }
    }
    // asleep he breathes; the closer the village is to being lit, the more he stirs; awake he looks at the bell that rings
    const stir = F ? 1 : Math.min(0.33, (this.score / this.finAt) * 0.4);
    this.awake += ((this.over ? 0 : stir) - this.awake) * (1 - Math.exp(-3 * dt));
    this.lids.forEach((l, i) => { const s = i ? 1 : -1; l.position.set(s * 0.38, 0.16 + this.awake * 0.33, 0.55 - this.awake * 0.06); l.scale.set(1, 1.05 - this.awake * 0.6, 1); });
    for (const l of this.lashes) l.visible = this.awake < 0.34;
    this.eyesG.visible = this.awake > 0.2;
    this.brows.forEach((b, i) => { b.position.y = 0.54 + this.awake * 0.12 + (this.won ? 0.06 : 0); });
    const breath = Math.sin(this.pT * (F ? 3 : 1.4)) * 0.02;
    this.face.scale.setScalar(this.faceS + breath + (this.won ? Math.abs(Math.sin(this.pT * 6)) * 0.05 : 0));
    this.say = Math.max(0, this.say - dt * 3);
    const open = this.won ? 0.6 + Math.abs(Math.sin(this.pT * 6)) * 0.4 : Math.max(this.say, F ? 0.12 : 0.2 + breath * 4);
    this.mouth.scale.set(1.25 - open * 0.3, 0.25 + open * 0.85, 0.4);
    const L = this.look || { x: 0, z: 0 };
    this.eyesG.position.x += ((F ? L.x * 0.03 : 0) - this.eyesG.position.x) * k;
    this.eyesG.position.y += (0.16 - (F ? L.z * 0.03 : 0) - this.eyesG.position.y) * k;
    for (const f of this.fists) {
      const u = f.userData, b = u.to;
      u.t = Math.max(0, u.t - dt);
      const tx = b ? b.g.position.x : u.x, tz = b ? b.g.position.z : u.z, q = 1 - Math.exp(-(b ? 16 : 7) * dt);
      f.position.x += (tx - f.position.x) * q; f.position.z += (tz - f.position.z) * q;
      f.position.y += ((b ? 1.15 : F ? 0.2 : 0.08) - f.position.y) * q;
      if (b && u.t <= 0) u.to = null;
    }
  },

  // ---------- the last act ----------

  wake() {
    this.fin = { round: 0, own: [], t: 0, idx: 0, slips: [], open: null, found: 0, rounds: ROUNDS[Math.min(1, this.tour)] };
    this.hearts = 3;
    this.phase = 'wake';
    this.pt = 0;
    this.kit.sfx('join');
    this.kit.shake(0.8);
    this.kit.confetti(0, 0);
    this.kit.toast(t('arc.simon.fin.wake'));
  },

  get rule() { return this.fin.rounds[this.fin.round]; },
  /** May this bell be the next note of your own tune? */
  mayRing(i) {
    const o = this.fin.own;
    if (o[o.length - 1] === i) return false;
    const missing = [0, 1, 2, 3].filter((b) => b !== i && !o.includes(b)).length;
    return this.rule.len - o.length - 1 >= missing;
  },
  /** What he should ring as note k. */
  should(k) { const o = this.fin.own; return this.rule.back ? o[o.length - 1 - k] : o[k]; },
  get echoBeat() { return (0.86 - this.fin.round * 0.05 - Math.min(1, this.tour) * 0.06) * this.slow; },

  make() {
    const F = this.fin;
    F.own = [];
    this.phase = 'make';
    this.look = null;
    if (F.round || this.tour) this.kit.toast(t(this.rule.back ? (this.rule.slips ? 'arc.simon.fin.both' : 'arc.simon.fin.back') : 'arc.simon.fin.two'));
  },

  /** He rings it back: where he goes wrong, and which bell he strikes instead. */
  echo(delay) {
    const F = this.fin, n = this.rule.len, r = this.kit.rng;
    F.slips = [];
    F.found = 0;
    F.grace = 0;
    F.open = null;
    const at = [1 + Math.floor(r() * (this.rule.slips ? Math.floor(n / 2) - 1 : n - 1))];
    if (this.rule.slips) at.push(Math.min(n - 1, at[0] + 3 + Math.floor(r() * Math.max(1, n - at[0] - 3)))); // (far enough apart to be two)
    for (const k of at) {
      const no = [this.should(k), this.should(k - 1)], can = [0, 1, 2, 3].filter((b) => !no.includes(b));
      F.slips.push({ k, bell: can[Math.floor(r() * can.length)], done: false });
    }
    F.idx = 0;
    this.phase = 'echo';
    this.pt = -delay;
  },

  finHurt(key) {
    this.hearts--;
    this.fin.open = null;
    this.kit.sfx('bump');
    this.kit.shake(0.3);
    this.kit.fail('timing');
    this.kit.toast(t(key));
    if (this.hearts <= 0) { this.over = true; this.phase = 'sleep'; this.pt = 0; return; }
    this.phase = 'again';
    this.pt = 0;
  },

  /** A bell you strike in the last act. */
  finStrike(i) {
    const F = this.fin;
    if (this.phase === 'make') {
      if (!this.mayRing(i)) { this.kit.sfx('select'); this.bells[i].g.position.y = -0.05; return; }
      this.ring(i, { mine: true });
      F.own.push(i);
      if (F.own.length >= this.rule.len) this.echo(1.3);
      return;
    }
    if (this.phase !== 'echo' || !F.idx) return;
    const slip = F.open;
    if (!slip && this.pt < (F.grace || 0)) return; // (a double tap on the bell that caught him is not a new guess)
    if (!slip) { this.finHurt('arc.simon.fin.right'); return; }
    if (i !== this.should(slip.k)) { this.finHurt('arc.simon.fin.other'); return; }
    this.ring(i, { mine: true });
    slip.done = true;
    F.open = null;
    F.grace = this.pt + 0.4;
    F.found++;
    this.kit.sfx('star');
    this.kit.puff(this.bells[i].g.position.x, this.bells[i].g.position.z, 0xffd23f);
    this.say = 1;
    if (F.found < F.slips.length) return;
    this.phase = 'caught';
    this.pt = 0;
    this.kit.toast(t('arc.simon.fin.caught'));
  },

  updateFinale(dt, pick) {
    const F = this.fin;
    this.pt += dt;
    if (pick >= 0) this.finStrike(pick);
    if (this.phase === 'wake') { if (this.pt > 2.6) this.make(); } else if (this.phase === 'echo') {
      const beat = this.echoBeat, n = this.rule.len;
      // two notes further and nobody said anything: it slipped by
      if (F.open && this.pt > (F.open.k + 1.95) * beat) { this.finHurt('arc.simon.fin.missed'); return; }
      if (F.idx < n && this.pt >= F.idx * beat) {
        const slip = F.slips.find((s) => s.k === F.idx), b = slip ? slip.bell : this.should(F.idx);
        this.ring(b);
        this.say = 1;
        this.look = this.bells[b].g.position;
        const f = this.fists[this.look.x > 0.1 || (this.look.x > -0.1 && F.idx % 2) ? 1 : 0].userData;
        f.to = this.bells[b]; f.t = beat * 0.45;
        if (slip) F.open = slip;
        F.idx++;
      }
    } else if (this.phase === 'again') { if (this.pt > 1.9) this.echo(0.5); } else if (this.phase === 'caught') {
      if (this.pt < 1.9) return;
      if (++F.round < F.rounds.length) { this.make(); return; }
      this.won = true;
      this.phase = 'song';
      this.pt = 0;
      F.idx = 0;
      F.round--; // (the song is your last tune)
      this.kit.sfx('fanfare');
      this.kit.confetti(0, 0);
    } else if (this.phase === 'song') {
      // he sings your tune with you, right this time
      if (F.idx < F.own.length && this.pt > 0.5 + F.idx * 0.32) { const b = this.bells[F.own[F.idx]]; this.ring(F.own[F.idx]); this.kit.confetti(b.g.position.x, b.g.position.z, { count: 14 }); F.idx++; }
      if (this.pt > 1.6 + F.own.length * 0.32) this.state = 'over';
    } else if (this.phase === 'sleep' && this.pt > 1.8) this.state = 'over';
  },

  finHud() {
    const F = this.fin, n = Math.min(F.round + 1, F.rounds.length);
    const line = { wake: 'arc.simon.fin.hudWake', make: 'arc.simon.fin.hudMake', echo: 'arc.simon.fin.hudEcho', song: 'arc.simon.fin.hudSong' }[this.phase];
    const out = [[t('arc.simon.fin.round'), `${n}/${F.rounds.length}`], ['❤', Math.max(0, this.hearts)]];
    if (line) out.push([t(line), this.phase === 'make' ? `${F.own.length}/${this.rule.len}` : '']);
    return out;
  },

  disposePlace() {
    this.waveGeo?.dispose();
    for (const w of this.waves) w.m.material.dispose();
    for (const h of this.houses) { h.win.dispose(); h.glow.material.dispose(); }
  },
};
const _c = new THREE.Color();
