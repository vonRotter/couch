import * as THREE from 'three';
import { timingScale } from '../../core/assist.js';
import { Round, clock } from '../party/common.js';
import { COLORS } from '../../core/palette.js';
import { LEVELS, schoolSave } from '../../core/edu.js';
import { addStrings, t } from '../../core/i18n.js';
import { HW, HD, FieldRound } from './common.js';

// Mesterprøven: the last act of Klokka, Pengebutikken and Rimord. The round before it is practice against the clock;
// here everybody works on one thing together, with hearts, a limit and a real win or loss, and each of the three is a
// different kind of doing: pushing the hands of a big clock (clocktower.js), shopping with a purse that only just is
// enough (market.js), and hopping over a river on rafts that rhyme (raftriver.js).
// It has three grades. A win at one level makes the next one there a grade harder; a loss never takes a grade away.

const S = {
  'fin.badge': 'Mesterprøve {n} av 3', 'fin.time': 'Tida gikk ut.', 'fin.won': 'Mesterprøven er bestått!', 'fin.lost': 'Ikke bestått ennå',
  'fin.next': 'Neste gang venter mesterprøve {n}.', 'fin.top': 'Det var den vanskeligste av alle!',
  'fin.got': 'Du klarte {n} av {m}.',
};
addStrings({ en: S, no: S });

export const GRADES = 3;
const PR = 0.42, SPEED = 6.2;

const winsKey = (key, level) => `${key}${level ?? 0}`;
/** Wins of a master test at a level: on a child's own island from the save (progress.school.wins), else this session's. */
export function winsOf(game, players, key) {
  if (game.solo) return schoolSave(game.roster).wins?.[winsKey(key, players[0]?.eduLevel)] || 0;
  return Math.min(...players.map((p) => p.eduWins?.[winsKey(key, p.eduLevel)] || 0));
}
export function addWin(game, players, key) {
  if (game.solo) {
    const s = schoolSave(game.roster), k = winsKey(key, players[0]?.eduLevel);
    s.wins ||= {};
    s.wins[k] = Math.min(GRADES, (s.wins[k] || 0) + 1);
    game.roster.save();
    return;
  }
  for (const p of players) { p.eduWins ||= {}; const k = winsKey(key, p.eduLevel); p.eduWins[k] = Math.min(GRADES, (p.eduWins[k] || 0) + 1); }
}

/**
 * A subclass sets `steps` (how many things to do) and `time`, calls right() and wrong(why), and draws itself.
 *  time: seconds for each grade. The first is long enough to think slowly: there it is the hearts that decide.
 *  won / done / why   how it went; why is one sentence with the reason for a loss
 */
export class Finale extends Round {
  constructor(mix, { time = [120, 100, 80], field = null } = {}) {
    super(mix);
    this.mix = mix;
    this.grade = Math.min(GRADES, winsOf(this.game, this.players, this.constructor.key) + 1);
    this.maxHearts = this.hearts = this.players.length > 2 ? 4 : 3;
    this.timeLeft = time[this.grade - 1] * timingScale(); // ("Help me play": forgiving timing gives more)
    this.step = 0;
    this.won = false;
    this.why = '';
    this.solids = [];
    this.cardCache = '';
    if (field) FieldRound.prototype.buildField.call(this, field);
    const n = this.players.length;
    this.ents = this.players.map((p, i) => ({
      p, i, ch: this.bean(p), x: (i - (n - 1) / 2) * 1.5, z: 4.6, y: 0, vx: 0, vz: 0, dirX: 0, dirZ: -1, bump: 0,
      tagEl: this.label('label edu-tag'), tagPos: new THREE.Vector3(), flash: null, flashT: 0,
    }));
  }

  levelKey(e) { return LEVELS[e.p.eduLevel ?? 0].key; }
  /** Whose level the next thing is made for: the players take turns, so big and small can play together. */
  get turn() { return this.ents[this.step % this.ents.length]; }

  prepare() {}

  frame() {
    const tilt = THREE.MathUtils.degToRad(58);
    const d = this.mix.fitDistance(HW * 2 + 3, HD * 2 * Math.sin(tilt) + 9.5);
    this.camera.position.set(0, Math.sin(tilt) * d, Math.cos(tilt) * d + 1.6);
    this.camera.lookAt(0, 0, 1.6);
    this.mix.confettiOrigin = new THREE.Vector3(0, 3, 0);
  }

  // ---------- right, wrong, over ----------

  right(x, z) {
    this.step++;
    this.game.audio.play('coin');
    this.game.audio.play('star');
    this.mix.confetti.burst(new THREE.Vector3(x, 2, z), 0, { count: 40, speed: 7, up: 4, colors: [COLORS.gold, COLORS.white, 0x3ddc97] });
    for (const e of this.ents) e.ch.squash(1.35);
    if (this.step < this.steps) return;
    this.won = true;
    this.game.audio.play('fanfare');
    this.later(2.2, () => { this.done = true; });
  }

