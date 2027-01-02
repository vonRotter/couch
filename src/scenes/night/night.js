import * as THREE from 'three';
import { BaseScene } from '../../core/scene.js';
import { PLAYER_COLORS, symHtml } from '../../core/palette.js';
import { MAX_PLAYERS } from '../../core/roster.js';
import { JoinPicker, listProfiles, getProfile } from '../../core/profiles.js';
import { t, tFor } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { say } from '../../core/voice.js';
import { calmOn } from '../../core/assist.js';
import { today } from '../../core/coop.js';
import { ROUNDS } from '../party.js';
import { Build, picture, lit } from '../room/build.js';
import { shell, furniture, cat, lamps } from '../room/furniture.js';
import { Child } from '../room/child.js';
import { hatLift, lookOf, CUTS } from '../room/look.js';
import { Series, LENGTHS } from './series.js';
import { makeBox, cardName, paperCrown } from './boxes.js';
import { champion, crownNight } from './champions.js';
import './strings.js';
import './what.js';

// Playing together: the couch in the living room, in the evening, seen from the television. Everybody who presses a button
// sits down, and then: a game night (series.js: a row of games, last place chooses the next one from three boxes on the
// table, and the Cake Dash decides who gets the paper crown), just one game from the shelf, or the story.
//
// Every game started here comes back here (Game.goHub). The night itself lives in game.night while the games are on.

const COUCH = { x: -8.5, y: 0.82, z: 1.35 }, TABLE = { x: -6.35, z: 1.35, top: 0.5 };
const SHELF = [
  ['rivals', ['kart', 'football', 'hockey', 'brawl', 'spacefall', 'snowball', 'paint', 'golf', 'slalom', 'runner', 'space', 'splash', 'dogfight', 'hideseek', 'duckhunt', 'castle']],
  ['coop', ['platformer', 'cook', 'bubble', 'portal', 'keep', 'cave', 'guides']],
  ['learn', ['learnmix', 'spelling', 'math']],
  ['small', [...ROUNDS.map((q) => q.key), 'finale']],
];

const CSS = `
.nt { position: absolute; left: 50%; bottom: 2.6vh; transform: translateX(-50%); width: max-content; max-width: 96vw; text-align: center; color: #fff4e0; }
.nt-head { font-weight: 700; font-size: clamp(22px, 2.9vw, 46px); text-shadow: 0 3px 0 rgba(30,16,10,.6), 0 0 18px rgba(30,16,10,.7); line-height: 1.1; }
.nt-sub { font-weight: 600; font-size: clamp(15px, 1.6vw, 25px); color: #ffd68a; text-shadow: 0 2px 0 rgba(30,16,10,.7), 0 0 12px rgba(30,16,10,.8); margin-top: 2px; }
.nt-row { display: flex; gap: 14px; justify-content: center; margin: 10px 0 8px; flex-wrap: wrap; }
.nt-opt { background: rgba(58,36,24,.92); border: 4px solid rgba(255,244,224,.18); border-radius: 22px; padding: 9px 20px 10px; min-width: clamp(130px, 13vw, 215px); font-weight: 700; font-size: clamp(17px, 1.75vw, 28px); pointer-events: auto; cursor: pointer; }
.nt-opt small { display: block; font-weight: 600; font-size: .64em; color: #ffe2ae; white-space: normal; }
.nt-opt.on { background: #ffe6cf; color: #3a2418; border-color: #ff9a3d; transform: translateY(-4px); box-shadow: 0 6px 0 rgba(30,16,10,.4); }
.nt-opt.on small { color: #b5493a; }
.nt-hint { display: inline-block; background: rgba(58,36,24,.82); border-radius: 999px; padding: 4px 18px; font-weight: 600; font-size: clamp(13px, 1.25vw, 20px); }
.nt-chip { background: rgba(255,250,240,.96); color: #3a2418; border-radius: 18px; border-left: 9px solid var(--c); padding: 5px 16px 6px 12px; text-align: left; font-weight: 700; font-size: clamp(16px, 1.6vw, 26px); }
.nt-chip b { font-size: 1.25em; margin-left: 10px; }
.nt-chip i { font-style: normal; color: #2f8f4a; margin-left: 8px; }
.nt-chip small { display: block; font-size: .62em; font-weight: 600; color: #8a6a52; }
.nt-tag { position: absolute; left: 0; top: 0; background: var(--c); color: #fff; border-radius: 999px; padding: 2px 13px 3px; font-weight: 700; font-size: clamp(14px, 1.4vw, 23px); text-shadow: 0 1px 2px rgba(0,0,0,.5); white-space: nowrap; }
.nt-tag.up { outline: 4px solid #ffe08a; }
.panel.nt-shelf { background: #fff6e6; width: min(1180px, 95vw); box-sizing: border-box; }
.nt-shelf .results-title { color: #b5493a; -webkit-text-stroke: 0; font-size: clamp(24px, 3vw, 46px); }
.nt-shelf h3 { margin: 8px 0 4px; font-size: clamp(14px, 1.4vw, 22px); color: #8a6a52; text-align: left; }
.nt-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5px; }
.nt-grid div { border: 3px solid #ecd6b4; border-radius: 14px; padding: 4px 8px; font-weight: 700; font-size: clamp(14px, 1.4vw, 22px); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: auto; cursor: pointer; }
.nt-what { text-align: center; font-weight: 600; margin-top: 8px; color: #b5493a; font-size: clamp(15px, 1.5vw, 24px); }
.nt-grid div.on { border-color: #d86a5c; background: #ffe6cf; }
.a11y-text .nt, .a11y-text .nt-tag { zoom: var(--ts); }
`;
function style() {
  if (document.getElementById('nt-style')) return;
  const el = document.createElement('style');
  el.id = 'nt-style'; el.textContent = CSS;
  document.head.appendChild(el);
}
const onShelf = SHELF.flatMap(([id, list]) => list.map((key) => (id === 'small' ? { key: 'party', round: key, opts: { rounds: [key] } } : { key })));
const COLS = 5;
const _v = new THREE.Vector3(), _w = new THREE.Vector3();

