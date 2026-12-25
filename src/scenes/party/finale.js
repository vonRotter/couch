import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Round } from './common.js';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { makeCloud, seeded } from '../../core/world.js';
import { makeGrumble } from '../../core/critters.js';
import { timingScale } from '../../core/assist.js';
import { addStrings, t } from '../../core/i18n.js';

// Party Mix's last round, the Cake Dash: a run along the top of a long cake. Everybody meets the same things at the
// same time: a wafer roll to jump, a candy arch to duck under, and cream on one half of the lane. The points from the
// rounds before give a head start, and whoever is first at the candle wins the party. Alone you race two grumbles.

addStrings({
  en: {
    'finale.title': 'The Cake Dash', 'finale.hint': 'First to the candle wins the party! [A]: jump the rolls · hold [B] or stick down: duck under the arches · stick left and right: around the cream',
    'finale.head': 'Your points give you a head start', 'finale.solo': 'Beat both grumbles!', 'finale.ouch': 'Oof!', 'finale.close': 'Close one!', 'finale.place': 'Number {n}', 'finale.grumble': 'Grumble',
    'party.pick': '{name} picks the next game', 'party.pickHow': 'Left and right, then [A]', 'party.pickWhy': 'Last place gets to choose', 'party.golden': 'Golden round: double points!', 'party.finale': 'The grand finale', 'party.soloWin': 'You beat the grumbles!', 'party.soloLose': 'The grumbles were faster this time',
  },
  no: {
    'finale.title': 'Kakeløpet', 'finale.hint': 'Første til lyset vinner festen! [A]: hopp over rullene · hold [B] eller pinnen ned: dukk under buene · pinnen til sidene: rundt kremen',
    'finale.head': 'Poengene dine gir deg et forsprang', 'finale.solo': 'Slå begge grumlingene!', 'finale.ouch': 'Uff!', 'finale.close': 'Nære på!', 'finale.place': 'Nummer {n}', 'finale.grumble': 'Grumling',
    'party.pick': '{name} velger neste lek', 'party.pickHow': 'Venstre og høyre, så [A]', 'party.pickWhy': 'Sisteplassen får velge', 'party.golden': 'Gullrunde: dobbelt så mange poeng!', 'party.finale': 'Den store finalen', 'party.soloWin': 'Du slo grumlingene!', 'party.soloLose': 'Grumlingene var raskere denne gangen',
  },
});

const LANE = 2.5, LEN = 250, FIRST = 30, GAP = 11.5, SPEED = 7.4, SPEED_END = 9.4, HEAD = 11;
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
const geo = (k, fn) => sharedGeo(`pf-${k}`, fn);

export class FinaleRound extends Round {
  static key = 'finale';
  static finale = true;

  constructor(party) {
    super(party);
    const totals = this.players.map((p) => party.totals.get(p)), lo = Math.min(...totals), hi = Math.max(...totals);
    const solo = this.players.length === 1, list = [...this.players.map((p) => ({ p })), ...(solo ? [{ miss: 0.2 }, { miss: 0.3 }] : [])];
    this.solo = solo;
    this.width = list.length * LANE;
    this.rows = this.makeRows();
    this.ents = list.map((o, i) => {
      const p = o.p, ch = p ? this.bean(p) : { group: new THREE.Group(), squash() {}, update() {} };
      if (!p) { const g = makeGrumble(i === 1 ? 0x7b6cf6 : 0x3ddc97); g.scale.setScalar(1.35); g.rotation.y = Math.PI; ch.group.add(g); ch.body = g; this.group.add(ch.group); } else { ch.face(0, -1); ch.yaw = ch.targetYaw; }
      const e = { ...o, i, ch, lane: (i - (list.length - 1) / 2) * LANE, side: 0, want: 0, z: hi > lo ? ((totals[i] - lo) / (hi - lo)) * HEAD : 0, y: 0, vy: 0, duck: 0, slow: 0, fast: 0, row: 0, place: 0, tag: this.label('label player-tag') };
      e.start = e.z;
      return e;
    });
    this.build();
    this.places = 0;
  }

  get title() { return t('finale.title'); }
  get hint() { return `${t('finale.hint')}. ${this.solo ? t('finale.solo') : t('finale.head')}`; }

  /** What comes, the same in every lane: never the same thing three times in a row. */
  makeRows() {
    const out = [], kinds = ['roll', 'arch', 'creamL', 'creamR'];
    for (let z = FIRST; z < LEN - 14; z += GAP) { let k; do k = kinds[Math.floor(Math.random() * 4)]; while (out.length > 1 && out.at(-1).k === k && out.at(-2).k === k || out.length < 2 && k !== 'roll' || out.length === 2 && k === 'roll'); out.push({ z: z + Math.random() * 1.6, k }); }
    return out;
  }

