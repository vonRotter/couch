import * as THREE from 'three';
import { VotePicker } from '../../core/vote.js';
import { shuffle } from '../../core/edu.js';
import { addStrings, t } from '../../core/i18n.js';

// Pillow Keep in free play: dares, and a keep that can win.
// At the stairs the team votes on what the next floor is like. A dare makes it harder in its own way, and whoever
// gets through it keeps its reward for the rest of the run; "A calm night" is always there and gives nothing.
// And if everybody naps at the same time, the keep has won that round: you wake where the floor began, with half
// of your coins gone (the floor itself stays as it is).

addStrings({
  en: {
    'dare.next': 'What waits on the next floor?',
    'dare.calm': 'A calm night', 'dare.calm.n': 'As it is. No reward',
    'dare.dark': 'Lights out', 'dare.dark.n': 'Only your lanterns shine. Reward: warm pajamas (room for more yawns)',
    'dare.crowd': 'Sleepover', 'dare.crowd.n': 'Twice as many grumbles. Reward: a firmer pillow (stronger hits)',
    'dare.tough': 'Thick pajamas', 'dare.tough.n': 'Grumbles take more. Reward: gear in every chest there',
    'dare.bell': 'The bedtime bell', 'dare.bell.n': 'Reach the stairs in time. Reward: quick slippers',
    'dare.quake': 'Pillow fall', 'dare.quake.n': 'Pillows drop from the ceiling. Reward: cocoa (specials come sooner)',
    'dare.won': 'Dare done: {r}', 'dare.late': 'The bell rang. No reward this time',
    'dare.got.dark': 'warm pajamas', 'dare.got.crowd': 'a firmer pillow', 'dare.got.tough': 'full chests', 'dare.got.bell': 'quick slippers', 'dare.got.quake': 'cocoa',
    'dare.out': 'Everybody fell asleep!', 'dare.outSub': 'Back to where the floor began. Half of your coins are gone', 'dare.count': '{n} dares',
  },
  no: {
    'dare.next': 'Hva venter i neste etasje?',
    'dare.calm': 'En rolig natt', 'dare.calm.n': 'Som den er. Ingen premie',
    'dare.dark': 'Lyset av', 'dare.dark.n': 'Bare lyktene deres lyser. Premie: varm pysjamas (plass til flere gjesp)',
    'dare.crowd': 'Overnatting', 'dare.crowd.n': 'Dobbelt så mange grumlinger. Premie: en fastere pute (hardere slag)',
    'dare.tough': 'Tykk pysjamas', 'dare.tough.n': 'Grumlingene tåler mer. Premie: utstyr i alle kistene der',
    'dare.bell': 'Leggeklokka', 'dare.bell.n': 'Nå trappa i tide. Premie: kjappe tøfler',
    'dare.quake': 'Puteras', 'dare.quake.n': 'Puter faller fra taket. Premie: kakao (spesialen kommer oftere)',
    'dare.won': 'Utfordringen er klart: {r}', 'dare.late': 'Klokka ringte. Ingen premie denne gangen',
    'dare.got.dark': 'varm pysjamas', 'dare.got.crowd': 'en fastere pute', 'dare.got.tough': 'fulle kister', 'dare.got.bell': 'kjappe tøfler', 'dare.got.quake': 'kakao',
    'dare.out': 'Alle sovnet!', 'dare.outSub': 'Tilbake til der etasjen begynte. Halvparten av myntene er borte', 'dare.count': '{n} utfordringer',
  },
});

export const DARES = ['dark', 'crowd', 'tough', 'bell', 'quake'];
/** What a won dare adds to everybody's stats from then on. */
const BOON = { dark: (s) => { s.maxYawn += 0.3; }, crowd: (s) => { s.dmg *= 1.18; }, tough: () => {}, bell: (s) => { s.speed = Math.min(1.45, s.speed + 0.1); }, quake: (s) => { s.cdr = Math.min(0.6, s.cdr + 0.2); } };
const BELL = [0, 170, 150, 210, 190]; // seconds for floors 2 to 5

