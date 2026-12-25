import * as THREE from 'three';
import { t, addStrings } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { say as speak } from '../../core/voice.js';
import { timingScale } from '../../core/assist.js';
import { dayKey } from './calendar.js';
import { heightAt } from './map.js';
import { mesh, sph, cone } from './models.js';

// Echo Runes, Wizard Wendeline's own game (after lesson one, as often as you like): she draws a rune in the air, one arrow
// at a time, and you draw it back from memory. Every round it is one arrow longer and a little quicker. From six arrows
// every other rune is a MIRROR rune: draw it from the last arrow to the first. One slip shows the rune once more; the
// second ends the game. A clean echo of STAR_AT arrows teaches the star spell (stars fall around you: catch them for
// coins, once a day). Coins once a day, more for longer runes. Save: S.odd.wiz.echo = { best, day }.

export const STAR_AT = 7;
const FIRST = 3, DIRS = ['up', 'right', 'down', 'left'], TONE = { up: 659, right: 523, down: 392, left: 440 };
const ARROW = { up: '⬆', down: '⬇', left: '⬅', right: '➡' }, COLOR = { up: '#2f9e6e', right: '#d9480f', down: '#1971c2', left: '#9c36b5' };
const CSS = `.isl-echo { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; width: clamp(200px, 24vw, 340px); margin: 8px auto; }
.isl-echo span { aspect-ratio: 1; display: grid; place-items: center; border-radius: 18px; font-size: clamp(28px, 3.6vw, 52px); background: rgba(74,63,192,.1); border: 4px solid var(--c); color: var(--c); }
.isl-echo span.on { background: var(--c); color: #fff; transform: scale(1.1); }
.isl-echo b { display: grid; place-items: center; font-size: clamp(22px, 2.6vw, 38px); color: #2b2340; }
.isl-echodots { display: flex; gap: 6px; justify-content: center; min-height: 18px; margin: 6px; }
.isl-echodots i { width: 14px; height: 14px; border-radius: 50%; border: 3px solid #4a3fc0; box-sizing: border-box; } .isl-echodots i.on { background: #ffd23f; border-color: #c99a00; }`;

addStrings({
  en: {
    'ec.ask': 'Shall we play Echo Runes? I draw a rune in the air, and you draw it back from memory!', 'ec.ask.star': 'Echo Runes? Draw back a rune of {n} arrows, and I will teach you my star spell!',
    'ec.ask.best': 'Echo Runes again? Your longest is {n} arrows. Can you beat it?', 'ec.yes': 'Yes, let\'s play!',
    'ec.title': 'Echo Runes', 'ec.watch': 'Watch the rune...', 'ec.watch.mirror': 'A MIRROR rune! Watch, then draw it from the last arrow to the first.',
    'ec.you': 'Your turn: draw it with the stick!', 'ec.you.mirror': 'Mirror: draw it from the LAST arrow to the first!', 'ec.again': 'Not quite. Look once more: {n} arrows.',
    'ec.over': 'The rune faded. Your longest echo: {n} arrows.', 'ec.over.none': 'The rune faded. Try again whenever you like!', 'ec.best': 'Your longest echo ever: {n} arrows!',
    'ec.star1': 'Seven arrows, from memory! Then you are ready for my star spell.', 'ec.star2': 'Draw it with your wand, and stars will fall around you. Catch them before they fade!',
    'ec.stop': '[C]: stop', 'ec.perfect': 'A perfect rune! The spell is stronger.',
    'wz.spell.star': 'star spell', 'wz.spellName.star': 'Star spell', 'wz.t.star': 'Falling stars! Run and catch them!', 'wz.t.stars': 'You caught {n} of {m} stars: {c} coins!',
  },
  no: {
    'ec.ask': 'Skal vi leke Ekkoruner? Jeg tegner en rune i lufta, og du tegner den etter hukommelsen!', 'ec.ask.star': 'Ekkoruner? Klarer du en rune med {n} piler, lærer jeg deg stjernetrylleformelen min!',
    'ec.ask.best': 'Ekkoruner igjen? Den lengste din er {n} piler. Klarer du å slå den?', 'ec.yes': 'Ja, vi leker!',
    'ec.title': 'Ekkoruner', 'ec.watch': 'Se på runen...', 'ec.watch.mirror': 'En SPEILRUNE! Se på den, og tegn den fra den siste pila til den første.',
    'ec.you': 'Din tur: tegn den med spaken!', 'ec.you.mirror': 'Speil: tegn den fra den SISTE pila til den første!', 'ec.again': 'Ikke helt. Se en gang til: {n} piler.',
    'ec.over': 'Runen ble borte. Ditt lengste ekko: {n} piler.', 'ec.over.none': 'Runen ble borte. Prøv igjen når du vil!', 'ec.best': 'Ditt lengste ekko noensinne: {n} piler!',
    'ec.star1': 'Sju piler, etter hukommelsen! Da er du klar for stjernetrylleformelen min.', 'ec.star2': 'Tegn den med tryllestaven, så faller det stjerner rundt deg. Fang dem før de slukner!',
    'ec.stop': '[C]: stopp', 'ec.perfect': 'En perfekt rune! Trylleformelen blir sterkere.',
    'wz.spell.star': 'stjernetrylleformelen', 'wz.spellName.star': 'Stjernetrylleformel', 'wz.t.star': 'Stjerneregn! Løp og fang dem!', 'wz.t.stars': 'Du fanget {n} av {m} stjerner: {c} mynter!',
  },
});