export class NightScene extends BaseScene {
  constructor(game, { joinDevice = null, fromGame = null } = {}) {
    super(game);
    style();
    this.key = null;
    this.ownMenu = true; // Esc / Start: a menu of our own
    this.tapHoldButtons = ['b'];
    this.tapHoldHint = false;
    this.seats = new Map(); // player -> { child, tag, at, hold, cheer }
    this.build();
    this.el = document.createElement('div');
    this.el.className = 'nt';
    game.ui.labels.appendChild(this.el);
    this.el.addEventListener('pointerdown', (e) => this.click(e));
    this.onBox = (e) => this.clickBox(e);
    game.renderer.domElement.addEventListener('pointerdown', this.onBox);
    this.joinTray = game.ui.label('join-tray');
    this.pickers = new Map();
    for (const p of this.players) this.sit(p);
    this.place(1);
    game.audio.playMusic('room.evening');
    this.camAt = new THREE.Vector3(); this.camTo = new THREE.Vector3();
    this.index = 0;
    this.shelfAt = Math.max(0, onShelf.findIndex((c) => c.key === fromGame));
    const d = joinDevice && game.input.get(joinDevice);
    if (d && !this.players.length) this.ask(d);
    this.arrive();
    this.look(1);
  }

  get night() { return this.game.night; }
  set night(n) { this.game.night = n; }

  // ---------- the room ----------