  /** A heart is lost; why says what was wrong. True when it was the last one. */
  wrong(why) {
    this.hearts--;
    this.why = why;
    this.game.audio.play('thud');
    this.game.audio.play('dizzy');
    if (this.hearts > 0) return false;
    this.over();
    return true;
  }

  over() {
    if (this.ended || this.won) return;
    this.ended = true;
    this.later(2.6, () => { this.done = true; });
  }

  get live() { return !this.won && !this.ended && !this.done; }

  // ---------- players ----------

  /** Walk about on the field; solids ({ x, z, w, d }) are things standing on it. */
  walk(e, dt, playing) {
    const inp = this.input(e.p);
    const ix = playing ? inp.x : 0, iz = playing ? -inp.y : 0;
    if (Math.hypot(ix, iz) > 0.2) { e.dirX = ix; e.dirZ = iz; }
    const acc = 45 * dt;
    e.vx += THREE.MathUtils.clamp(ix * SPEED - e.vx, -acc, acc);
    e.vz += THREE.MathUtils.clamp(iz * SPEED - e.vz, -acc, acc);
    e.x += e.vx * dt;
    e.z += e.vz * dt;
    for (const s of this.solids) {
      const ox = s.w / 2 + PR - Math.abs(e.x - s.x), oz = s.d / 2 + PR - Math.abs(e.z - s.z);
      if (ox <= 0 || oz <= 0) continue;
      if (ox < oz) e.x += Math.sign(e.x - s.x || 1) * ox; else e.z += Math.sign(e.z - s.z || 1) * oz;
    }
    e.x = THREE.MathUtils.clamp(e.x, -HW + PR, HW - PR);
    e.z = THREE.MathUtils.clamp(e.z, -HD + PR, HD - PR);
    return inp;
  }

  apart() {
    for (let i = 0; i < this.ents.length; i++) for (let j = i + 1; j < this.ents.length; j++) {
      const a = this.ents[i], b = this.ents[j];
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
      if (d >= PR * 2 || d < 1e-4) continue;
      const push = (PR * 2 - d) / 2;
      a.x -= (dx / d) * push; a.z -= (dz / d) * push;
      b.x += (dx / d) * push; b.z += (dz / d) * push;
    }
  }

  draw(e, dt) {
    e.ch.face(e.dirX, e.dirZ);
    const cheer = this.won ? Math.abs(Math.sin(this.time * 7 + e.i)) * 0.6 : 0;
    e.ch.group.position.set(e.x, e.y + cheer, e.z);
    e.ch.update(dt, { moving: Math.min(1, Math.hypot(e.vx, e.vz) / SPEED), grounded: !cheer });
  }

  say(e, text, seconds = 1.6, color = '#ff5d73') { e.flash = text; e.flashT = seconds; e.flashCol = color; }

  /** Words over a player (say()), or the prompt a subclass gives in tag(e). */
  labelsNow(dt) {
    for (const e of this.ents) {
      e.flashT -= dt;
      const html = e.flashT > 0 ? `<span style="color:${e.flashCol}">${e.flash}</span>` : this.live ? this.tag(e) : '';
      if (!html) { e.tagEl.style.display = 'none'; continue; }
      e.tagPos.set(e.x, e.y + 2, e.z);
      this.setLabel(e.tagEl, html, e.tagPos, e.p.css);
    }
  }

  tag() { return ''; }

  // ---------- the card and the pill ----------

  hearted(head, body, win = false) {
    const hearts = Array.from({ length: this.maxHearts }, (_, i) => `<i class="${i < this.hearts ? 'on' : ''}">♥</i>`).join('');
    const steps = Array.from({ length: this.steps }, (_, i) => `<i class="${i < this.step ? 'on' : ''}">★</i>`).join('');
    const html = `<div class="edu-card boss ${win ? 'win' : ''}" style="--c:#7a4fd0"><div class="edu-card-head"><span class="edu-row">${steps}</span> ${head} <span class="edu-hearts">${hearts}</span></div>${body}</div>`;
    if (html === this.cardCache || this.disposed || !this.started) return;
    this.cardCache = html;
    this.game.ui.barEl.innerHTML = html;
    this.game.ui.barCache = '';
  }

  hud() { return clock(this.timeLeft); }

  hideLabels() {
    super.hideLabels();
    this.ents = this.ents || [];
    this.game.ui.barEl.innerHTML = '';
    this.game.ui.barCache = '';
    this.quiet = true;
  }

  tick(dt, playing) {
    this.time += dt;
    if (!playing || !this.live) return;
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.why = t('fin.time'); this.game.audio.play('dizzy'); this.over(); }
  }
}
