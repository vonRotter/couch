import * as THREE from 'three';
import { MiniGame } from '../core/minigame.js';
import { addLights, skyTexture } from '../core/world.js';
import { LEVELS, fontsReady, chooseLevels, schoolSave } from '../core/edu.js';
import { t, addStrings } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { KlokkaRound } from './learn/klokka.js';
import { PengerRound } from './learn/penger.js';
import { RimordRound } from './learn/rimord.js';
import { ClockTower } from './learn/clocktower.js';
import { Market } from './learn/market.js';
import { RaftRiver } from './learn/raftriver.js';
import { GRADES, addWin } from './learn/finale.js';
import { actStars, actCrown } from './learn/more.js';
import { symHtml } from '../core/palette.js';
import { markTutorial } from '../core/tutorial.js';

// Læringsmiks: pick a level, then three short learning rounds in a row (clock, money, rhymes), and in the end a
// master test (learn/finale.js) that can be won or lost. The school house also plays each round on its own, with its own
// master test. Norwegian only.

addStrings({
  en: {
    'game.learnmix': 'Læringsmiks',
    'learnmix.round': 'Runde {n} av {total}',
    'learnmix.ready': 'alle trykker hopp når de er klare',
    'learnmix.next': 'trykk hopp for neste runde',
    'learnmix.final': 'trykk hopp: nå kommer mesterprøven!',
    'learnmix.roundSub': 'Runde {n} av {total}',
    'learnmix.sub': 'Dere fikk {n} poeng til sammen',
    'learnmix.right': 'poeng',
    'learnmix.badge': 'LÆRING',
    'learnmix.continue': 'trykk hopp for å fortsette', 'learnmix.again': '[A]: prøv mesterprøven en gang til · [B]: tilbake til øya',
    'learnmix.short.klokka': 'Klokka',
    'learnmix.short.penger': 'Penger',
    'learnmix.short.rimord': 'Rim',
    'learnmix.quick': 'starter straks · trykk hopp for å starte nå',
  },
  no: {
    'game.learnmix': 'Læringsmiks',
    'learnmix.round': 'Runde {n} av {total}',
    'learnmix.ready': 'alle trykker hopp når de er klare',
    'learnmix.next': 'trykk hopp for neste runde',
    'learnmix.final': 'trykk hopp: nå kommer mesterprøven!',
    'learnmix.roundSub': 'Runde {n} av {total}',
    'learnmix.sub': 'Dere fikk {n} poeng til sammen',
    'learnmix.right': 'poeng',
    'learnmix.badge': 'LÆRING',
    'learnmix.continue': 'trykk hopp for å fortsette', 'learnmix.again': '[A]: prøv mesterprøven en gang til · [B]: tilbake til øya',
    'learnmix.short.klokka': 'Klokka',
    'learnmix.short.penger': 'Penger',
    'learnmix.short.rimord': 'Rim',
    'learnmix.quick': 'starter straks · trykk hopp for å starte nå',
  },
});

export const LEARN_ROUNDS = [KlokkaRound, PengerRound, RimordRound];
export const MASTER_TESTS = [ClockTower, Market, RaftRiver];
const HOWTO_MAX = 25;
const QUICK_HOWTO = 4; // seconds a how-to card stays when the tutorial was skipped or done before
const SCORES_MAX = 12;

export class LearnMixScene extends MiniGame {
  constructor(game, opts) {
    super(game, opts);
    this.camera.fov = 38;
    this.camera.updateProjectionMatrix();
    this.scene.background = skyTexture('#9fe0ff', '#fff6dc');
    addLights(this.scene, { size: 20, dir: new THREE.Vector3(-0.4, 1, 0.5) });
    const byKey = Object.fromEntries(LEARN_ROUNDS.map((R) => [R.key, R]));
    // opts.rounds lets tests (or a future menu) run a subset in a given order.
    this.order = (opts.rounds || LEARN_ROUNDS.map((R) => R.key)).map((k) => byKey[k]).filter(Boolean);
    this.roundKeys = opts.rounds || null; // the school house plays one round on its own (Klokka, Pengebutikken, Rimord)
    this.scores = new Map(this.players.map((p) => [p, []]));
    this.index = 0;
    this.round = null;
    game.audio.playMusic('hub');
    this.state = 'pick';
    fontsReady().then(() => {
      if (this.game.current !== this) return null;
      // Build the first field once the font is ready (its boards draw text on canvases).
      this.round = new this.order[0](this);
      this.round.frame();
      return chooseLevels(this, t('game.learnmix'));
    }).then(() => {
      if (this.game.current !== this) return null;
      // the how-to cards are a tutorial (core/tutorial.js): the first card asks first; "I know how to play" (or
      // done before, or tutorials off) makes them quick: shown a few seconds, any jump starts the round
      return this.game.askTutorial({ id: 'learnmix', title: t('game.learnmix'), players: this.players });
    }).then((ans) => {
      if (this.game.current !== this) return;
      this.quickHowTo = ans !== 'show';
      this.round.prepare();
      this.showHowTo();
    });
  }