  build() {
    const s = this.scene;
    s.background = new THREE.Color(0x1c1214);
    const F = furniture(), b = new Build();
    this.lamps = lamps();
    this.cat = cat();
    this.cat.position.set(-6.9, 0.03, 4.0); this.cat.rotation.y = 0.6;
    // the table, with a bowl of popcorn and a cup for everybody who wants one
    b.box(1.1, 0.1, 4.3, 0xb07a4a, TABLE.x, TABLE.top - 0.1, TABLE.z, { round: 0.05 });
    for (const x of [-0.42, 0.42]) for (const z of [-1.95, 1.95]) b.cyl(0.05, 0.04, TABLE.top - 0.08, 0x8a5a36, TABLE.x + x, 0, TABLE.z + z);
    b.turn([[0.1, 0], [0.24, 0.05], [0.31, 0.2], [0.29, 0.2], [0.2, 0.08]], 0xd8433b, TABLE.x - 0.1, TABLE.top, TABLE.z - 1.85);
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 0.045 * Math.sqrt(i); b.sph(0.055, i % 4 ? 0xfff3cf : 0xffdf8a, TABLE.x - 0.1 + Math.cos(a) * r, TABLE.top + 0.25 - r * 0.25, TABLE.z - 1.85 + Math.sin(a) * r, { seg: 8 }); }
    // two big cushions on the floor, for five and six
    for (const [z, c] of [[-1.35, 0xe9b44c], [4.05, 0xd86a5c]]) b.sph(0.52, c, -7.65, 0.2, z, { s: [1, 0.42, 1] });
    s.add(shell().g, F.g, F.b.mesh(), b.mesh(), this.lamps.g, this.cat);
    this.decorate();
    const hemi = new THREE.HemisphereLight(0xffc48a, 0x5a3430, 0.75), sun = new THREE.DirectionalLight(0xffc890, 1.15);
    sun.position.set(-1, 9, 6); sun.target.position.set(-8, 0, 1.3); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 22 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03; sun.shadow.radius = 5;
    const lamp = new THREE.PointLight(0xffb060, 22, 9, 1.6); lamp.position.set(-8.6, 2.5, -1.4);
    this.tv = new THREE.PointLight(0x9fc4ff, 16, 12, 1.5); this.tv.position.set(-3.4, 1.5, 1.35);
    s.add(hemi, sun, sun.target, lamp, this.tv);
    this.boxes = new THREE.Group();
    s.add(this.boxes);
  }

  /** On the wall: the paper flags, a string of lights, and the list of champions. */
  decorate() {
    const hang = (p, z, y) => { p.position.set(-9.93, y, z); p.rotation.y = Math.PI / 2; this.wall.add(p); return p; };
    if (this.wall) { this.scene.remove(this.wall); this.wall.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); }); }
    this.wall = new THREE.Group();
    this.scene.add(this.wall);
    const text = t('night.banner'), cols = ['#d8604f', '#3f7f86', '#e0a23c', '#7d5aa6', '#4f8a5c'];
    hang(picture(6.6, 1.15, (x, w, h) => {
      const n = text.length, fw = w / n, sag = (i) => Math.sin(((i + 0.5) / n) * Math.PI) * h * 0.2;
      x.strokeStyle = '#6a4a36'; x.lineWidth = h * 0.02; x.beginPath(); for (let i = 0; i <= 40; i++) x.lineTo((w * i) / 40, h * 0.05 + Math.sin((i / 40) * Math.PI) * h * 0.2); x.stroke();
      x.textAlign = 'center'; x.font = `700 ${h * 0.4}px Fredoka, sans-serif`;
      [...text].forEach((c, i) => {
        if (c === ' ') return;
        const x0 = i * fw, y = h * 0.05 + sag(i);
        x.fillStyle = cols[i % cols.length]; x.beginPath(); x.moveTo(x0 + fw * 0.05, y); x.lineTo(x0 + fw * 0.95, y); x.lineTo(x0 + fw * 0.95, y + h * 0.52); x.lineTo(x0 + fw / 2, y + h * 0.7); x.lineTo(x0 + fw * 0.05, y + h * 0.52); x.fill();
        x.fillStyle = '#fff6e6'; x.fillText(c, x0 + fw / 2, y + h * 0.42);
      });
    }, { clear: true }), COUCH.z, 3.1);
    const wins = champion(this.game).table.slice(0, 5);
    hang(picture(1.5, 1.75, (x, w, h) => {
      x.fillStyle = '#8a5a36'; x.fillRect(0, 0, w, h); x.fillStyle = '#fffaf0'; x.fillRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1);
      x.textAlign = 'center'; x.fillStyle = '#b5493a'; x.font = `700 ${w * 0.13}px Fredoka, sans-serif`; x.fillText(t('night.wall'), w / 2, h * 0.17);
      x.fillStyle = '#3a2418'; x.font = `600 ${w * 0.105}px Fredoka, sans-serif`;
      if (!wins.length) x.fillText(t('night.wallNone'), w / 2, h * 0.5);
      wins.forEach(([name, n], i) => { const y = h * (0.32 + i * 0.135); x.textAlign = 'left'; x.fillText(name, w * 0.13, y); x.textAlign = 'right'; x.fillText(String(n), w * 0.87, y); });
    }), 5.5, 2.2);
    for (let i = 0; i < 12; i++) { const b = lit(new THREE.SphereGeometry(0.055, 10, 8), [0xffc66a, 0xff8f6a, 0x9fd6ff, 0xb8f0a0][i % 4], 1.4, -9.86, 3.66 - Math.sin(((i + 0.5) / 12) * Math.PI) * 0.23, -1.67 + i * 0.55); this.wall.add(b); }
  }

  // ---------- on the couch ----------

  /** Where number i of n sits: four in the couch, five and six on the cushions in front of it. From the left as we see it. */
  seat(i, n) {
    const on = Math.min(4, n);
    if (i >= on) return { x: -7.6, y: 0.3, z: i === 4 ? 4.05 : -1.35 };
    return { x: COUCH.x, y: COUCH.y, z: COUCH.z + ((on - 1) / 2 - i) * (on > 3 ? 0.97 : 1.15) };
  }

  sit(p) {
    const prof = (p.profileId && getProfile(p.profileId)) || { name: p.name, look: { skin: (p.seq * 4) % 9, hair: (p.seq * 3) % 7, cut: (p.seq * 5) % 6 } };
    const child = new Child({ ...prof, colorIndex: p.colorIndex, hat: p.hat }), tag = document.createElement('div');
    child.sitting = true; child.sit = 1; child.reach = 0.35; child.yaw = child.want = Math.PI / 2;
    const pad = new Build().box(0.3, 0.07, 0.17, 0x3d3a48, 0, 0, 0, { round: 0.035 }).sph(0.028, 0xe8524f, 0.09, 0.075, 0.02, { seg: 8 }).cyl(0.028, 0.028, 0.03, 0xfff6e6, -0.09, 0.065, 0, { seg: 10 }).mesh();
    pad.position.set(0, 0.56, 0.46); pad.rotation.x = 0.4;
    child.body.add(pad);
    tag.className = 'nt-tag';
    tag.style.setProperty('--c', p.css);
    tag.innerHTML = `${symHtml(p)}${esc(p.name)}`;
    this.game.ui.labels.appendChild(tag);
    this.scene.add(child.group);
    const s = { child, tag, hold: 0, cheer: 0, prof, since: this.time };
    this.seats.set(p, s);
    if (p.profileId && champion(this.game).id === p.profileId) this.crown(s);
    return s;
  }

  crown(s) {
    if (s.crown) return;
    s.crown = paperCrown();
    s.crown.position.y = 0.2 + hatLift(CUTS[lookOf(s.prof).cut]);
    s.crown.rotation.x = -0.08;
    s.child.hatSlot.visible = false;
    s.child.head.add(s.crown);
  }

  uncrown() { for (const s of this.seats.values()) if (s.crown) { s.child.head.remove(s.crown); s.crown = null; s.child.hatSlot.visible = true; } }

  getUp(p) {
    const s = this.seats.get(p);
    this.seats.delete(p);
    s.tag.remove();
    this.scene.remove(s.child.group);
    this.game.roster.leave(p);
    this.night?.sync(this.players);
    this.game.audio.play('leave');
    if (!this.players.length) { this.night = null; this.go('couch'); }
    this.show();
  }

  /** A device that is not in use pressed a button: with profiles in this browser it says who it is, else it is a guest. */
  ask(d) {
    const roster = this.game.roster;
    if (roster.players.length + this.pickers.size >= MAX_PLAYERS) { this.game.ui.toast(t('night.full')); return; }
    if (!listProfiles().length) { this.join(d, null); return; }
    this.pickers.set(d.id, new JoinPicker(this, d, {
      tray: this.joinTray,
      taken: () => new Set(roster.players.map((p) => p.profileId).filter(Boolean)),
      onDone: (prof) => { this.pickers.delete(d.id); this.join(d, prof); },
      onCancel: () => this.pickers.delete(d.id),
    }));
    this.game.audio.play('select');
  }

  join(d, prof) {
    const G = this.game;
    if (prof && this.players.some((p) => p.profileId === prof.id)) return;
    const p = G.roster.join(d);
    if (!p) return;
    if (prof) G.applyProfile(p, prof, { shared: true });
    else p.hat = 1 + (p.seq % 2);
    const s = this.sit(p);
    s.cheer = 1;
    this.night?.sync(this.players);
    G.audio.play('join');
    this.show();
  }

  /** [C]: the next colour that nobody else has. */
  recolour(p) {
    const n = PLAYER_COLORS.length;
    for (let i = 1; i < n; i++) if (this.game.roster.setColor(p, (p.colorIndex + i) % n)) break;
    const old = this.seats.get(p);
    old.tag.remove(); this.scene.remove(old.child.group); this.seats.delete(p);
    this.sit(p).cheer = 0.6;
    this.game.audio.play('select');
    this.show();
  }

  // ---------- what goes on ----------

  /** Just here, or back from a game: count what it gave. */
  arrive() {
    const N = this.night;
    if (!N) { this.go('couch'); return; }
    N.sync(this.players);
    const got = N.count();
    if (got?.card.finale) { this.ending(got); return; }
    this.got = got;
    if (got) { this.go('scores'); this.cheer([...got.got].filter(([, r]) => r.won).map(([p]) => p)); return; }
    this.game.ui.toast(t('night.nofinish'), 3200);
    this.nextBox();
  }

  go(mode) {
    this.stage = mode;
    this.t = 0;
    this.index = 0;
    this.shelf?.remove();
    this.shelf = null;
    if (mode !== 'pick') this.boxes.clear();
    this.show();
  }

  nextBox() {
    const N = this.night;
    if (N.over) { this.go('finale'); this.setBoxes([{ round: 'finale' }]); say(`${t('night.finale')}. ${t('night.finaleSub')}`, 'narrator'); return; }
    this.chooser = N.chooser;
    this.setBoxes(N.draw());
    this.go('pick');
    this.index = Math.min(1, N.offer.length - 1);
    this.show();
    say(`${t('night.pick', { name: this.chooser.name })}. ${N.offer.map(cardName).join(', ')}.`, 'narrator');
  }

  setBoxes(cards) {
    this.boxes.clear();
    cards.forEach((c, i) => {
      const b = makeBox(c);
      b.position.set(TABLE.x - 0.1, TABLE.top, TABLE.z + ((cards.length - 1) / 2 - i) * 1.24);
      b.rotation.y = Math.PI / 2;
      b.userData.in = -i * 0.16;
      this.boxes.add(b);
    });
  }

  /** What can be chosen now: [{ text, sub, on }]. */
  options() {
    const first = this.game.roster.first(), N = this.night;
    if (this.stage === 'couch') {
      return ['night', 'one', 'story', 'home'].map((k) => ({
        text: t(`night.m.${k}`), sub: t(k === 'home' && !first?.profileId ? 'night.m.home.subGuest' : k === 'night' && this.players.length < 2 ? 'night.m.night.two' : `night.m.${k}.sub`),
        on: () => { if (k === 'night') { if (this.players.length > 1) this.go('length'); else this.game.ui.toast(t('night.m.night.two'), 2200); } else if (k === 'one') this.openShelf(); else if (k === 'story') this.leave(() => this.game.startGame('story')); else this.leave(() => this.game.goHome()); },
      }));
    }
    if (this.stage === 'length') return Object.entries(LENGTHS).map(([k, L]) => ({ text: t(`night.l.${k}`), sub: t(`night.l.${k}.sub`, { n: L.games }), on: () => { this.night = new Series(k, this.players); this.nextBox(); } }));
    if (this.stage === 'pick') return N.offer.map((c) => ({ text: cardName(c), sub: [t(`what.${c.round || c.key}`), c.team && t('night.team'), c.big && t('night.big')].filter(Boolean).join(' · '), on: () => this.open(c) }));
    return [];
  }

  /** The box is opened: into the game. */
  open(card) {
    const c = this.night.take(card);
    this.leave(() => this.game.startGame(c.key, c.opts));
  }

  leave(fn) {
    if (this.gone) return;
    this.gone = true;
    for (const jp of this.pickers.values()) jp.close();
    this.pickers.clear();
    this.game.audio.play('star');
    fn();
  }

  cheer(list) { for (const p of list) { const s = this.seats.get(p); if (s) s.cheer = 2.4; } }

  ending({ got, champion: win }) {
    const N = this.night;
    this.win = win;
    this.summary = N.ranked.map((p) => ({ p, place: got.get(p)?.place || 0, won: N.log.filter((g) => g.won.includes(p)) })).sort((a, b) => a.place - b.place);
    if (win) {
      crownNight(this.game, { id: win.profileId || null, name: win.name, day: today() });
      this.uncrown();
      this.later(0.9, () => { const s = this.seats.get(win); if (s) { this.crown(s); this.game.audio.play('fanfare'); this.party(win); } });
      this.decorate();
    }
    this.night = null;
    this.go('crown');
    this.cheer(this.players);
    say(win ? t('night.champion', { name: win.name }) : t('night.grumbles'), 'narrator');
  }

  party(win) {
    for (let i = 0; i < 5; i++) this.later(i * 0.4, () => this.confetti.burst(_v.set(COUCH.x + 0.8, 3, COUCH.z + (Math.random() - 0.5) * 4), 0, { count: calmOn() ? 12 : 34, speed: 2.6, up: 1.5, colors: [win.color, 0xffc93c, 0xfff6e6, 0xff8fa8], life: 2.6, gravity: -2.4, size: 0.07 }));
  }

  // ---------- the shelf: one game ----------

  openShelf() {
    this.go('shelf');
    this.index = this.shelfAt;
    this.shelf = this.game.ui.panel('', 'panel nt-shelf');
    this.shelf.addEventListener('pointerdown', (e) => this.click(e));
    this.show();
  }

  renderShelf() {
    let i = 0;
    this.shelf.innerHTML = `<div class="results-title">${esc(t('night.shelf'))}</div>${SHELF.map(([id, list]) => `<h3>${esc(t(`night.${id}`))}</h3><div class="nt-grid">${list.map(() => `<div data-i="${i}" class="${i++ === this.index ? 'on' : ''}">${esc(cardName(onShelf[i - 1]))}</div>`).join('')}</div>`).join('')}
      <div class="nt-what">${esc(t(`what.${onShelf[this.index].round || onShelf[this.index].key}`))}</div><div class="results-footer">${esc(t('night.shelfHint'))}</div>`;
  }

  /** Up and down go to the row above or below, whichever group it is in. */
  stepShelf(dx, dy) {
    const rows = SHELF.flatMap(([, l]) => Array.from({ length: Math.ceil(l.length / COLS) }, (_, r) => l.slice(r * COLS, (r + 1) * COLS))), starts = rows.map((_, r) => rows.slice(0, r).reduce((a, q) => a + q.length, 0));
    let r = starts.findLastIndex((s) => s <= this.index), c = this.index - starts[r];
    if (dy) { r = (r - dy + rows.length) % rows.length; c = Math.min(c, rows[r].length - 1); }
    if (dx) { c += dx; if (c < 0) { r = (r - 1 + rows.length) % rows.length; c = rows[r].length - 1; } else if (c >= rows[r].length) { r = (r + 1) % rows.length; c = 0; } }
    this.index = starts[r] + c;
    say(cardName(onShelf[this.index]), 'narrator');
  }

  pickShelf() {
    const c = onShelf[this.index];
    this.leave(() => this.game.startGame(c.key, c.opts));
  }

  // ---------- the menu (Esc, Start) ----------

  openMenu() {
    const G = this.game;
    this.menu = { i: 0, el: G.ui.panel('', 'panel pause'), rows: [
      ['night.resume', () => {}],
      ['assist.title', () => { this.waiting = true; G.openAssist(() => { this.waiting = false; }); }],
      ...(this.night ? [['night.stopYes', () => { this.night = null; this.go('couch'); }, 'night.stop']] : []),
      ['night.m.home', () => this.leave(() => G.goHome())],
    ] };
    G.audio.play('select');
    this.renderMenu();
  }

  renderMenu() {
    const M = this.menu;
    M.el.innerHTML = `<div class="results-title">${esc(t('night.title'))}</div><div class="pause-list">${M.rows.map(([k, , ask], i) => `<div class="pause-item ${i === M.i ? 'on' : ''}">${esc(t(ask || k))}</div>`).join('')}</div><div class="results-footer">${t('pause.hint')}</div>`;
  }

  updateMenu() {
    const M = this.menu, close = () => { M.el.remove(); this.menu = null; this.game.audio.play('select'); };
    if (this.game.input.menuPressed && M.t) { close(); return; }
    M.t = true;
    for (const p of this.players) {
      const d = this.input(p);
      if (!d) continue;
      if (d.stepY) { M.i = (M.i - d.stepY + M.rows.length) % M.rows.length; this.game.audio.play('select'); this.renderMenu(); }
      if (d.backPressed) { close(); return; }
      if (d.okPressed) { const f = M.rows[M.i][1]; close(); f(); return; }
    }
  }

  // ---------- what is written at the bottom ----------

  show() {
    const N = this.night, opts = this.options(), M = this.stage;
    const row = opts.length ? `<div class="nt-row">${opts.map((o, i) => `<div class="nt-opt ${i === this.index ? 'on' : ''}" data-i="${i}">${esc(o.text)}${o.sub ? `<small>${esc(o.sub)}</small>` : ''}</div>`).join('')}</div>` : '';
    const head = (a, b = '', css = '') => `<div class="nt-head" ${css ? `style="color:${css}"` : ''}>${a}</div>${b ? `<div class="nt-sub">${b}</div>` : ''}`, hint = (x) => `<div class="nt-hint">${esc(x)}</div>`;
    const chips = (list) => `<div class="nt-row">${list.map(([p, n, plus, small]) => `<div class="nt-chip" style="--c:${p.css}">${symHtml(p)}${esc(p.name)}<b>${n}</b>${plus ? `<i>+${plus}</i>` : ''}${small ? `<small>${esc(small)}</small>` : ''}</div>`).join('')}</div>`;
    let h = '';
    if (!this.players.length) h = head(esc(t('night.title'))) + `<div class="nt-row"></div>${hint(t('night.join'))}`;
    else if (M === 'couch') h = head(esc(t('night.ask'))) + row + hint(t('night.joinMore'));
    else if (M === 'length') h = head(esc(t('night.long')), esc(t('night.then'))) + row + hint(t('night.hint'));
    else if (M === 'pick') {
      const p = this.chooser, sub = N.golden ? t('night.golden') : t('night.game', { n: N.done + 1, m: N.games });
      h = head(`${symHtml(p)}${esc(t('night.pick', { name: p.name }))}`, esc(`${sub}${N.done && this.players.length > 1 ? ` · ${t('night.pickWhy')}` : ''}`)) + `<div class="nt-row"><div class="nt-opt on" data-i="${this.index}">${esc(opts[this.index].text)}<small>${esc(opts[this.index].sub)}</small></div></div>` + hint(tFor(p, 'night.pickHint'));
    } else if (M === 'scores') {
      h = head(esc(cardName(this.got.card)), esc(`${t('night.score')} · ${t('night.game', { n: N.done, m: N.games })}`)) + chips(N.ranked.map((p) => [p, N.points.get(p), this.got.got.get(p)?.points || 0])) + hint(t('night.next'));
    } else if (M === 'finale') h = head(esc(t('night.finale')), esc(t('night.finaleSub'))) + chips(N.ranked.map((p) => [p, N.points.get(p)])) + hint(t('night.finaleGo'));
    else if (M === 'crown') {
      const w = this.win, line = (won) => (!won.length ? '' : won.length < 3 ? t('night.won', { x: won.map(cardName).join(', ') }) : t('night.wonN', { n: won.length }));
      h = head(w ? esc(t('night.champion', { name: w.name })) : esc(t('night.grumbles')), '', w ? '#ffd23f' : '') + chips(this.summary.map((s) => [s.p, s.place ? `${s.place}.` : '', 0, line(s.won)])) + hint(t('night.again'));
    }
    this.el.style.display = M === 'shelf' ? 'none' : '';
    if (h !== this.html) { this.html = h; this.el.innerHTML = h; }
    if (this.shelf) this.renderShelf();
  }

  onLanguage() { this.decorate(); if (this.boxes.children.length) this.setBoxes(this.stage === 'finale' ? [{ round: 'finale' }] : this.night.offer); this.show(); if (this.menu) this.renderMenu(); }

  click(e) {
    const i = e.target.closest('[data-i]')?.dataset.i;
    if (i === undefined || this.gone || this.menu || !this.players.length) return;
    this.game.input.onActivity?.();
    this.index = +i;
    if (this.stage === 'shelf') this.pickShelf(); else this.options()[this.index]?.on();
  }

  /** A click on a box on the table: look at it, and a click on the one being looked at opens it. */
  clickBox(e) {
    if (this.stage !== 'pick' || this.gone || this.menu) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2), this.camera);
    const i = this.boxes.children.findIndex((b) => ray.intersectObject(b, true).length);
    if (i < 0) return;
    if (i === this.index) { this.options()[i].on(); return; }
    this.index = i;
    this.show();
  }

  dispose() {
    this.game.renderer.domElement.removeEventListener('pointerdown', this.onBox);
    super.dispose();
  }

  // ---------- every frame ----------

  update(dt) {
    this.t += dt;
    if (this.waiting || this.gone) { this.live(dt); return; }
    if (this.menu) { this.updateMenu(); this.live(dt); return; }
    for (const d of this.game.input.joinRequests()) if (!this.game.roster.has(d.id) && !this.pickers.has(d.id)) this.ask(d);
    for (const jp of [...this.pickers.values()]) jp.update(dt);
    if (this.game.input.menuPressed && this.players.length && !this.pickers.size) this.openMenu();
    else this.steer(dt);
    this.live(dt);
  }

  steer(dt) {
    const M = this.stage, A = this.game.audio;
    if (M === 'couch') {
      for (const p of [...this.players]) {
        const d = this.input(p), s = this.seats.get(p);
        if (!d || !s) continue;
        s.hold = d.b ? s.hold + dt : 0;
        if (s.hold > 1.2) { this.getUp(p); return; }
        if (d.cPressed) { this.recolour(p); return; }
      }
    }
    for (const p of this.players) {
      const d = this.input(p);
      if (!d || this.t < 0.35 || this.time - this.seats.get(p).since < 0.3) continue; // (the press that sits somebody down picks nothing)
      if (M === 'pick' && p !== this.chooser) { if (d.aPressed) this.seats.get(p).cheer = Math.max(this.seats.get(p).cheer, 0.5); continue; } // (impatient on the couch)
      if (M === 'scores' && d.aPressed) { A.play('select'); this.nextBox(); return; }
      if (M === 'finale' && d.aPressed) { const c = this.night.finale(); this.leave(() => this.game.startGame(c.key, c.opts)); return; }
      if (M === 'crown' && d.aPressed && this.t > 2.2) { A.play('select'); this.go('couch'); return; }
      if (d.backPressed && (M === 'length' || M === 'shelf')) { if (M === 'shelf') this.shelfAt = this.index; A.play('select'); this.go('couch'); return; }
      if (M === 'shelf') {
        if (d.stepX || d.stepY) { this.stepShelf(d.stepX, d.stepX ? 0 : d.stepY); A.play('select'); this.show(); }
        if (d.aPressed) { this.pickShelf(); return; }
        continue;
      }
      const opts = this.options();
      if (!opts.length) continue;
      if (d.stepX) { const to = THREE.MathUtils.clamp(this.index + d.stepX, 0, opts.length - 1); if (to !== this.index) { this.index = to; A.play('select'); this.show(); say(`${opts[to].text}. ${opts[to].sub || ''}`, 'narrator'); } }
      if (d.aPressed) { A.play('join'); opts[this.index].on(); return; }
    }
  }

  live(dt) {
    const T = this.time, fl = calmOn() ? 0 : Math.sin(T * 2.3) * 2 + Math.sin(T * 5.1) * 1.2;
    this.tv.intensity = 16 + fl;
    this.lamps.fire.material.emissiveIntensity = 1.1;
    this.cat.scale.y = 1 + Math.sin(T * 1.7) * 0.035;
    this.boxes.children.forEach((b, i) => {
      const u = b.userData, on = this.stage === 'finale' || (this.stage === 'pick' && i === this.index);
      u.in = Math.min(1, u.in + dt * 2.6);
      const k = THREE.MathUtils.smoothstep(u.in, 0, 1);
      u.up = (u.up || 0) + ((on ? 1 : 0) - (u.up || 0)) * Math.min(1, dt * 9);
      b.position.y = TABLE.top + (1 - k) * 1.6 + u.up * 0.12;
      b.scale.setScalar((0.85 + 0.15 * u.up) * Math.max(0.01, k));
      u.top.rotation.y = on && !calmOn() ? Math.sin(T * 1.6) * 0.7 : 0;
    });
    this.place(dt);
    this.look(dt);
  }

  /** Everybody in their seats: looking at the television, at the boxes when there are some, and glad when there is reason to be. */
  place(dt) {
    const n = this.players.length;
    this.players.forEach((p, i) => {
      const s = this.seats.get(p);
      if (!s) return;
      const at = this.seat(i, n), g = s.child.group;
      if (!s.at) s.at = { ...at };
      for (const k of ['x', 'y', 'z']) s.at[k] += (at[k] - s.at[k]) * Math.min(1, dt * 6);
      s.cheer = Math.max(0, s.cheer - dt);
      const up = Math.min(1, s.cheer * 3);
      const look = this.stage === 'pick' && p === this.chooser ? this.boxes.children[this.index] : null;
      s.child.face(1, look ? (look.position.z - s.at.z) * 0.25 : 0);
      s.child.update(dt, 0);
      if (look) s.child.head.rotation.x = 0.3;
      if (up > 0) for (const [j, a] of s.child.arms.entries()) a.rotation.set(THREE.MathUtils.lerp(a.rotation.x, -2.7 + Math.sin(this.time * 13 + j + i) * 0.25, up), 0, THREE.MathUtils.lerp(a.rotation.z, (j ? 1 : -1) * 0.35, up));
      g.position.set(s.at.x, s.at.y + Math.abs(Math.sin(this.time * 8 + i)) * 0.1 * up, s.at.z);
      g.scale.setScalar(1 - Math.max(0, s.hold - 0.3) * 0.25);
      s.tag.classList.toggle('up', this.stage === 'pick' && p === this.chooser);
      this.game.ui.place(s.tag, _v.set(s.at.x, s.at.y + 1.62 + (s.crown ? 0.12 : 0) + hatLift(CUTS[lookOf(s.prof).cut]), s.at.z), this.camera, true);
      if (this.menu || this.shelf) s.tag.style.display = 'none';
    });
  }

  look(dt) {
    const win = this.stage === 'crown' && this.win && this.seats.get(this.win), wide = Math.min(1, this.camera.aspect / 1.6);
    _w.set(-1.9 + (1 - wide) * 4, 2.1, COUCH.z); _v.set(-8.2, 0.98, COUCH.z);
    if (win?.at) { _w.set(-3.6, 2.0, THREE.MathUtils.lerp(COUCH.z, win.at.z, 0.7)); _v.set(-8.2, 1.05, THREE.MathUtils.lerp(COUCH.z, win.at.z, 0.85)); }
    const k = dt >= 1 ? 1 : Math.min(1, dt * 2.2);
    this.camTo.lerp(_w, k); this.camAt.lerp(_v, k);
    this.camera.fov = 42;
    this.camera.position.copy(this.camTo);
    this.camera.lookAt(this.camAt);
    this.camera.updateProjectionMatrix();
  }

  idle(dt) { this.live(dt); }

  render(r) {
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    r.render(this.scene, this.camera);
    r.toneMapping = THREE.NoToneMapping;
    r.toneMappingExposure = 1;
  }
}
