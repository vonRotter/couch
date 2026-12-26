import * as THREE from 'three';
import { MiniGame } from '../core/minigame.js';
import { addLights, skyTexture } from '../core/world.js';
import { COLORS, toon, symHtml } from '../core/palette.js';
import { t } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { shuffle } from '../core/edu.js';
import { VotePicker, VOTES } from '../core/vote.js';
import { CountRound } from './party/count.js';
import { StatueRound } from './party/statue.js';
import { CushionRound } from './party/cushions.js';
import { FruitRound } from './party/fruit.js';
import { DanceRound } from './party/dance.js';
import { TugRound } from './party/tug.js';
import { TowerRound } from './party/tower.js';
import { PotatoRound } from './party/potato.js';
import { LilyPadRound } from './party/lilypad.js';
import { BoatsRound } from './party/boats.js';
import { KeepyRound } from './party/keepy.js';
import { DigRound } from './party/dig.js';
import { DrumsRound } from './party/drums.js';
import { BalloonRound } from './party/balloon.js';
import { MirrorRound } from './party/mirror.js';
import { SpotRound } from './party/spot.js';
import { PaintNumRound } from './party/paintnum.js';
import { FollowRound } from './party/follow.js';
import { QuizRound, passMark } from './party/quiz.js';
import { TrailsRound } from './party/trails.js';
import { FinaleRound, roundTitle } from './party/finale.js';
import { say } from '../core/voice.js';

// Party Mix: five short rounds in a row with a running scoreboard. In free play whoever is last picks the next round
// from three, the last ordinary round is golden (double points), and the points are a head start in the Cake Dash.
export const ROUNDS = [
  CountRound, StatueRound, CushionRound, FruitRound, DanceRound, TugRound, TowerRound,
  PotatoRound, LilyPadRound, BoatsRound, KeepyRound,
  DigRound, DrumsRound, BalloonRound, MirrorRound,
  SpotRound, PaintNumRound, FollowRound, QuizRound, TrailsRound,
];
const PER_MIX = 5;
const PLACE_POINTS = [4, 3, 2, 1, 1, 1];
const HOWTO_MAX = 20;
const SCORES_MAX = 9;

export class PartyScene extends MiniGame {
  // hold to toggle ("Help me play", input.js): the round on now says which buttons are held
  get holdButtons() { return this.round?.holdButtons || null; }
  get tapHoldButtons() { return this.round?.tapHoldButtons || null; }