  retryOptions() {
    return { ...super.retryOptions(), ...(this.roundKeys ? { rounds: this.roundKeys } : {}) };
  }

  nextRound() {
    this.panelEl?.remove();
    this.panelEl = null;
    this.round?.dispose();
    this.round = null;
    this.index++;
    if (this.index >= this.order.length) {
      if (this.finale) { this.end(); return; }
      this.round = this.finale = new (this.pickFinale())(this);
    } else this.round = new this.order[this.index](this);
    this.round.frame();
    this.round.prepare();
    this.game.ui.setTop('');
    this.showHowTo();
  }

  /** One round on its own ends in its own master test; the mix takes them in turn, so the next play has another one. */
  pickFinale() {
    const keys = this.order.map((R) => R.key), tests = MASTER_TESTS.filter((F) => keys.includes(F.key));
    const solo = this.game.solo && this.schoolId;
    return tests[(solo ? schoolSave(this.game.roster).plays[this.schoolId] || 0 : Math.floor(Math.random() * tests.length)) % tests.length];
  }

  roundLabel() {
    if (this.finale) return t('fin.badge', { n: this.finale.grade });
    return t('learnmix.round', { n: this.index + 1, total: this.order.length });
  }

  // ---------- how to play ----------

  showHowTo() {
    this.state = 'howto';
    this.stateT = 0;
    this.ready = new Map(this.players.map((p) => [p, false]));
    this.panelEl = this.game.ui.panel('', 'panel picker');
    this.renderHowTo();
  }

  /** A quick card goes by itself after a few seconds; a master test's card waits until it is read, except on another try. */
  get quickCard() { return this.quickHowTo && (!this.finale || this.tries > 0); }

  renderHowTo() {
    const chips = this.players.map((p) => {
      const ok = this.ready.get(p);
      return `<div class="ball-pick ${ok ? 'done' : ''}" style="--c:${p.css}">${symHtml(p)}${esc(p.name)}${ok ? ' ✓' : ''}</div>`;
    }).join('');
    this.panelEl.innerHTML = `<div class="edu-badge">${t('learnmix.badge')}</div>
      <div class="party-round">${esc(this.roundLabel())}</div>
      <div class="results-title">${esc(this.round.title)}</div>
      <div class="party-hint">${esc(this.round.hint)}</div>
      ${this.round.howto?.() || ''}
      ${this.quickCard ? '' : `<div class="party-ready">${chips}</div>`}
      <div class="results-footer blink">${t(this.quickCard ? 'learnmix.quick' : 'learnmix.ready')}</div>`;
  }

  updateHowTo(dt) {
    this.stateT += dt;
    let changed = false;
    for (const p of this.players) {
      if (this.input(p)?.aPressed && !this.ready.get(p)) { this.ready.set(p, true); this.game.audio.play('join'); changed = true; }
    }
    if (changed) this.renderHowTo();
    const quick = this.quickCard && (this.stateT > QUICK_HOWTO || (changed && this.stateT > 0.4));
    if (quick || [...this.ready.values()].every(Boolean) || this.stateT > HOWTO_MAX) {
      this.panelEl.remove();
      this.panelEl = null;
      this.state = 'countdown';
      const round = this.round;
      this.game.ui.countdown(this.game.audio).then(() => {
        if (this.game.current !== this || this.round !== round || this.state !== 'countdown') return;
        this.state = 'play';
        round.start();
      });
    }
  }

  // ---------- between rounds ----------

  roundOver() {
    const r = this.round;
    this.state = 'scores';
    this.stateT = 0;
    r.hideLabels();
    for (const p of this.players) this.scores.get(p).push(r.score(p));
    this.game.audio.play('fanfare');
    this.game.ui.setTop('');
    this.renderScores();
  }