export const DareMixin = {
  setupDares() {
    this.free = !this.campaign;
    this.dare = null;
    this.boons = [];
    this.outs = 0;
    this.sunFull = this.sun.intensity;
    this.hemi = this.scene.children.find((o) => o.isHemisphereLight);
    this.hemiFull = this.hemi.intensity;
  },

  /** The vote on the stairs: two dares not tried yet, and a calm night. Then `go`. */
  askDare(go) {
    const open = shuffle(DARES.filter((d) => !this.boons.includes(d) && d !== this.dare));
    const two = (open.length > 1 ? open : shuffle([...DARES])).slice(0, 2), pick = [...two, 'calm'];
    this.picker = new VotePicker(this, {
      title: () => t('keep.floorTitle', { n: this.floorIndex + 2 }),
      vote: { question: () => t('dare.next'), def: two[0], options: pick.map((k) => ({ value: k, label: () => t(`dare.${k}`), note: () => t(`dare.${k}.n`) })) },
      onDone: (v) => { this.picker = null; this.dare = v === 'calm' ? null : v; go(); },
    });
  },

  /** A floor is done: a dare gives its reward (the bell only if you were in time). */
  payDare() {
    const d = this.dare;
    if (!d) return;
    this.dareDone = (this.dareDone || 0) + (d === 'bell' && this.bellT <= 0 ? 0 : 1);
    if (d === 'bell' && this.bellT <= 0) { this.game.ui.toast(t('dare.late'), 2400); return; }
    if (!this.boons.includes(d)) this.boons.push(d);
    for (const e of this.ents) this.recomputeStats(e);
    this.game.ui.toast(t('dare.won', { r: t(`dare.got.${d}`) }), 2600);
    this.game.audio.play('star');
  },

  boonStats(s) { for (const b of this.boons || []) BOON[b](s); },

  /** What the dare changes while a floor is being built. */
  dareFloor() {
    if (!this.free) return;
    const dark = this.dare === 'dark';
    this.hemi.intensity = dark ? 0.16 : this.hemiFull;
    this.sun.intensity = dark ? 0.1 : this.sunFull;
    if (dark) { this.scene.background?.dispose?.(); this.scene.background = new THREE.Color(0x0d0a1c); }
    this.bellT = this.dare === 'bell' ? BELL[this.floorIndex] : 0;
    this.quakeT = 4;
  },
  /** Free play is livelier than the story: bigger packs, quicker grumbles, and their yawns weigh more floor by floor. */
  packSize(n) { return this.free ? Math.ceil(n * (this.dare === 'crowd' ? 2.2 : 1.4)) : n; },
  foePace(s) { return this.free ? s * (1.12 + 0.03 * this.floorIndex) * (this.dare === 'dark' ? 1.15 : 1) : s; },
  foeYawn(n) { return this.free ? n * (1.15 + 0.1 * this.floorIndex) : n; },

  /** The four lamps follow the players in the dark. */
  darkLamps() {
    if (this.dare !== 'dark') return false;
    this.lamps.forEach((pl, i) => { const e = this.ents[i]; pl.intensity = e ? 6 + 10 / this.ents.length : 0; pl.distance = 14; if (e) pl.position.set(e.x, 3.3, e.z + 0.6); });
    return true;
  },

  updateDare(dt, active) {
    if (!this.free || !active) return;
    if (this.dare === 'bell' && this.bellT > 0) {
      const was = Math.ceil(this.bellT);
      this.bellT -= dt;
      if (this.bellT <= 0) { this.game.ui.toast(t('dare.late'), 2400); this.game.audio.play('dizzy'); } else if (this.bellT < 10 && Math.ceil(this.bellT) < was) this.game.audio.play('beep');
    }
    if (this.dare === 'quake' && !this.boss?.awake) {
      this.quakeT -= dt;
      if (this.quakeT <= 0) {
        this.quakeT = 1.7 + Math.random() * 1.2;
        const e = this.ents[Math.floor(Math.random() * this.ents.length)];
        for (let i = 0; i < 3 + this.floorIndex; i++) { const x = e.x + e.vx * 0.7 + (i ? (Math.random() - 0.5) * 8 : 0), z = e.z + e.vz * 0.7 + (i ? (Math.random() - 0.5) * 7 : 0); if (this.walkableAt(x, z)) this.hazards.add({ shape: 'circle', x, z, r: 1.25, drop: true, warn: 1.15 + i * 0.12, yawn: 0.3 }); }
      }
    }
    if (this.ents.every((e) => e.state === 'nap')) this.allAsleep();
  },

  /** Everybody naps: the round is lost. */
  allAsleep() {
    this.outs++;
    this.moving = true;
    this.game.audio.play('dizzy');
    this.game.ui.banner(t('dare.out'), t('dare.outSub'), 2600);
    this.later(1.7, () => {
      this.game.ui.wipe();
      this.later(0.45, () => {
        const map = this.floorDef.map, starts = [];
        for (let r = 0; r < this.H; r++) for (let c = 0; c < this.W; c++) if (map[r][c] === 'S') starts.push([c, r]);
        this.ents.forEach((e, i) => {
          const [c, r] = starts[i % starts.length];
          e.x = this.cx(c) + (i >= starts.length ? 0.55 : 0); e.z = this.cz(r) + (i >= starts.length ? 0.55 : 0);
          e.vx = e.vz = 0; e.state = 'walk'; e.yawn = 0; e.inv = 2.5; e.calm = 0;
          e.coins = Math.ceil(e.coins / 2);
        });
        // whoever stands at the start by now is sent off, and the hunt is over for a moment
        for (const g of this.grumbles) { const d = Math.hypot(g.x - this.ents[0].x, g.z - this.ents[0].z); if (d < 9 && g.state === 'walk') { g.state = 'dizzy'; g.t = 3; } }
        this.hazards.clear();
        this.updateFlow();
        this.updateCamera(0, true);
        this.later(0.5, () => { this.moving = false; });
      });
    });
  },

  dareHud() {
    if (!this.dare) return '';
    const s = Math.max(0, Math.ceil(this.bellT));
    return `<div class="pill" style="color:#8a45e0"><b>${t(`dare.${this.dare}`)}</b>${this.dare === 'bell' ? ` ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : ''}</div>`;
  },
};