  build() {
    const g = this.group, rand = seeded(12), w = this.width + 1.2, tops = [0xff9fd0, 0x9ff0c8, 0xffe08a, 0x9fd8ff, 0xd9b8ff], sides = [0xe0a464, 0x8a5a3a];
    const sea = new THREE.Mesh(new THREE.PlaneGeometry(400, 700).rotateX(-Math.PI / 2), toon(0xffc9dc));
    sea.position.set(0, -9, -LEN / 2);
    g.add(sea);
    // the cake: five sections, each its own frosting, with drips along the sides
    for (let i = 0; i < 5; i++) {
      const L = (LEN + 50) / 5, z = 22 - L * (i + 0.5);
      const top = mesh(new RoundedBoxGeometry(w, 0.6, L - 0.1, 2, 0.2), toon(tops[i]), 0, -0.3, z), body = mesh(new THREE.BoxGeometry(w - 0.5, 9, L), toon(sides[i % 2]), 0, -5, z), cream = mesh(new THREE.BoxGeometry(w - 0.4, 0.5, L), toon(COLORS.cream), 0, -3, z);
      top.receiveShadow = true; top.castShadow = false;
      g.add(top, body, cream);
      const drip = geo('drip', () => new THREE.CapsuleGeometry(0.34, 0.9, 4, 8)), n = Math.floor(L / 1.5), im = new THREE.InstancedMesh(drip, toon(tops[i]), n * 2), m = new THREE.Matrix4();
      for (let k = 0; k < n; k++) for (const s of [0, 1]) im.setMatrixAt(k * 2 + s, m.makeScale(1, 0.6 + rand() * 0.9, 1).setPosition((s ? 1 : -1) * (w / 2 - 0.1), -0.7 - rand() * 0.3, z - L / 2 + (k + 0.5) * 1.5));
      g.add(im);
    }
    for (let i = 1; i < this.ents.length; i++) { const x = (i - this.ents.length / 2) * LANE; const line = new THREE.InstancedMesh(geo('dash', () => new THREE.BoxGeometry(0.1, 0.02, 1.4)), basic(COLORS.white), 70), m = new THREE.Matrix4(); for (let k = 0; k < 70; k++) line.setMatrixAt(k, m.makeTranslation(x, 0.02, 8 - k * 3.7)); g.add(line); }
    for (const r of this.rows) for (const e of this.ents) this.addThing(r, e.lane);
    // sprinkles, candles and lollipops along the edges, clouds, and the finish
    for (let i = 0; i < 40; i++) {
      const s = i % 2 ? 1 : -1, z = 8 - i * 6.6, x = s * (w / 2 + 2.2 + rand() * 5), h = 3 + rand() * 4, c = [0xff5d73, 0x4cc9f0, 0xffc93c, 0x9b5de5, 0x3ddc97][i % 5];
      if (i % 4 < 2) g.add(mesh(geo('candle', () => new THREE.CylinderGeometry(0.35, 0.35, 1, 12)), toon(c), x, h / 2 - 8, z)), g.children.at(-1).scale.set(1, h + 8, 1), g.children.at(-1).position.set(x, (h + 8) / 2 - 9, z), g.add(mesh(geo('flame', () => new THREE.SphereGeometry(0.3, 10, 8).scale(1, 1.7, 1)), basic(0xffd23f), x, h - 0.6, z));
      else { g.add(mesh(geo('stick', () => new THREE.CylinderGeometry(0.12, 0.12, 1, 8)), toon(COLORS.white), x, 0, z)); g.children.at(-1).scale.y = h + 9; g.children.at(-1).position.y = (h + 9) / 2 - 9; g.add(mesh(geo('lolly', () => new THREE.CylinderGeometry(1.3, 1.3, 0.35, 24).rotateX(Math.PI / 2)), toon(c), x, h + 0.8, z), mesh(geo('swirl', () => new THREE.TorusGeometry(0.75, 0.13, 8, 24)), toon(COLORS.white), x, h + 0.8, z + 0.2)); }
    }
    for (let i = 0; i < 12; i++) { const c = makeCloud(rand, 2.5 + rand() * 2); c.position.set((i % 2 ? 1 : -1) * (16 + rand() * 18), 4 + rand() * 9, -i * 24); g.add(c); }
    const fin = new THREE.Group();
    for (const s of [-1, 1]) fin.add(mesh(geo('pole', () => new THREE.CylinderGeometry(0.22, 0.22, 5, 12)), toon(0xff5d73), s * (w / 2 + 0.1), 2.5, 0));
    for (let i = 0; i < Math.round(w / 0.6); i++) for (const j of [0, 1]) fin.add(mesh(geo('check', () => new THREE.BoxGeometry(0.6, 0.6, 0.12)), toon((i + j) % 2 ? COLORS.white : COLORS.ink), -w / 2 + 0.3 + i * 0.6, 4.4 + j * 0.6, 0));
    const big = mesh(geo('big', () => new THREE.CylinderGeometry(1.1, 1.1, 9, 20)), toon(0x4cc9f0), 0, 4.5, -11);
    this.flame = mesh(geo('bigflame', () => new THREE.SphereGeometry(1, 18, 14).scale(1, 1.7, 1)), basic(0xffd23f), 0, 10.8, -11);
    fin.add(big, this.flame);
    fin.position.z = -LEN;
    g.add(fin);
  }