  renderScores() {
    const r = this.round;
    const best = Math.max(...this.players.map((p) => r.score(p)));
    const ranked = [...this.players].sort((a, b) => r.score(b) - r.score(a));
    const last = this.index + 1 >= this.order.length;
    this.panelEl?.remove();
    this.panelEl = this.game.ui.results({
      title: r.title,
      subtitle: t('learnmix.roundSub', { n: this.index + 1, total: this.order.length }),
      rows: ranked.map((p) => ({
        css: p.css, name: p.name, value: String(r.score(p)),
        detail: `${r.unit} · ${LEVELS[p.eduLevel ?? 0].name}`, crown: best > 0 && r.score(p) === best,
      })),
      footer: `<span class="blink">${last ? t('learnmix.final') : t('learnmix.next')}</span>`,
    });
  }

  updateScores(dt) {
    this.stateT += dt;
    const any = this.players.some((p) => this.input(p)?.aPressed);
    if ((this.stateT > 1.5 && any) || this.stateT > SCORES_MAX) {
      this.state = 'wipe';
      this.game.ui.wipe(() => this.nextRound());
    }
  }

  /** The master test is over: a win makes the next one at this level a grade harder. */
  testOver() {
    if (this.finale.won) addWin(this.game, this.players, this.finale.constructor.key);
    this.end();
  }

  end() {
    if (!this.quickHowTo) markTutorial(this.game, this.players, 'learnmix'); // every how-to card was shown
    const F = this.finale, won = F.won; // its place stays as a backdrop for the results
    F.hideLabels();
    const total = (p) => this.scores.get(p).reduce((s, v) => s + v, 0);
    const ranked = [...this.players].sort((a, b) => total(b) - total(a));
    const top = total(ranked[0]);
    const sum = this.players.reduce((s, p) => s + total(p), 0);
    this.finish({
      won: !!won, title: t(won ? 'fin.won' : 'fin.lost'),
      subtitle: won ? `${t('learnmix.sub', { n: sum })}. ${F.grade < GRADES ? t('fin.next', { n: F.grade + 1 }) : t('fin.top')}` : `${F.why} ${t('fin.got', { n: F.step, m: F.steps })}`,
      rows: ranked.map((p) => ({
        css: p.css, name: p.name, value: String(total(p)),
        detail: `${t('learnmix.right')}: ${this.order.map((R, i) => `${t(`learnmix.short.${R.key}`)} ${this.scores.get(p)[i] ?? 0}`).join(' · ')}`,
        crown: top > 0 && total(p) === top && actCrown(this, won),
      })),
      stars: this.tries && !won ? 0 : actStars(this, won), // (another try only pays when it is won)
      action: t(won ? 'learnmix.continue' : 'learnmix.again'),
    });
  }

  /** After a loss: [A] goes straight to the same test again (new things to do, no need to practise first), [B] goes home. */
  updateAgain(dt) {
    this.resultsDelay -= dt;
    if (this.resultsDelay > 0) return;
    const pads = this.players.map((p) => this.input(p));
    if (pads.some((d) => d?.bPressed)) { this.game.goHub(this.key); return; }
    if (!pads.some((d) => d?.aPressed)) return;
    this.state = 'wipe';
    this.game.ui.wipe(() => {
      if (this.game.current !== this) return;
      this.game.ui.center.innerHTML = '';
      this.game.audio.playMusic('hub');
      const F = this.finale.constructor;
      this.round.dispose();
      this.round = this.finale = new F(this);
      this.tries = (this.tries || 0) + 1;
      this.round.frame();
      this.round.prepare();
      this.quickHowTo = true;
      this.showHowTo();
    });
  }

  onLanguage() {
    if (this.state === 'howto') this.renderHowTo();
    if (this.state === 'scores') this.renderScores();
  }

  resize(w, h) {
    super.resize(w, h);
    this.round?.frame();
  }

  update(dt) {
    const r = this.round;
    if (this.state === 'pick') {
      this.pickLevels?.();
      r?.update(dt, false);
      return;
    }
    if (this.state === 'results' && !this.finale.won) { this.updateAgain(dt); r?.update(dt, false); return; }
    if (this.updateResults(dt)) { r?.update(dt, false); return; }
    if (!r) return;
    const playing = this.state === 'play';
    r.update(dt, playing);
    if (this.state === 'howto') this.updateHowTo(dt);
    else if (this.state === 'scores') this.updateScores(dt);
    else if (playing && r.done) { if (r === this.finale) this.testOver(); else this.roundOver(); }
    if (this.state === 'play' || this.state === 'countdown') {
      this.game.ui.setTop(`<div class="pill">${esc(this.roundLabel())}</div>${r.hud()}`);
    }
  }
}
