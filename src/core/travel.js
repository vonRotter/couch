import { clearHints } from './hints.js';
import { esc } from './ui.js';

// A game in several parts (Cook-Off's Food Tour, Paint Pilots' Sky Patrol): after a part that was won, a card with its
// result, and then the same game starts again with the next part's options. Mix into a MiniGame.

/** Stars of a part for a card's title: n gold ones out of 3. */
export const starsHtml = (n) => `<span style="color:#ffc93c">${'★'.repeat(n)}</span><span style="color:#d8d2e6">${'★'.repeat(3 - n)}</span>`;

/** The stars for a whole journey of three parts, from the stars of each. */
export const journeyStars = (all) => { const sum = all.reduce((a, b) => a + b, 0); return sum >= 8 ? 5 : sum >= 6 ? 4 : 3; };

export const Travel = {
  /** card: () => { title, stars, subtitle, footer }, called again when the language changes. */
  travelOn({ card, rows, opts }) {
    this.state = 'travel';
    clearHints(this);
    this.journey = { card, rows, opts, t: 0 };
    this.game.audio.play('fanfare');
    this.renderTravel();
  },

  renderTravel() {
    const c = this.journey.card();
    this.travelEl?.remove();
    this.travelEl = this.game.ui.results({ title: `${esc(c.title)} ${starsHtml(c.stars)}`, subtitle: esc(c.subtitle), rows: this.journey.rows, footer: `<span class="blink">${c.footer}</span>` });
  },

  updateTravel(dt) {
    const j = this.journey;
    j.t += dt;
    if (j.gone || j.t < 1.2 || !(j.t > 20 || this.players.some((p) => this.input(p)?.aPressed))) return;
    j.gone = true;
    this.travelEl.remove();
    this.travelEl = null;
    this.game.startGame(this.key, j.opts);
  },
};