  addThing(r, x) {
    const g = this.group;
    if (r.k === 'roll') { const m = mesh(geo('roll', () => new THREE.CylinderGeometry(0.33, 0.33, LANE - 0.35, 14).rotateZ(Math.PI / 2)), toon(0xb8743c), x, 0.33, -r.z); g.add(m); for (const s of [-0.6, 0, 0.6]) m.add(mesh(geo('rband', () => new THREE.CylinderGeometry(0.345, 0.345, 0.14, 14).rotateZ(Math.PI / 2)), toon(COLORS.cream), s, 0, 0)); } else if (r.k === 'arch') {
      for (const s of [-1, 1]) g.add(mesh(geo('post', () => new THREE.CylinderGeometry(0.11, 0.11, 1.9, 8)), toon(COLORS.white), x + s * (LANE / 2 - 0.2), 0.95, -r.z));
      g.add(mesh(geo('bar', () => new RoundedBoxGeometry(LANE - 0.2, 0.75, 0.35, 2, 0.12)), toon(0xff5d73), x, 1.42, -r.z)); for (const s of [-0.7, 0, 0.7]) { const b = mesh(geo('stripe', () => new THREE.BoxGeometry(0.2, 0.77, 0.37)), toon(COLORS.white), x + s, 1.42, -r.z); g.add(b); }
    } else { const sx = r.k === 'creamL' ? -1 : 1; for (const [a, b, c] of [[0, 0, 0.62], [-0.2, 0.75, 0.45], [0.18, -0.7, 0.5]]) { const m = mesh(geo('cream', () => new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), toon(COLORS.white), x + sx * 0.6 + a, 0, -r.z + b); m.scale.set(c, c * 0.8, c); g.add(m); } g.add(mesh(geo('cherry', () => new THREE.SphereGeometry(0.2, 12, 8)), toon(0xe0262f), x + sx * 0.6, 0.62, -r.z)); }
  }

  frame() { this.dist = this.party.fitDistance(Math.max(9, this.width + 2.5), 7); this.follow = 0; }

  start() { this.go = true; }

  update(dt, playing) {
    this.time += dt;
    this.flame.scale.setScalar(1 + Math.sin(this.time * 9) * 0.08);
    for (const e of this.ents) {
      if (playing && !e.place) this.run(e, dt);
      else if (e.place) { e.z = Math.min(LEN + 5, e.z + dt * 4); if (e.y > 0 || e.place <= 1) { e.y = Math.abs(Math.sin(this.time * 7)) * (e.place === 1 ? 0.7 : 0); } }
      e.side += (e.want - e.side) * Math.min(1, dt * 11);
      const g = e.ch.group;
      g.position.set(e.lane + e.side * 0.6, e.y, -e.z);
      if (e.p) { e.ch.face(e.place ? 0 : e.want * 0.25, e.place ? 1 : -1); e.ch.update(dt, { moving: playing && !e.place ? 1 : 0, grounded: e.y <= 0, vy: e.vy }); g.scale.y = e.duck > 0 ? 0.55 : 1; g.rotation.z = e.slow > 0 ? Math.sin(this.time * 24) * 0.16 : 0; } else { g.position.y += playing && e.y <= 0 && !e.place ? Math.abs(Math.sin(this.time * 12 + e.i)) * 0.16 : 0; g.scale.y = e.duck > 0 ? 0.55 : 1; g.rotation.z = e.slow > 0 ? Math.sin(this.time * 24) * 0.2 : 0; }
      this.setLabel(e.tag, e.place ? t('finale.place', { n: e.place }) : e.p ? e.p.name : t('finale.grumble'), new THREE.Vector3(e.lane + e.side * 0.6, e.y + 1.9, -e.z), e.p ? e.p.css : '#7b6cf6');
    }
    // the camera keeps the last player in the picture and looks ahead
    const back = Math.min(...this.ents.filter((e) => e.p).map((e) => e.z)), front = Math.max(...this.ents.filter((e) => e.p).map((e) => e.z)), at = Math.min(back + 2, front - 1);
    this.follow += (at - this.follow) * Math.min(1, dt * 5);
    const d = this.dist;
    this.camera.position.set(0, 3 + d * 0.36, -this.follow + d * 0.86);
    this.camera.lookAt(0, 0.4, -this.follow - 6);
    if (playing && this.firstT !== undefined) { this.firstT += dt; if ((this.firstT > 9 || this.ents.every((e) => e.place || !e.p)) && !this.over) this.finishUp(); }
  }