  constructor(game, opts) {
    super(game, opts);
    this.camera.fov = 42;
    this.camera.updateProjectionMatrix();
    this.scene.background = skyTexture('#7fd3ff', '#fff1d6');
    addLights(this.scene, { size: 26, dir: new THREE.Vector3(-0.4, 1, 0.6) });
    this.totals = new Map(this.players.map((p) => [p, 0]));
    this.wins = new Map(this.players.map((p) => [p, 0]));
    this.index = -1;
    this.round = null;
    game.audio.playMusic('party');
    if (opts.rounds || opts.size) {
      this.startMix(opts.size || PER_MIX, opts.rounds);
    } else {
      // Everyone votes on how many rounds to play first.
      const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 40), toon(COLORS.grass));
      ground.rotation.x = -Math.PI / 2;
      this.scene.add(ground);
      this.voteGround = ground;
      this.camera.position.set(0, 6, 16);
      this.camera.lookAt(0, 1, 0);
      this.state = 'vote';
      this.picker = new VotePicker(this, {
        title: () => t('game.party'),
        vote: VOTES.rounds(PER_MIX),
        onDone: (n) => { this.picker = null; this.startMix(n); },
      });
    }
  }

  startMix(size, keys = null) {
    if (this.voteGround) { this.scene.remove(this.voteGround); this.voteGround.geometry.dispose(); this.voteGround = null; }
    const byKey = Object.fromEntries(ROUNDS.map((R) => [R.key, R]));
    this.mixSize = size;
    // Free play: the rounds are picked on the way (null until then), and the finale is last.
    this.free = !keys && !this.campaign && !this.schoolId;
    this.pool = shuffle([...ROUNDS]);
    this.order = this.free ? [...Array(size).fill(null), FinaleRound] : (keys || shuffle(ROUNDS.map((R) => R.key)).slice(0, size)).map((k) => byKey[k]).filter(Boolean);
    this.nextRound();
  }

  retryOptions() {
    return { ...super.retryOptions(), size: this.mixSize, ...(this.schoolId ? { rounds: this.order.map((R) => R.key) } : {}) };
  }

  /** The school house's Quiz Run: the first player's own round scores (right answers), not place points. */
  /** Quizløpet from the school house is a test of its own: seven in ten right to pass (6 of 8), and only passing gives stars. */
  get quizTest() {
    return !!this.schoolId && !!this.game.solo && this.order?.length === 1 && this.order[0]?.key === 'quiz';
  }

  schoolScore() {
    return this.raw?.get(this.players[0]) ?? 0;
  }

  nextRound() {
    this.panelEl?.remove();
    this.panelEl = null;
    this.round?.dispose();
    this.round = null;
    this.index++;
    if (this.index >= this.order.length) { this.end(); return; }
    if (!this.order[this.index]) { this.showPick(); return; }
    this.openRound();
  }

  get golden() { return this.free && this.mixSize > 1 && this.index === this.mixSize - 1; }

  // ---------- picking the next round ----------

  /** The player in last place (the one who has picked least, if several are) chooses from three. */
  showPick() {
    this.picks ||= new Map(this.players.map((p) => [p, 0]));
    this.picker1 = [...this.players].sort((a, b) => this.totals.get(a) - this.totals.get(b) || this.picks.get(a) - this.picks.get(b))[0];
    this.picks.set(this.picker1, this.picks.get(this.picker1) + 1);
    this.offer = this.pool.slice(0, 3);
    this.offerAt = 1;
    this.state = 'pick';
    this.stateT = 0;
    this.game.ui.setTop('');
    if (!this.pickGround) { this.pickGround = new THREE.Mesh(new THREE.CircleGeometry(60, 40), toon(COLORS.grass)); this.pickGround.rotation.x = -Math.PI / 2; this.scene.add(this.pickGround); }
    this.pickGround.visible = true;
    this.camera.position.set(0, 6, 16);
    this.camera.lookAt(0, 1, 0);
    this.panelEl = this.game.ui.panel('', 'panel picker');
    this.renderPick();
    this.game.audio.play('join');
  }

  renderPick() {
    const p = this.picker1, card = (R, i) => `<div class="result-card" style="--c:${i === this.offerAt ? p.css : '#d8d2e6'};transform:scale(${i === this.offerAt ? 1.06 : 0.94});animation:none;min-width:9em;opacity:${i === this.offerAt ? 1 : 0.75}"><div class="result-name" style="white-space:normal">${esc(roundTitle(R))}</div></div>`;
    this.panelEl.innerHTML = `<div class="party-round">${this.golden ? t('party.golden') : t('party.round', { n: this.index + 1, total: this.mixSize })}</div>
      <div class="results-title" style="color:${p.css}">${symHtml(p)}${esc(t('party.pick', { name: p.name }))}</div>
      ${this.players.length > 1 && this.index > 0 ? `<div class="party-hint">${t('party.pickWhy')}</div>` : ''}
      <div class="results-row">${this.offer.map(card).join('')}</div>
      <div class="results-footer blink">${t('party.pickHow')}</div>`;
  }

  updatePick(dt) {
    this.stateT += dt;
    const d = this.input(this.picker1), step = d?.stepX || 0;
    if (step) { this.offerAt = THREE.MathUtils.clamp(this.offerAt + step, 0, 2); this.game.audio.play('select'); this.renderPick(); }
    if (!(d?.aPressed && this.stateT > 0.4) && this.stateT < 15) return;
    const R = this.offer[this.offerAt];
    this.pool = shuffle(this.pool.filter((q) => q !== R));
    this.order[this.index] = R;
    this.pickGround.visible = false;
    this.panelEl.remove();
    this.panelEl = null;
    this.game.audio.play('star');
    this.openRound();
  }

  openRound() {
    this.round = new this.order[this.index](this);
    this.round.frame();
    this.game.ui.setTop('');
    this.showHowTo();
  }

  // ---------- how to play ----------

  showHowTo() {
    this.state = 'howto';
    this.stateT = 0;
    this.ready = new Map(this.players.map((p) => [p, false]));
    this.panelEl = this.game.ui.panel('', 'panel picker');
    this.renderHowTo();
    say(`${this.round.title}. ${this.round.hint}`, 'narrator');
  }

  roundName() {
    return this.round instanceof FinaleRound ? t('party.finale') : this.golden ? t('party.golden') : t('party.round', { n: this.index + 1, total: this.free ? this.mixSize : this.order.length });
  }

  renderHowTo() {
    const chips = this.players.map((p) => {
      const ok = this.ready.get(p);
      return `<div class="ball-pick ${ok ? 'done' : ''}" style="--c:${p.css}">${symHtml(p)}${esc(p.name)}${ok ? ' ✓' : ''}</div>`;
    }).join('');
    this.panelEl.innerHTML = `<div class="party-round">${this.roundName()}</div>
      <div class="results-title">${esc(this.round.title)}</div>
      <div class="party-hint">${esc(this.round.hint)}</div>
      <div class="party-ready">${chips}</div>
      <div class="results-footer blink">${t('party.ready')}</div>`;
  }

  updateHowTo(dt) {
    this.stateT += dt;
    let changed = false;
    for (const p of this.players) {
      const d = this.input(p);
      if (d?.aPressed && !this.ready.get(p)) { this.ready.set(p, true); this.game.audio.play('join'); changed = true; }
    }
    if (changed) this.renderHowTo();
    if ([...this.ready.values()].every(Boolean) || this.stateT > HOWTO_MAX) {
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

  // ---------- scoring ----------

  roundOver() {
    const r = this.round;
    if (r instanceof FinaleRound) { this.end(); return; }
    if (this.quizTest) { this.asked = r.questions.length; this.quizMode = r.mode; }
    this.state = 'scores';
    this.stateT = 0;
    r.hideLabels();
    if (this.campaign) (this.teamResults ||= []).push(r.campaignStats?.().team ?? null);
    const vals = this.players.map((p) => r.score(p));
    const best = Math.max(...vals);
    this.raw ||= new Map();
    this.players.forEach((p, i) => this.raw.set(p, (this.raw.get(p) || 0) + vals[i]));
    this.lastPoints = new Map();
    this.players.forEach((p, i) => {
      const rank = vals.filter((v) => v > vals[i]).length;
      const pts = PLACE_POINTS[Math.min(rank, PLACE_POINTS.length - 1)] * (this.golden ? 2 : 1);
      this.lastPoints.set(p, pts);
      this.totals.set(p, this.totals.get(p) + pts);
      if (vals[i] === best) this.wins.set(p, this.wins.get(p) + 1);
    });
    this.game.audio.play('fanfare');
    this.game.ui.setTop('');
    this.renderScores();
  }

  renderScores() {
    const r = this.round;
    const vals = new Map(this.players.map((p) => [p, r.score(p)]));
    const best = Math.max(...vals.values());
    const ranked = [...this.players].sort((a, b) => this.totals.get(b) - this.totals.get(a));
    const last = this.index + 1 >= this.order.length;
    this.panelEl?.remove();
    this.panelEl = this.game.ui.results({
      title: r.title,
      subtitle: `${this.roundName()} · ${t('party.total')}`,
      rows: ranked.map((p) => ({
        css: p.css, name: p.name,
        value: String(this.totals.get(p)),
        detail: `+${this.lastPoints.get(p)} · ${r.detail(p)}`,
        crown: vals.get(p) === best,
      })),
      footer: `<span class="blink">${last ? t('party.final') : t('party.next')}</span>`,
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

  /** Story campaign: average team result of the co-op rounds (each 0..1). */
  campaignStats() {
    const list = (this.teamResults || []).filter((v) => v !== null);
    return { team: list.length ? list.reduce((s, v) => s + v, 0) / list.length : 0, rounds: list.length };
  }

  /** The party's end after the Cake Dash: its order decides. Alone: stars for beating the grumbles. */
  endFinale() {
    const f = this.round, ranked = [...this.players].sort((a, b) => f.place(a) - f.place(b)), best = ranked[0], solo = f.solo, first = f.place(best) === 1;
    f.hideLabels();
    this.confettiOrigin = this.camera.position.clone().add(new THREE.Vector3(0, -2, -9));
    this.finish({
      title: solo ? t(first ? 'party.soloWin' : 'party.soloLose') : t('win', { name: best.name }), subtitle: t('party.sub', { n: this.mixSize }),
      rows: ranked.map((p) => ({ css: p.css, name: p.name, value: f.detail(p), detail: `${t('party.points', { n: this.totals.get(p) })} · ${t('party.wins', { n: this.wins.get(p) })}`, crown: f.place(p) === 1 })),
      stars: solo ? 6 - f.place(best) : 3,
    });
  }

  end() {
    if (this.round instanceof FinaleRound) { this.endFinale(); return; }
    const ranked = [...this.players].sort((a, b) => this.totals.get(b) - this.totals.get(a));
    const top = this.totals.get(ranked[0]);
    const leaders = ranked.filter((p) => this.totals.get(p) === top);
    this.confettiOrigin = new THREE.Vector3(0, 3, 0);
    const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 40), toon(COLORS.grass));
    ground.rotation.x = -Math.PI / 2;
    this.scene.add(ground);
    this.camera.position.set(0, 4, 14);
    this.camera.lookAt(0, 2, 0);
    if (this.quizTest) {
      const p = this.players[0], n = this.schoolScore(), need = passMark(this.asked), ok = n >= need;
      this.finish({
        title: t(ok ? 'quiz.passed' : 'quiz.failed'), subtitle: t(ok ? 'quiz.passedSub' : 'quiz.failedSub', { n, m: this.asked, need }),
        rows: [{ css: p.css, name: p.name, value: `${n} / ${this.asked}`, detail: t(`quiz.mode.${this.quizMode}`), crown: ok }],
        stars: ok ? 5 : 0,
      });
      return;
    }
    this.finish({
      title: leaders.length > 1 && this.players.length > 1 ? t('tie') : t('win', { name: leaders[0].name }),
      subtitle: t('party.sub', { n: this.order.length }),
      rows: ranked.map((p) => ({
        css: p.css, name: p.name, value: String(this.totals.get(p)),
        detail: `${t('party.points', { n: this.totals.get(p) })} · ${t('party.wins', { n: this.wins.get(p) })}`, crown: this.totals.get(p) === top,
      })),
      stars: 3,
    });
  }

  quizPill(r) {
    const m = r.questions.length;
    return m ? t('quiz.need', { n: r.score(this.players[0]), need: passMark(m) }) : t('quiz.title');
  }

  onLanguage() {
    this.picker?.render();
    if (this.state === 'howto') this.renderHowTo();
    if (this.state === 'scores') this.renderScores();
    if (this.state === 'pick') this.renderPick();
  }

  resize(w, h) {
    super.resize(w, h);
    this.round?.frame();
  }

  update(dt) {
    if (this.state === 'vote') { this.picker?.update(dt); return; }
    if (this.state === 'pick') { this.updatePick(dt); return; }
    if (this.updateResults(dt)) return;
    const r = this.round;
    if (!r) return;
    const playing = this.state === 'play';
    r.update(dt, playing);
    if (this.state === 'howto') this.updateHowTo(dt);
    else if (this.state === 'scores') this.updateScores(dt);
    else if (playing && r.done) this.roundOver();
    if (this.state === 'play' || this.state === 'countdown') {
      this.game.ui.setTop(`<div class="pill">${this.quizTest ? this.quizPill(r) : this.roundName()}</div>${r.hud()}`);
    }
    this.game.ui.bar(this.players, (p) => `${this.totals.get(p)}`);
  }
}