export class Echoes {
  constructor(wizard) {
    this.wizard = wizard;
    this.host = wizard.host;
    this.run = null;
    this.stars = null;
    if (!document.getElementById('isl-echo-style')) { const st = document.createElement('style'); st.id = 'isl-echo-style'; st.textContent = CSS; document.head.appendChild(st); }
  }

  get E() { const W = this.wizard.W; if (!W.echo) W.echo = { best: 0, day: '' }; return W.echo; }

  /** Her question at the end of a talk. */
  askLine() {
    const W = this.wizard.W, best = this.E.best;
    const key = !W.lessons.star && best ? 'ec.ask.star' : best ? 'ec.ask.best' : 'ec.ask';
    return this.wizard.teacher.line(key, { n: W.lessons.star ? best : STAR_AT }, { choices: ['ec.yes', 'wz.never'], onChoice: (i) => { if (i === 0) this.start(); } });
  }

  start() {
    const host = this.host;
    this.run = { seq: [], len: 0, best: 0, second: true, phase: 'show', i: 0, t: 0, lit: null, litT: 0, mirror: false };
    host.mode = 'spell';
    this.next();
  }

  next() {
    const R = this.run;
    const add = () => { let d; do d = DIRS[Math.floor(Math.random() * 4)]; while (R.seq.length > 1 && d === R.seq[R.seq.length - 1] && d === R.seq[R.seq.length - 2]); R.seq.push(d); };
    while (R.seq.length < FIRST - 1) add();
    add(); // (the rune you know, and one more)
    R.len = R.seq.length;
    R.mirror = R.len >= 6 && R.len % 2 === 0;
    this.show();
  }

  show(again = false) {
    const R = this.run;
    Object.assign(R, { phase: 'show', i: -1, t: again ? 1.6 : R.mirror ? 2.2 : 0.9, lit: null, note: again ? t('ec.again', { n: R.len }) : t(R.mirror ? 'ec.watch.mirror' : 'ec.watch') });
    if (again || R.mirror || R.len === FIRST) speak(R.note, 'isl.wendeline');
    this.render();
  }

  /** Seconds between two arrows: quicker as it grows. */
  get beat() { return Math.max(0.42, 0.8 - 0.045 * (this.run.len - FIRST)) * (timingScale(this.host.player?.p) > 1 ? 1.4 : 1); }

  light(d, s) {
    const R = this.run, A = this.host.game.audio;
    R.lit = d;
    R.litT = s;
    if (A.ctx && !A.muted) A.tone(TONE[d], 0.28, { type: 'triangle', vol: 0.13 });
  }

  render() {
    const R = this.run, cell = (d) => `<span class="${R.lit === d ? 'on' : ''}" style="--c:${COLOR[d]}">${ARROW[d]}</span>`;
    const done = R.phase === 'draw' ? R.i : R.phase === 'show' ? Math.max(0, R.i + 1) : R.len;
    const html = `<h2>🪄 ${esc(t('ec.title'))}</h2><div style="text-align:center">${esc(R.note)}</div><div class="isl-echo"><i></i>${cell('up')}<i></i>${cell('left')}<b>${R.len}${R.mirror ? ' ⟲' : ''}</b>${cell('right')}<i></i>${cell('down')}<i></i></div>`
      + `<div class="isl-echodots">${R.seq.map((_, i) => `<i class="${i < done ? 'on' : ''}"></i>`).join('')}</div><div class="isl-foot">${esc(t('ec.stop'))}</div>`;
    if (html !== this.html) { this.html = html; this.host.hud.setPanel(html); }
  }

  /** In 'spell' mode while a game runs. */
  update(inp, dt) {
    const R = this.run, host = this.host;
    if (inp.bPressed || inp.cPressed) { this.end(); return; }
    if (R.lit && (R.litT -= dt) <= 0) R.lit = null;
    R.t -= dt;
    if (R.phase === 'show') {
      if (R.t <= 0) {
        R.i++;
        if (R.i >= R.len) { R.phase = 'draw'; R.i = 0; R.lit = null; R.slow = 0; R.note = t(R.mirror ? 'ec.you.mirror' : 'ec.you'); } else { this.light(R.seq[R.i], this.beat * 0.65); R.t = this.beat; }
      }
    } else if (R.phase === 'draw') {
      const d = inp.stepX > 0 ? 'right' : inp.stepX < 0 ? 'left' : inp.stepY > 0 ? 'up' : inp.stepY < 0 ? 'down' : null;
      if (d) {
        if (d === (R.mirror ? R.seq[R.len - 1 - R.i] : R.seq[R.i])) {
          this.light(d, 0.22);
          if (++R.i >= R.len) this.clean();
        } else {
          host.game.audio.play('bump');
          if (R.second) { R.second = false; this.show(true); } else { this.end(); return; }
        }
      }
    } else if (R.t <= 0) this.next();
    if (this.run) this.render();
  }

