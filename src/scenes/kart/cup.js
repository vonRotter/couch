import * as THREE from 'three';
import { COLORS, PLAYER_COLORS, toon, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { makeGrumble } from '../../core/critters.js';
import { VotePicker } from '../../core/vote.js';
import { N, HW, TRACKS } from './tracks.js';

// Kart Party's cup: a vote (three tracks, or one of them), grumbles in the empty places on the grid who drive by the
// same rules as the players, the map, and the points: 10, 7, 5, 3, 2, 1.

addStrings({
  en: {
    'kc.what': 'What do you race?', 'kc.cup': 'The whole cup', 'kc.track.0': 'Party Park', 'kc.track.1': 'Red Canyon', 'kc.track.2': 'Starlight Road',
    'kc.race': 'Race {n}/3', 'kc.after': 'After {n} of 3', 'kc.win': '{name} wins the Kart Cup!', 'kc.sub': 'Points: 10, 7, 5, 3, 2, and 1', 'kc.pts': '{n} points', 'kc.places': 'Places: {a}',
    'kc.start': 'Zoom start!', 'kc.trick': 'Trick!', 'kc.fell': 'Oops! Back on the road', 'kc.blocked': 'Blocked!',
    'kart.item.shield': 'Shield', 'kart.item.horn': 'Honk',
    'kc.r0': 'Rusty', 'kc.r1': 'Pip', 'kc.r2': 'Mog', 'kc.r3': 'Dot', 'kc.r4': 'Biscuit',
  },
  no: {
    'kc.what': 'Hva skal dere kjøre?', 'kc.cup': 'Hele cupen', 'kc.track.0': 'Festparken', 'kc.track.1': 'Røde kløft', 'kc.track.2': 'Stjerneveien',
    'kc.race': 'Løp {n}/3', 'kc.after': 'Etter {n} av 3', 'kc.win': '{name} vinner gokartcupen!', 'kc.sub': 'Poeng: 10, 7, 5, 3, 2 og 1', 'kc.pts': '{n} poeng', 'kc.places': 'Plasser: {a}',
    'kc.start': 'Turbostart!', 'kc.trick': 'Triks!', 'kc.fell': 'Oi! Tilbake på veien', 'kc.blocked': 'Blokkert!',
    'kart.item.shield': 'Skjold', 'kart.item.horn': 'Tut',
    'kc.r0': 'Rusten', 'kc.r1': 'Pip', 'kc.r2': 'Mons', 'kc.r3': 'Prikk', 'kc.r4': 'Kjeks',
  },
});

const POINTS = [10, 7, 5, 3, 2, 1];
const SKILL = [0.92, 0.7, 0.5, 0.3, 0.12];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const KartCup = {
  voteTrack(go) {
    this.state = 'vote';
    this.picker = new VotePicker(this, {
      title: () => t('game.kart'),
      vote: { question: () => t('kc.what'), def: 'cup', options: [{ value: 'cup', label: () => t('kc.cup') }, ...TRACKS.map((_, i) => ({ value: i, label: () => t(`kc.track.${i}`) }))] },
      onDone: (v) => { this.picker = null; this.state = 'intro'; this.setCup(v); go(); },
    });
  },

  setCup(v) {
    this.choice = v;
    this.list = v === 'cup' ? [0, 1, 2] : [v];
    this.leg = 0;
    if (this.list[0] !== this.trackNo) { this.loadTrack(this.list[0]); this.lineUp(); }
  },

  /** The grid always has six karts, as long as there are fewer players than that. */
  addRivals() {
    const used = new Set(this.players.map((p) => PLAYER_COLORS.findIndex((c) => c.hex === p.color)));
    PLAYER_COLORS.map((c, i) => ({ ...c, i })).filter((c) => !used.has(c.i)).slice(0, Math.max(0, 6 - this.players.length)).forEach((c, n) => {
      const g = makeGrumble(c.hex), cap = new THREE.Mesh(sharedGeo('kHelmet', () => new THREE.SphereGeometry(0.5, 18, 10, 0, 6.29, 0, 1.45)), toon(COLORS.white)), stripe = new THREE.Mesh(sharedGeo('kHelStripe', () => new THREE.BoxGeometry(0.16, 0.1, 1.02)), toon(c.hex));
      cap.position.y = 0.62; stripe.position.y = 1.08;
      g.add(cap, stripe);
      const k = this.makeKart({ bot: true, color: c.hex, css: c.css, colorIndex: c.i, name: t(`kc.r${n}`) }, this.karts.length, { group: g, update() {} });
      k.skill = SKILL[n];
      this.karts.push(k);
    });
  },

  /** Everybody on the grid: whoever has most points starts at the back. */
  lineUp() {
    const order = [...this.karts].sort((a, b) => a.points - b.points || (a.p.bot ? 1 : 0) - (b.p.bot ? 1 : 0));
    order.forEach((k, i) => {
      const row = Math.floor(i / 2), idx = (N - 8 - row * 7) % N, p = this.pts[idx].clone().addScaledVector(this.side[idx], (i % 2 ? 1 : -1) * 2.8), heading = Math.atan2(this.tan[idx].x, this.tan[idx].z);
      Object.assign(k, {
        x: p.x, z: p.z, abs: p.y, y: 0, vy: 0, heading, camH: heading, speed: 0, idx, safeIdx: idx, lap: 0, halfway: true, finished: false, finishTime: 0, place: i, item: null, rollT: 0, boostT: 0, spinT: 0,
        bubbleT: 0, immuneT: 0, shieldT: 0, fallT: 0, drift: 0, driftT: 0, steerVis: 0, onTrack: true, bumpCd: 0, grounded: true, trick: 0, trickOk: false, slope: 0, pitch: 0, lift: 0, padT: 0, zoomed: false, ai: null, hudCache: '',
      });
      k.group.visible = true;
      this.snapCamera(k);
    });
    for (const o of [...this.bananas, ...this.shots]) this.scene.remove(o.mesh);
    this.bananas = []; this.shots = []; this.finishOrder = [];
    this.finishTimer = null;
    this.raceTime = 0;
    this.drawMap();
  },

  /** Points after a race. True if the cup goes on to the next track. */
  raceOver(ranked) {
    ranked.forEach((k, i) => { k.points += POINTS[i] || 0; k.places.push(i + 1); });
    this.leg++;
    if (this.leg >= this.list.length) return false;
    this.state = 'between';
    const order = [...this.karts].sort((a, b) => b.points - a.points);
    this.game.ui.banner(t('kc.after', { n: this.leg }), order.map((k) => `${k.p.name} ${k.points}`).join(' · '), 2800);
    this.game.audio.play('fanfare');
    this.later(3.2, () => {
      if (this.state !== 'between') return;
      this.game.ui.wipe(() => {
        if (this.state !== 'between' || this.game.current !== this) return;
        this.loadTrack(this.list[this.leg]);
        this.lineUp();
        this.game.ui.banner(t('kc.race', { n: this.leg + 1 }), t(`kc.track.${this.trackNo}`), 1600);
        this.later(2, async () => { await this.game.ui.countdown(this.game.audio, 500); if (this.game.current === this && this.state === 'between') this.state = 'play'; });
      });
    });
    return true;
  },

  cupResult() {
    const ranked = [...this.karts].sort((a, b) => b.points - a.points || a.place - b.place), top = ranked[0], whole = this.list.length > 1;
    return {
      title: t(whole ? 'kc.win' : 'kart.winsRace', { name: top.p.name }),
      subtitle: whole ? t('kc.sub') : t(`kc.track.${this.trackNo}`),
      rows: ranked.map((k, i) => ({
        css: k.p.css, name: k.p.name, crown: i === 0, value: whole ? t('kc.pts', { n: k.points }) : t(`ord.${i}`),
        detail: whole ? t('kc.places', { a: k.places.join(', ') }) : k.finished ? `${k.finishTime.toFixed(1)} s` : t('kart.lapShort', { n: Math.max(1, Math.min(this.laps, k.lap)) }),
      })),
      stars: top.p.bot ? 2 : whole ? 5 : 3,
    };
  },

  // ---------- the map ----------

  drawMap() {
    this.map ??= this.game.ui.label('kart-map');
    const xs = this.pts.map((p) => p.x), zs = this.pts.map((p) => p.z), x0 = Math.min(...xs) - 12, z0 = Math.min(...zs) - 12, w = Math.max(...xs) + 12 - x0, h = Math.max(...zs) + 12 - z0;
    const d = this.pts.filter((_, i) => i % 9 === 0).map((p, i) => `${i ? 'L' : 'M'}${(p.x - x0).toFixed(0)} ${(p.z - z0).toFixed(0)}`).join('') + 'Z', a = this.pts[0], s = this.side[0];
    this.map.innerHTML = `<svg viewBox="0 0 ${w.toFixed(0)} ${h.toFixed(0)}"><path d="${d}" fill="none" stroke="#2b2640" stroke-width="13" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/><path d="M${a.x - x0 - s.x * 9} ${a.z - z0 - s.z * 9}L${a.x - x0 + s.x * 9} ${a.z - z0 + s.z * 9}" stroke="#ff5d73" stroke-width="5"/>${[...this.karts].reverse().map((k) => `<circle r="${k.p.bot ? 6.5 : 9}" fill="${k.p.css}" stroke="#2b2640" stroke-width="2.5"/>`).join('')}</svg>`;
    this.mapDots = [...this.map.querySelectorAll('circle')].reverse();
    this.mapAt = { x0, z0 };
  },

  updateMap() {
    const n = this.players.length, H = window.innerHeight, size = Math.min(H * 0.24, 230);
    this.karts.forEach((k, i) => this.mapDots[i]?.setAttribute('transform', `translate(${(k.x - this.mapAt.x0).toFixed(1)} ${(k.z - this.mapAt.z0).toFixed(1)})`));
    this.map.style.width = this.map.style.height = `${size}px`;
    this.map.style.transform = n === 1 ? `translate(${window.innerWidth - size - 12}px, ${H - size - 12}px)` : `translate(${n === 2 ? window.innerWidth - size - 150 : window.innerWidth / 2 - size / 2}px, ${H / 2 - size / 2}px)`;
    this.map.style.display = this.state === 'results' || this.state === 'vote' ? 'none' : '';
  },

  // ---------- the rivals ----------

  /** What a rival presses: the stick and the same two buttons as everybody. */
  rivalInput(k, dt) {
    const out = { x: 0, y: 0, a: false, b: false, aPressed: false, bPressed: false }, ai = (k.ai ??= { lane: k.idx % 2 ? 2 : -2, laneT: 0, itemT: 0 }), s = k.skill, pts = this.pts;
    const at = (i) => ((i % N) + N) % N, ahead = (i) => at(i - k.idx), laneOf = (o, i) => (o.x - pts[i].x) * this.side[i].x + (o.z - pts[i].z) * this.side[i].z;
    const bend = this.curv[at(k.idx + 16)], mine = laneOf(k, k.idx);
    ai.laneT -= dt;
    if (ai.laneT <= 0) { // the inside of the next bend, a pad, or a box
      ai.laneT = 0.35 + Math.random() * 0.4;
      ai.lane = THREE.MathUtils.clamp(bend * 14 * (0.3 + s * 0.7), -4.4, 4.4) + (Math.random() - 0.5) * 5 * (1 - s);
      const pad = this.pads.find((p) => { const d = ahead(this.nearIdx(p)); return d > 6 && d < 60; });
      if (pad && Math.random() < 0.35 + s * 0.6) ai.lane = laneOf(pad, this.nearIdx(pad));
      else if (!k.item) { const row = this.boxes.filter((b) => { const d = ahead(Math.floor(b.f * N)); return b.t <= 0 && d > 5 && d < 60; }); if (row.length) ai.lane = row.reduce((p, b) => (Math.abs(b.off - mine) < Math.abs(p.off - mine) ? b : p)).off; }
    }
    let lane = ai.lane;
    if (s > 0.2) { // round peels and whatever crosses
      for (const b of this.bananas) { const i = this.nearIdx(b), d = ahead(i), o = laneOf(b, i); if (d < 26 && Math.abs(o - lane) < 2.2) lane = o + (o > 0 ? -2.8 : 2.8); }
      for (const c of this.crossers) { // where will it be when I get there?
        const d = ahead(c.i);
        if (d > 48 || d < 1) continue;
        const o = this.crossAt(c, this.time + ((d * this.step) / Math.max(8, k.speed)) * (0.4 + s * 0.6));
        if (Math.abs(o) < HW + 2.5 && Math.abs(o - lane) < 4) lane = o + (o > 0 ? -4.8 : 4.8);
      }
    }
    const edge = !this.railAt(at(k.idx + 8)) || !this.railAt(at(k.idx + 30)) || !this.railAt(k.idx); // no railing: keep to the middle
    lane = THREE.MathUtils.clamp(lane, edge ? -2.2 : -5, edge ? 2.2 : 5);
    const i = at(k.idx + Math.round(9 + Math.abs(k.speed) * 0.55)), aim = { x: pts[i].x + this.side[i].x * lane, z: pts[i].z + this.side[i].z * lane };
    const turn = wrap(Math.atan2(aim.x - k.x, aim.z - k.z) - k.heading);
    out.x = THREE.MathUtils.clamp(-turn * 3.2, -1, 1);
    // a drift through the long bends, and tricks off the ramps
    const long = this.curv[at(k.idx + 10)];
    if (edge && Math.abs(mine) > 4.2 && Math.abs(turn) > 0.35 && k.speed > 12) out.y = -1;
    if (Math.abs(turn) > 0.55 && k.speed > 19 && Math.random() < 0.3 + s * 0.7) out.y = -1; // too fast for this bend
    if (k.drift) { out.a = !edge && !(Math.abs(mine) > 5.4 && mine * k.drift < 0) && Math.sign(long) === k.drift && Math.abs(long) > 0.1 && Math.abs(turn) < 0.55; }
    else if (s > 0.4 && !edge && k.grounded && Math.abs(long) > 0.2 && Math.sign(out.x) === Math.sign(long) && Math.abs(out.x) > 0.32 && Math.random() < dt * 5 * s) out.a = out.aPressed = true;
    if (k.trickOk && !k.trick && Math.random() < dt * 9 * s) out.aPressed = out.a = true;
    if (!k.item) ai.itemT = 0.5 + (1 - s) * 2.5 * Math.random();
    else if ((ai.itemT -= dt) <= 0) {
      const near = (lo, hi) => this.karts.some((o) => { if (o === k || o.finished) return false; const d = this.progress(o) - this.progress(k); return d > lo && d < hi; });
      out.bPressed = k.item === 'boost' ? Math.abs(bend) < 0.12 && k.grounded && !edge : k.item === 'bubble' ? near(4, 45) : k.item === 'banana' ? near(-40, -4) : k.item === 'horn' ? near(-11, 11) : near(-60, -3);
    }
    return out;
  },

  nearIdx(o) {
    if (o.nearI !== undefined && o.nearNo === this.trackNo) return o.nearI;
    let best = 0, d = Infinity;
    for (let i = 0; i < N; i++) { const q = (this.pts[i].x - o.x) ** 2 + (this.pts[i].z - o.z) ** 2 + ((this.pts[i].y - (o.y || 0)) * 3) ** 2; if (q < d) { d = q; best = i; } }
    o.nearNo = this.trackNo;
    return (o.nearI = best);
  },
};
