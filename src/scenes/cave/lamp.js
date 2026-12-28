import * as THREE from 'three';
import { t, addStrings } from '../../core/i18n.js';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { struggle, overcame } from '../../core/assist.js';

// Crystal Caves, what is at stake: the team's lamp has three lights. When everybody is out of hearts, one goes out (and
// half of the gems you carry are gone); when you take so long that the fairies must carry you to the door, one goes out
// too. No lights left, and the caves have won this time. Digby sells a new light in his camp, for gems that could have
// been gear. A lost run can go on from where it ended (the camp before that cave, or the Crystal Heart); the whole trip
// in one go is worth more.
// The scene (cave.js) mixes this in.

const DEPTHS_ALL = 3; // (from the way up itself)
export const LIGHTS = 3, OIL_PRICE = 30, CAMP_PURSE = 30;
const LOW = 60; // seconds before the fairies come: a warning

addStrings({
  en: {
    'cave.lightOut': 'A lamp light went out!', 'cave.lights': 'Lamp',
    'cave.rescue': 'The fairies carry you to the door. It took a lamp light.', 'cave.low': 'The lamp burns low: follow the sparkles!',
    'cave.lost': 'The lamp went out', 'cave.lostSub': '{where}. {why}', 'cave.lostTime': 'It took too long. Follow the sparkles!',
    'cave.goOn': '[A]: on from Digby\'s camp · [B]: island', 'cave.goUp': '[A]: on from the Crystal Heart · [B]: island', 'cave.anew': '[A]: try again · [B]: island',
    'cave.gear.oil': 'Lamp light', 'cave.gear.oil.d': 'One more light for the team\'s lamp', 'cave.lampFull': 'The lamp is full',
    'cave.lent': 'Digby lends you {n} gems. Choose well!',
    'cave.why.spike': 'Spikes! Look before you drop.', 'cave.why.goo': 'That was goo. Jump over it.', 'cave.why.fall': 'A long fall. A rope takes you down softly.',
    'cave.why.icicle': 'It shook before it fell. Wait, then walk.', 'cave.why.critter': 'Critters: land on top of them.', 'cave.why.pea': 'Peas fly straight. Jump over them.',
    'cave.why.ball': 'It rolled right at you. Jump!', 'cave.why.rock': 'Dust shows where a rock will fall.', 'cave.why.tide': 'The goo caught up. Climb first, gems later.',
  },
  no: {
    'cave.lightOut': 'Et lys i lykta sluknet!', 'cave.lights': 'Lykt',
    'cave.rescue': 'Feene bærer dere til døra. Det kostet et lys i lykta.', 'cave.low': 'Lykta brenner lavt: følg glitteret!',
    'cave.lost': 'Lykta sluknet', 'cave.lostSub': '{where}. {why}', 'cave.lostTime': 'Det tok for lang tid. Følg glitteret!',
    'cave.goOn': '[A]: videre fra leiren til Digby · [B]: øya', 'cave.goUp': '[A]: videre fra Krystallhjertet · [B]: øya', 'cave.anew': '[A]: prøv igjen · [B]: øya',
    'cave.gear.oil': 'Lys til lykta', 'cave.gear.oil.d': 'Ett lys til i lagets lykt', 'cave.lampFull': 'Lykta er full',
    'cave.lent': 'Digby låner dere {n} edelsteiner. Velg godt!',
    'cave.why.spike': 'Pigger! Se før du hopper ned.', 'cave.why.goo': 'Det var slim. Hopp over det.', 'cave.why.fall': 'Et langt fall. Et tau tar deg mykt ned.',
    'cave.why.icicle': 'Den ristet før den falt. Vent, og gå så.', 'cave.why.critter': 'Kryp: land oppå dem.', 'cave.why.pea': 'Erter flyr rett fram. Hopp over dem.',
    'cave.why.ball': 'Den rullet rett mot deg. Hopp!', 'cave.why.rock': 'Støv viser hvor steinen faller.', 'cave.why.tide': 'Slimet tok dere igjen. Klatre først, edelsteiner etterpå.',
  },
});

const lampSvg = (on) => `<svg viewBox="0 0 12 14" style="width:1.05em;height:1.2em;vertical-align:-0.2em;margin-left:0.12em"><path d="M4 1.6h4M6 .5v1.6" stroke="#6b4a2e" stroke-width="1.2" fill="none"/><rect x="2.2" y="2.6" width="7.6" height="8.6" rx="2.4" fill="${on ? '#ffe9a8' : '#cfc8dc'}" stroke="#6b4a2e" stroke-width="1.1"/>${on ? '<path d="M6 4.2c1.5 1.7 2 2.6 2 3.6a2 2 0 0 1-4 0c0-1 .5-1.9 2-3.6z" fill="#ff8a2b"/>' : ''}<rect x="1.6" y="11" width="8.8" height="1.9" rx=".8" fill="#6b4a2e"/></svg>`;

