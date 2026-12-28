import { BaseScene } from './scene.js';
import { PLAYER_COLORS, COLORS } from './palette.js';
import { t } from './i18n.js';
import { say } from './voice.js';

/** Shared flow of a game: intro -> countdown -> play -> results -> back to the title. */
export class MiniGame extends BaseScene {
  constructor(game, opts = {}) {
    super(game);
    this.key = opts.key;
    this.state = 'intro';
    this.resultsDelay = 0;
    // Retry from the pause menu: a quick title and countdown, so a retry is instant
    this.quickStart = !!opts.retry;
  }

  /** Game speed ("Help me play", shell.js) slows the game's time; menus and banners keep real time. */
  get speedable() { return true; }

  async intro(title, sub) {
    this.state = 'intro';
    if (!this.quickStart) say(`${title}. ${sub || ''}`, 'narrator');
    await this.game.ui.banner(title, sub, this.quickStart ? 700 : 2300);
    if (this.game.current !== this) return;
    await this.game.ui.countdown(this.game.audio, this.quickStart ? 300 : 600);
    if (this.game.current !== this) return;
    this.state = 'play';
    this.game.input.clearLatches?.(); // hold to toggle: taps in menus do not leave a hold on
    this.playStart = this.time;
    this.onStart?.();
  }

  finish({ title, subtitle, rows, action = t('footer.continue'), won = true }) {
    if (this.state === 'results') return;
    this.state = 'results';
    this.resultsDelay = 1.6;
    this.wonIt = won;
    this.playTime = this.time - (this.playStart ?? 0);
    this.game.audio.playMusic('results');
    this.game.audio.play('fanfare');
    this.game.ui.setTop('');
    say(`${title}. ${subtitle || ''}`, 'narrator');
    this.game.ui.results({ title, subtitle, rows, footer: `<span class="blink">${action}</span>` });
    if (won) this.celebrate();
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
    return { key: this.key };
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