  run(e, dt) {
    const d = e.p ? this.input(e.p) : this.think(e), next = this.rows[e.row];
    e.slow -= dt; e.fast -= dt;
    if (d.aPressed && e.y <= 0 && e.duck <= 0) { e.vy = 7.6; e.y = 0.01; e.ch.squash(1.25); e.jumpZ = e.z; if (e.p) this.game.audio.play('jump'); }
    if (e.y > 0) { e.vy -= 21 * dt; e.y = Math.max(0, e.y + e.vy * dt); if (e.y === 0) e.ch.squash(0.85); }
    e.duck = (d.b || d.y < -0.5) && e.y <= 0 ? 0.12 : e.duck - dt;
    if (Math.abs(d.x) > 0.35) e.want = Math.sign(d.x);
    const pace = SPEED + (SPEED_END - SPEED) * Math.min(1, e.z / LEN);
    e.z += dt * (e.slow > 0 ? pace * 0.3 : e.fast > 0 ? pace * 1.18 : pace);
    if (next && e.z > next.z - 0.35) {
      e.row++;
      const ease = e.p ? timingScale(e.p) : 1;
      const ok = next.k === 'roll' ? e.y > 0.42 / ease : next.k === 'arch' ? e.duck > 0 : (next.k === 'creamL' ? e.side : -e.side) > (ease > 1 ? -0.2 : 0.25);
      if (!ok) {
        e.slow = 1; e.fast = 0; e.hits = (e.hits || 0) + 1;
        e.ch.squash(0.6);
        this.party.puffs.burst(new THREE.Vector3(e.lane + e.side * 0.6, 0.7, -e.z), COLORS.white, { count: 10, size: 0.35, life: 0.6, speed: 3 });
        if (e.p) this.game.audio.play(next.k.startsWith('cream') ? 'splat' : 'bump');
      } else if (next.k === 'roll' && e.p && e.z - e.jumpZ < 2.3) { e.fast = 0.7; this.game.audio.play('coin'); this.party.confetti.burst(new THREE.Vector3(e.lane, 0.8, -e.z), 0, { count: 8, speed: 4, colors: [COLORS.gold, e.p.color], life: 0.6, size: 0.12 }); }
    }
    if (e.z >= LEN) {
      e.place = ++this.places;
      if (e.p) { this.game.audio.play(e.place === 1 ? 'fanfare' : 'star'); this.party.confetti.burst(new THREE.Vector3(e.lane, 2, -LEN), 0, { count: e.place === 1 ? 90 : 30, speed: 8, up: 6, colors: [e.p.color, COLORS.gold, COLORS.white], life: 1.6, size: 0.18 }); }
      this.firstT ??= 0;
    }
  }

  /** The grumbles run just as fast, but now and then they forget what to do. */
  think(e) {
    const n = this.rows[e.row], out = { x: 0, y: 0 };
    if (!n || n.z - e.z > 3.2) return out;
    if (e.seen !== e.row) { e.seen = e.row; e.off = Math.random() < e.miss; }
    if (e.off) { if (n.k.startsWith('cream')) out.x = n.k === 'creamL' ? -1 : 1; return out; }
    if (n.k === 'roll') out.aPressed = n.z - e.z < 2.4; else if (n.k === 'arch') out.b = true; else out.x = n.k === 'creamL' ? 1 : -1;
    return out;
  }

  finishUp() {
    this.over = true;
    for (const e of this.ents.filter((q) => !q.place).sort((a, b) => b.z - a.z)) e.place = ++this.places;
    this.later(2, () => { this.done = true; });
  }

  hud() { const lead = Math.max(...this.ents.map((e) => e.z)); return `<div class="pill"><span style="display:inline-block;width:12em;height:.7em;border-radius:9px;background:#eee;position:relative">${this.ents.map((e) => `<span style="position:absolute;left:${Math.min(97, (e.z / LEN) * 100)}%;top:-.15em;width:1em;height:1em;margin-left:-.5em;border-radius:50%;border:2px solid #fff;background:${e.p ? e.p.css : e.i === 1 ? '#7b6cf6' : '#3ddc97'};z-index:${e.z === lead ? 2 : 1}"></span>`).join('')}</span></div>`; }
  place(p) { return this.ents.find((e) => e.p === p).place; }
  score(p) { return -this.place(p); }
  detail(p) { return t('finale.place', { n: this.place(p) }); }
}

/** The name and the how-to of a round that has not been made yet. */
export const roundTitle = (R) => Object.getOwnPropertyDescriptor(R.prototype, 'title').get.call({ players: [], party: {} });
