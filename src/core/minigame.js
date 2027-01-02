import { BaseScene } from './scene.js';
import { PLAYER_COLORS, COLORS } from './palette.js';
import { t } from './i18n.js';
import { clearHints } from './hints.js';
import { say } from './voice.js';
import { recordSchool } from './edu.js';
import { report as passportReport } from './passport.js';

/** Shared flow for every game: intro -> countdown -> play -> results -> back to the couch. */
export class MiniGame extends BaseScene {
  constructor(game, opts = {}) {
    super(game);
    this.key = opts.key;
    // Story campaign stage (scenes/story.js): the game skips its votes/pickers via opts and
    // reports campaignStats() when it finishes.
    this.campaign = !!opts.campaign;
    // Started from the school house on a profile's island: the school game id (progress saved per profile).
    this.schoolId = opts.school || null;
    this.state = 'intro';
    this.resultsDelay = 0;
    // Retry from the pause menu: a quick title and countdown, so a retry is instant (main.js passes retry)
    this.quickStart = !!opts.retry;
  }

  /** Game speed ("Help me play", main.js) slows every game's time; menus and banners keep real time. */
  get speedable() { return true; }

  async intro(title, sub) {
    this.state = 'intro';
    if (!this.quickStart) say(`${title}. ${sub || ''}`, 'narrator');
    await this.game.ui.banner(title, sub, this.quickStart ? 700 : 2300);
    if (this.game.current !== this) return;
    await this.game.ui.countdown(this.game.audio, this.quickStart ? 300 : 600);
    if (this.game.current !== this) return;
    this.state = 'play';
    this.game.input.clearLatches?.(); // hold to toggle: taps in votes and pickers do not leave a hold on
    this.playStart = this.time;
    this.onStart?.();
  }

  finish({ title, subtitle, rows, stars = 2, action = t('footer.continue'), won = true }) {
    if (this.state === 'results') return;
    this.state = 'results';
    clearHints(this);
    this.resultsDelay = 1.6;
    this.wonIt = won; // the players won, or played a match against each other to its end (a lost cup, cave or siege: false)
    this.playTime = this.time - (this.playStart ?? 0);
    if (this.campaign) this.game.reportStage?.(this);
    if (this.schoolId && this.game.solo) recordSchool(this.game.roster, this.schoolId, this.schoolScore?.() ?? parseInt(rows[0]?.value, 10));
    this.game.roster.addStars(stars);
    this.game.night?.report(this, rows); // a game night: who came where (scenes/night/series.js)
    this.game.coopFinished?.(this); // the couch: gifts on the children's own islands (main.js)
    // the genre passport (core/passport.js): a finished game counts as played properly (passportStats() can say
    // more: a level cleared or not, falls, stars...); school games count as the School House
    passportReport(this, 'finish', { key: this.schoolId && this.game.solo ? 'school' : this.key, n: this.players.length, ...(this.passportStats?.() || {}) });
    this.game.audio.playMusic('results');
    this.game.audio.play('fanfare');
    this.game.ui.setTop('');
    say(`${title}. ${subtitle || ''}`, 'narrator'); // read aloud (accessibility audit): how it went
    this.game.ui.results({
      title,
      subtitle,
      rows,
      footer: `${stars ? `<span class="star-icon"></span> ${t('footer.stars', { n: stars })} · ` : ''}<span class="blink">${action}</span>`,
    });
    if (stars) this.celebrate();
  }

  celebrate() {
    const colors = PLAYER_COLORS.map((c) => c.hex).concat(COLORS.gold);
    this.confettiOrigin = this.confettiOrigin || this.camera.position.clone().setZ(0);
    for (let i = 0; i < 4; i++) {
      this.later(i * 0.35, () => {
        const o = this.confettiOrigin.clone();
        o.x += (Math.random() - 0.5) * 16;
        o.y += 4;
        this.confetti.burst(o, 0, { count: 50, speed: 9, up: 4, colors, life: 2, gravity: -6, size: 0.22 });
      });
    }
  }

  /** Options for restarting this exact game from the pause menu. */
  retryOptions() {
    return { key: this.key, ...(this.schoolId ? { school: this.schoolId } : {}) };
  }

  /** Call from update(); returns true while the results screen is up. */
  updateResults(dt) {
    if (this.state !== 'results') return false;
    this.resultsDelay -= dt;
    if (this.resultsDelay <= 0 && this.game.input.anyAPressed(this.players.map((p) => p.deviceId))) {
      this.game.goHub(this.key);
    }
    return true;
  }
}
