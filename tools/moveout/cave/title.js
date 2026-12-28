import { CaveScene } from './cave.js';
import { t, tFor, addStrings } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { say } from '../core/voice.js';
import { caveSave } from './cavesave.js';

// The title: Digby's camp by lamplight, with the explorer waiting in it, and what there is to choose. On from the last
// camp reached, a new trip, and (after the first win) how hard the caves are.

addStrings({
  en: {
    'cave.t.sub': 'Three caves down, and the Crystal Heart at the bottom', 'cave.t.new': 'A new trip', 'cave.t.go': 'On from Digby\'s camp', 'cave.t.up': 'On from the Crystal Heart',
    'cave.t.at': '{where}, level {n}', 'cave.t.level': 'Level', 'cave.t.hint': 'Stick: choose · [A]: go', 'cave.t.wins': 'Out with the Heart {n}×',
    'cave.t.best': 'Most gems: {n}', 'cave.t.time': 'Fastest: {t}', 'cave.t.pups': 'Puppies: {n}',
    'cave.lv.1': 'As the caves are', 'cave.lv.2': 'More critters, spikes, and falling rocks', 'cave.lv.3': '... and the lamp has only two lights', 'cave.lv.4': '... and it burns down faster', 'cave.lv.5': '... and the goo is quicker than you think',
  },
  no: {
    'cave.t.sub': 'Tre grotter ned, og Krystallhjertet på bunnen', 'cave.t.new': 'En ny tur', 'cave.t.go': 'Videre fra leiren til Digby', 'cave.t.up': 'Videre fra Krystallhjertet',
    'cave.t.at': '{where}, nivå {n}', 'cave.t.level': 'Nivå', 'cave.t.hint': 'Spaken: velg · [A]: gå', 'cave.t.wins': 'Ute med hjertet {n}×',
    'cave.t.best': 'Flest edelsteiner: {n}', 'cave.t.time': 'Raskest: {t}', 'cave.t.pups': 'Valper: {n}',
    'cave.lv.1': 'Grottene slik de er', 'cave.lv.2': 'Flere kryp, pigger og fallende steiner', 'cave.lv.3': '... og lykta har bare to lys', 'cave.lv.4': '... og den brenner fortere ned', 'cave.lv.5': '... og slimet er raskere enn du tror',
  },
});

const CSS = `
.panel.cave-title { position: absolute; left: 5vw; top: 50%; transform: translateY(-50%); width: min(480px, 40vw); text-align: left; padding: 26px 30px; }
.cave-title .logo { font-size: calc(clamp(30px, 3.6vw, 58px) * var(--ts, 1)); font-weight: 700; color: #7b4fd0; line-height: 1; }
.cave-title .sub { font-weight: 600; opacity: 0.75; margin: 8px 0 16px; font-size: calc(clamp(14px, 1.3vw, 20px) * var(--ts, 1)); }
.cave-title .row { display: flex; justify-content: space-between; gap: 14px; padding: 9px 16px; border-radius: 14px; font-weight: 700; font-size: calc(clamp(17px, 1.7vw, 27px) * var(--ts, 1)); }
.cave-title .row small { display: block; font-weight: 600; opacity: 0.7; font-size: 0.68em; }
.cave-title .row.on { background: #ffd23f; box-shadow: 0 3px 0 #d9a800; }
.cave-title .best { margin-top: 14px; font-weight: 600; opacity: 0.8; font-size: calc(clamp(13px, 1.15vw, 18px) * var(--ts, 1)); }
.cave-title .foot { margin-top: 12px; opacity: 0.7; font-size: calc(clamp(13px, 1.1vw, 17px) * var(--ts, 1)); }`;

export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class CaveTitle extends CaveScene {
  constructor(game, opts = {}) {
    super(game, { ...opts, from: 1, seed: opts.seed ?? 7 });
    if (!document.getElementById('cave-title-css')) document.head.appendChild(Object.assign(document.createElement('style'), { id: 'cave-title-css', textContent: CSS }));
    this.state = 'title';
    this.S = caveSave(game.roster);
    this.level = this.S.from ? this.S.fromLevel : this.S.open;
    this.index = 0;
    this.ents[0].body.x = 15.5;
    this.ents[0].facing = -1;
    this.clearTags(); // (nothing is for sale from here)
    this.panel = game.ui.panel('', 'panel cave-title');
    this.draw();
    say(`${t('game.cave')}. ${t('cave.t.sub')}.`, 'narrator');
  }

  begin() {} // (no intro: this is the title)
  noteDepth() {}
  tutorialActive() { return false; }

  items() { return [...(this.S.from ? ['go'] : []), 'new', ...(this.S.open > 1 ? ['level'] : [])]; }

  draw() {
    const S = this.S, where = S.from ? t(S.from > 2 ? 'cave.escape' : `cave.d${S.from}`) : '';
    const row = {
      go: () => `<span>${esc(t(S.from > 2 ? 'cave.t.up' : 'cave.t.go'))}<small>${esc(t('cave.t.at', { where, n: S.fromLevel }))}</small></span>`,
      new: () => `<span>${esc(t('cave.t.new'))}</span>`,
      level: () => `<span>${esc(t('cave.t.level'))}<small>${esc(t(`cave.lv.${this.level}`))}</small></span><span>◀ ${this.level} ▶</span>`,
    };
    const best = [S.wins && t('cave.t.wins', { n: S.wins }), S.gems && t('cave.t.best', { n: S.gems }), S.time && t('cave.t.time', { t: clock(S.time) }), S.pups && t('cave.t.pups', { n: S.pups })].filter(Boolean);
    this.panel.innerHTML = `<div class="logo">${esc(t('game.cave'))}</div><div class="sub">${esc(t('cave.t.sub'))}</div>
      ${this.items().map((k, i) => `<div class="row ${i === this.index ? 'on' : ''}">${row[k]()}</div>`).join('')}
      ${best.length ? `<div class="best">${best.map(esc).join(' · ')}</div>` : ''}<div class="foot">${esc(tFor(this.players[0], 'cave.t.hint'))}</div>`;
  }

  onLanguage() { this.draw(); }
  onDevice() { this.draw(); }

  choose(k) {
    if (k === 'level') { this.level = (this.level % this.S.open) + 1; this.draw(); return; }
    this.state = 'leaving';
    this.game.audio.play('star');
    const from = k === 'go' ? this.S.from : 0, level = k === 'go' ? this.S.fromLevel : this.level;
    this.game.transition(() => new CaveScene(this.game, { key: this.key, level, ...(from ? { from } : {}) }));
  }

  updateCamera(dt, snap = false) {
    super.updateCamera(dt, snap);
    const w = window.innerWidth, h = window.innerHeight;
    this.camera.setViewOffset(w, h, -w * 0.2, 0, w, h); // (the panel is on the left)
  }

  update(dt) {
    if (this.state !== 'title') return;
    this.animateWorld(dt);
    const e = this.ents[0];
    e.ch.faceSide(e.facing);
    e.ch.group.position.set(e.body.x, e.body.y, 0);
    e.ch.update(dt, { moving: false, grounded: true, vy: 0 });
    this.updateCamera(dt);
    const d = this.input(this.players[0]), n = this.items().length;
    if (!d) return;
    if (d.stepY) { this.index = (this.index - d.stepY + n) % n; this.game.audio.play('select'); this.draw(); }
    const k = this.items()[this.index];
    if (d.stepX && k === 'level') { this.level = ((this.level - 1 + d.stepX + this.S.open) % this.S.open) + 1; this.game.audio.play('select'); this.draw(); }
    if (d.aPressed || d.okPressed) this.choose(k);
  }
}