  clean() {
    const R = this.run, host = this.host, W = this.wizard.W, P = host.player;
    R.best = R.len;
    R.phase = 'clean';
    R.t = 0.9;
    host.game.audio.play('star');
    if (P) host.confetti?.burst(new THREE.Vector3(P.x, P.y + 2, P.z), 0, { count: 8 + R.len * 2, speed: 3, up: 3, life: 0.9, gravity: -5, colors: [0xffd23f, 0x9b5de5, 0xffffff] });
    if (R.len >= STAR_AT && !W.lessons.star) { W.lessons.star = true; R.learned = true; host.markDirty(); }
  }

  /** The game is over: her words, the coins (once a day), and the star spell when it was earned. */
  end() {
    const R = this.run, host = this.host, E = this.E, g = this.wizard.teacher;
    this.run = null;
    this.html = null;
    host.hud.setPanel(null);
    host.mode = 'walk';
    const record = R.best > E.best && E.best > 0;
    E.best = Math.max(E.best, R.best);
    if (R.best && E.day !== dayKey()) { E.day = dayKey(); host.grant({ coins: Math.min(60, R.best * 6) }); }
    host.game.audio.play(R.learned || record ? 'fanfare' : 'select');
    host.say([g.line(record ? 'ec.best' : R.best ? 'ec.over' : 'ec.over.none', { n: R.best }), ...(R.learned ? [g.line('ec.star1'), g.line('ec.star2')] : [])]);
    host.markDirty();
  }

  // ---------- the star spell ----------

  /** n stars fall around you, one after another; each lies glowing on the ground for a few seconds. */
  rain(n) {
    this.clearStars();
    this.stars = { left: n, n, got: 0, next: 0.4, list: [] };
    this.host.game.ui.toast(t('wz.t.star'), 2400);
  }

  updateStars(dt) {
    const Q = this.stars, host = this.host, P = host.player;
    if (!Q || !P || host.mode !== 'walk') return;
    if (host.indoors || host.isle2?.here()) { this.clearStars(); return; }
    if (Q.left > 0 && (Q.next -= dt) <= 0) {
      let x = P.x, z = P.z;
      for (let i = 0; i < 24; i++) { // (on open ground you can walk to)
        const a = Math.random() * Math.PI * 2, d = 2.5 + Math.random() * 3.5, tx = P.x + Math.cos(a) * d, tz = P.z + Math.sin(a) * d;
        if (heightAt(tx, tz) > -0.05 && Math.abs(heightAt(tx, tz) - P.y) < 0.8 && host.map.overlap(tx, tz, 0.6, host.walkState) <= 0) { x = tx; z = tz; break; }
      }
      const g = makeStar();
      g.position.set(x + 4, heightAt(x, z) + 9, z - 2);
      host.scene.add(g);
      Q.list.push({ g, x, z, y0: heightAt(x, z) + 0.55, t: 0 });
      Q.left--;
      Q.next = 0.95;
    }
    for (const o of [...Q.list]) {
      o.t += dt;
      const k = Math.min(1, o.t / 0.9), s = 1 - k;
      o.g.position.set(o.x + 4 * s, o.y0 + 9 * s + (k >= 1 ? Math.sin(o.t * 5) * 0.08 : 0), o.z - 2 * s);
      o.g.rotation.y += dt * 4;
      o.g.scale.setScalar(1.6 * (o.t > 3.6 ? Math.max(0.01, 1 - (o.t - 3.6) / 0.9) : 1));
      const got = k > 0.8 && Math.hypot(P.x - o.x, P.z - o.z) < 0.95;
      if (!got && o.t < 4.5) continue;
      Q.list.splice(Q.list.indexOf(o), 1);
      o.g.removeFromParent();
      if (got) { Q.got++; host.game.audio.play('coin'); host.puffs?.burst(new THREE.Vector3(o.x, o.y0, o.z), 0xffd23f, { count: 8, speed: 2.5, size: 0.18, life: 0.5 }); }
    }
    if (!Q.left && !Q.list.length) {
      const c = Q.got * 4 + (Q.got === Q.n ? 20 : 0);
      this.stars = null;
      if (c) { host.grant({ coins: c }); host.game.ui.toast(t('wz.t.stars', { n: Q.got, m: Q.n, c }), 2800); }
    }
  }

  clearStars() { for (const o of this.stars?.list || []) o.g.removeFromParent(); this.stars = null; }

  dispose() { this.clearStars(); this.run = null; }
}

function makeStar() {
  const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color: 0xffd23f });
  g.add(mesh(sph(0.2, 10, 8), mat, 0, 0, 0));
  for (let i = 0; i < 5; i++) { const c = mesh(cone(0.13, 0.32, 5), mat, Math.sin(i * 1.2566) * 0.27, Math.cos(i * 1.2566) * 0.27, 0, false); c.rotation.z = -i * 1.2566; g.add(c); }
  return g;
}