/** The lamp light on Digby's table. */
export function makeOil() {
  const g = new THREE.Group(), brown = toon(0x6b4a2e);
  const add = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; g.add(m); return m; };
  add(sharedGeo('cl-foot', () => new THREE.CylinderGeometry(0.2, 0.24, 0.09, 16)), brown, -0.27);
  add(sharedGeo('cl-glass', () => new THREE.CylinderGeometry(0.17, 0.19, 0.36, 16)), toon(0xffe9a8, { transparent: true, opacity: 0.5 }), -0.05);
  add(sharedGeo('cl-top', () => new THREE.ConeGeometry(0.23, 0.15, 16)), brown, 0.2);
  add(sharedGeo('cl-ring', () => new THREE.TorusGeometry(0.075, 0.022, 6, 16)), brown, 0.33);
  const f = add(sharedGeo('cl-flame', () => new THREE.SphereGeometry(0.095, 12, 10)), basic(0xff9a2b), -0.08);
  f.scale.y = 1.45;
  return g;
}

export const CaveLamp = {
  /** A hit, and what it was (the loss says so). */
  hurtBy(e, why, ...args) {
    const hit = this.hurt(e, ...args);
    if (hit) this.lastWhy = why;
    return hit;
  },

  why() { return t(`cave.why.${this.lastWhy || 'spike'}`); },

  /** One light less. True when it was the last one (the run is over). */
  lightOut(time = false) {
    this.lights--;
    this.lampPuff = 1;
    const lead = this.players[0];
    if (this.lights > 0) { if (!this.campaign) struggle(this, lead, 'timing', `cave.${this.depth}`, { at: { assist: 2, speed: 3, skip: 99, gap: 1 } }); return false; }
    this.loseRun(time);
    return true;
  },

  loseRun(time) {
    if (this.state === 'results') return;
    this.lost = true;
    this.nextFrom = this.kind === 'escape' ? DEPTHS_ALL : this.depth;
    const where = this.kind === 'escape' ? t('cave.escape') : t(this.theme.name);
    this.finish({
      title: t('cave.lost'),
      subtitle: t('cave.lostSub', { where, why: time ? t('cave.lostTime') : this.why() }),
      rows: this.resultRows(),
      stars: 0, won: false,
      action: t(this.nextFrom === DEPTHS_ALL ? 'cave.goUp' : this.nextFrom ? 'cave.goOn' : 'cave.anew'),
    });
  },

  resultRows() {
    const ranked = [...this.ents].sort((a, b) => b.gems - a.gems);
    return ranked.map((e, i) => ({
      css: e.p.css, name: e.p.name, value: t('cave.gems', { n: e.gems }),
      detail: t('cave.ropesUsed', { n: e.ropesUsed }) + (e.pups ? ` · ${e.pups === 1 ? t('cave.pup1') : t('cave.pupN', { n: e.pups })}` : '') + (e.ghosts ? ` · ${t('cave.ghosted', { n: e.ghosts })}` : ''),
      crown: i === 0 && e.gems > 0,
    }));
  },

  /** After a lost run: [A] goes on from the camp before that cave (or anew), [B] back to the island. */
  updateLost(dt) {
    this.resultsDelay -= dt;
    if (this.resultsDelay > 0) return;
    const inputs = this.players.map((p) => this.input(p)).filter(Boolean);
    if (inputs.some((d) => d.aPressed)) {
      this.state = 'leaving';
      const Scene = this.constructor, from = this.nextFrom;
      this.game.transition(() => new Scene(this.game, { key: this.key, retry: true, ...(from ? { from } : {}) }));
    } else if (inputs.some((d) => d.bPressed)) { this.state = 'leaving'; this.game.goHub(this.key); }
  },

  /** Too long in one cave: a warning, then the fairies, for a light. */
  updateLateness() {
    if (!this.lowTold && this.depthTime > this.rescueTime - LOW) { this.lowTold = true; this.game.ui.toast(t('cave.low'), 2600); this.game.audio.play('beep'); }
    if (this.rescueOn || this.depthTime <= this.rescueTime) return;
    this.rescueOn = true;
    if (this.lightOut(true)) return;
    this.game.ui.toast(t('cave.rescue'), 2600);
    this.gatherToExit();
  },

  lampHtml() { return `<div class="pill">${Array.from({ length: LIGHTS }, (_, k) => lampSvg(k < this.lights)).join('')}</div>`; },

  /** A light bought from Digby. */
  buyLight(e) {
    if (this.lights >= LIGHTS || e.purse < OIL_PRICE) { this.game.audio.play('bump'); e.ch.squash(0.8); return false; }
    e.purse -= OIL_PRICE;
    this.lights++;
    e.ch.squash(1.35);
    this.game.audio.play('star');
    this.confetti.burst(new THREE.Vector3(e.body.x, e.body.y + 1.2, 0.4), 0, { count: 22, speed: 5, colors: [0xff9a2b, 0xffe9a8, COLORS.white] });
    this.game.ui.toast(t('cave.gear.oil.d'), 1800);
    return true;
  },

  passportStats() { return { proper: this.depthsDone > (this.startDepth || 0) || !this.lost, stars: this.lost ? 0 : this.startDepth ? 1 : 3 }; },
  runDone() { for (let d = 0; d < 3; d++) overcame(this, `cave.${d}`); },
};
