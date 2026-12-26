import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { makeTree, makeCloud, seeded } from '../../core/world.js';
import { speak, shuffle } from '../../core/edu.js';
import { addStrings, t } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { Finale } from './finale.js';
import { HD, HW, textMaterial } from './common.js';
import { makeItem } from './penger.js';

// Pengebutikken's master test: a shopping trip on the market square. The list says what to bring home, the purse holds
// only just enough, and the same thing costs different money at different stalls. So look at all the prices before the
// first coin is spent: which stall is cheapest, and is the package deal really cheaper than one of each? Money that is
// gone is gone; when what is left can not buy the rest, the trip starts over with the same purse and the same prices.

const S = {
  'market.title': 'Handleturen', 'market.hint': 'Kjøp alt på lista! Pengene rekker bare hvis du finner de billigste bodene. Se på alle prisene før du kjøper.',
  'market.how': 'Gå bort til en bod og trykk hopp for å kjøpe.',
  'market.list': 'Handleliste', 'market.purse': 'Pung: {n} kr', 'market.buy': 'Hopp: kjøp for {n} kr', 'market.poor': 'Ikke nok penger!',
  'market.home': 'Alt på lista! ✓', 'market.out': 'Pengene rakk ikke til {x}!', 'market.back': 'Alt leveres tilbake. Prøv en annen vei!',
  'market.lost': 'Pengene rakk ikke. Det gikk an å handle alt for {n} kr.', 'market.deal': 'TILBUD', 'market.left': 'Du har {n} kr igjen!',
  'market.i.is': 'is', 'market.i.eple': 'eple', 'market.i.ball': 'ball', 'market.i.bamse': 'bamse', 'market.i.bil': 'bil', 'market.i.bok': 'bok',
};
addStrings({ en: S, no: S });

export const MARKET = { time: [160, 125, 95], steps: 4 };
const KINDS = ['is', 'eple', 'ball', 'bamse', 'bil', 'bok'];
/** What one thing costs at each level. */
export const PRICES = { easy: [1, 6], medium: [3, 12], hard: [6, 25] };
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

const missing = (need, got) => Object.entries(need).filter(([k, n]) => (got[k] || 0) < n);
/**
 * Every sensible way to get the whole list from the stalls, cheapest first: [cost, ...]. A way buys nothing that no
 * longer helps, so each cost here is something a shopper could really end up paying.
 */
export function waysToBuy(need, offers, got = {}) {
  const costs = new Set();
  const go = (have, cost, from) => {
    const left = missing(need, have);
    if (!left.length) { costs.add(cost); return; }
    for (let i = from; i < offers.length; i++) {
      const o = offers[i];
      if (!left.some(([k]) => o.items[k])) continue;
      const h = { ...have };
      for (const [k, n] of Object.entries(o.items)) h[k] = (h[k] || 0) + n;
      go(h, cost + o.price, i);
    }
  };
  go(got, 0, 0);
  return [...costs].sort((a, b) => a - b);
}

/**
 * A trip: { need: { kind: count }, offers: [{ items, price }], purse, best }. The purse is enough for the cheapest way and
 * for no other. more: how much there is to think about (0-4): from 1 a package deal, from 2 two of the same.
 */
export function makeTrip(level, more, kinds) {
  const [lo, hi] = PRICES[level];
  for (;;) {
    const things = shuffle(KINDS).slice(0, kinds);
    const need = Object.fromEntries(things.map((k) => [k, 1]));
    const offers = [];
    const single = (k) => {
      let price;
      do price = rnd(lo, hi); while (offers.some((o) => o.items[k] && o.price === price));
      offers.push({ items: { [k]: 1 }, price });
      return price;
    };
    const cheap = {};
    const two = more >= 2 && kinds < 3 ? things[0] : null;
    if (two) need[two] = 2;
    for (const [i, k] of things.entries()) cheap[k] = i < 2 || !more ? Math.min(single(k), single(k)) : single(k);
    if (two) offers.push({ items: { [two]: 2 }, price: Math.max(2, cheap[two] * 2 + rnd(-3, 2)), deal: true });
    if (more >= 1) {
      const [a, b] = kinds > 2 && Math.random() < 0.5 ? [things[0], things[2]] : [things[0], things[1]];
      offers.push({ items: { [a]: 1, [b]: 1 }, price: Math.max(2, cheap[a] + cheap[b] + rnd(-Math.ceil(hi / 4), Math.ceil(hi / 5))), deal: true });
    }
    const ways = waysToBuy(need, offers);
    if (ways.length < 3 || offers.length > 6) continue;
    const gap = ways[1] - ways[0];
    const purse = ways[0] + Math.min(rnd(0, 2), gap - 1);
    return { need, offers: shuffle(offers), purse, best: ways[0], ways: ways.length };
  }
}

const coinsOf = (n) => { const out = []; for (const c of [20, 10, 5, 1]) while (n >= c) { out.push(c); n -= c; } return out; };
const coinHtml = (v) => `<span class="fin-coin ${v >= 10 ? 'gold' : ''}">${v}</span>`;
const AWNING = [0xff5d73, 0x4cc9f0, 0xffb347, 0x3ddc97, 0x9b5de5, 0xff9fd0];
// where the stalls stand: four along the back, one at each side
const SPOTS = [[-9.2, -5.9], [-3.1, -5.9], [3.1, -5.9], [9.2, -5.9], [-9.6, 1], [9.6, 1]];
const ORDER = { 4: [0, 1, 2, 3], 5: [0, 1, 2, 3, 4], 6: [0, 1, 2, 3, 4, 5] };

export class Market extends Finale {
  static key = 'penger';

  constructor(mix) {
    super(mix, { time: MARKET.time });
    this.steps = MARKET.steps;
    this.stalls = [];
    this.fly = [];
    this.build();
    this.ents.forEach((e) => { e.z = 2.4; });
  }

  get title() { return t('market.title'); }
  get hint() { return t('market.hint'); }
  howto() {
    return `<div class="edu-word" style="margin:8px 0">${coinHtml(5)}${coinHtml(1)}${coinHtml(1)} = 7 kr</div><div class="party-hint" style="margin-top:4px">${esc(t('market.how'))}</div>`;
  }

  build() {
    const g = this.group;
    const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 40), toon(COLORS.grass));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.12;
    ground.receiveShadow = true;
    const square = new THREE.Mesh(new RoundedBoxGeometry(HW * 2 + 1, 0.4, HD * 2 + 1.4, 3, 0.18), toon(0xf3dcae));
    square.position.set(0, -0.2, 0);
    square.receiveShadow = true;
    g.add(ground, square);
    // cobbles, in rings round the middle
    const stone = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.42, 0.46, 0.06, 7), toon(0xe6c88f), 90);
    const M = new THREE.Matrix4();
    const rand = seeded(12);
    for (let i = 0; i < 90; i++) { M.makeTranslation((rand() - 0.5) * (HW * 2 - 1), 0.01, (rand() - 0.5) * (HD * 2 - 1)); stone.setMatrixAt(i, M); }
    stone.receiveShadow = true;
    g.add(stone);
    for (let i = 0; i < 18; i++) {
      const tr = makeTree(rand, 1.2 + rand() * 0.6);
      const side = i % 3;
      tr.position.set(side === 0 ? -17 - rand() * 7 : side === 1 ? 17 + rand() * 7 : (rand() - 0.5) * 36, -0.1, side === 2 ? -12 - rand() * 6 : -8 + rand() * 12);
      g.add(tr);
    }
    for (let i = 0; i < 5; i++) { const c = makeCloud(rand, 2); c.position.set(-30 + i * 15, 11, -28); g.add(c); }
    // bunting along the back
    const flags = [0xff5d73, 0xffc93c, 0x3ddc97, 0x4cc9f0, 0x9b5de5, 0xff8c42];
    for (const s of [-1, 1]) { const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 5.2, 8), toon(COLORS.white)); pole.position.set(s * (HW + 0.2), 2.6, -HD - 0.6); g.add(pole); }
    for (let i = 0; i < 26; i++) {
      const u = (i + 0.5) / 26;
      const f = new THREE.Mesh(sharedGeo('mkFlag', () => new THREE.ConeGeometry(0.3, 0.6, 3)), toon(flags[i % 6]));
      f.rotation.x = Math.PI;
      f.position.set((u - 0.5) * (HW * 2 + 0.4), 4.9 - Math.sin(u * Math.PI) * 0.9, -HD - 0.6);
      g.add(f);
    }
    // the basket in the middle: what is bought flies into it
    const b = (this.basket = new THREE.Group());
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 0.95, 0.95, 20, 1, true), toon(0xc98a4b));
    bowl.material = toon(0xc98a4b).clone();
    bowl.material.userData = {}; // (its own copy: disposed with the round)
    bowl.material.side = THREE.DoubleSide;
    bowl.position.y = 0.48;
    bowl.castShadow = true;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.1, 20), toon(0xa8703a));
    base.position.y = 0.08;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.12, 8, 28), toon(0xe0a562));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.95;
    const handle = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.09, 8, 24, Math.PI), toon(0xe0a562));
    handle.position.y = 0.95;
    b.add(bowl, base, rim, handle);
    b.position.set(0, 0, -0.6);
    this.solids.push({ x: 0, z: -0.6, w: 2.1, d: 2.1 });
    this.goods = new THREE.Group();
    b.add(this.goods);
    g.add(b);
  }

  makeStall(offer, [x, z], i) {
    const g = new THREE.Group();
    const color = AWNING[i % AWNING.length];
    const add = (geo, c, px, py, pz) => { const m = new THREE.Mesh(geo, toon(c)); m.position.set(px, py, pz); m.castShadow = true; g.add(m); return m; };
    add(sharedGeo('mkCounter', () => new RoundedBoxGeometry(4.6, 1.1, 1.5, 2, 0.14)), 0xd99a62, 0, 0.55, 0);
    add(sharedGeo('mkTop', () => new RoundedBoxGeometry(4.9, 0.18, 1.75, 2, 0.08)), COLORS.icing, 0, 1.17, 0);
    for (const s of [-1, 1]) add(sharedGeo('mkPole', () => new THREE.CylinderGeometry(0.08, 0.08, 3.3, 8)), COLORS.white, s * 2.25, 1.65, -0.75);
    for (let k = 0; k < 7; k++) add(sharedGeo('mkAwning', () => new RoundedBoxGeometry(0.72, 0.18, 1.5, 2, 0.06)), k % 2 ? COLORS.white : color, -2.16 + k * 0.72, 3.3, -0.75).rotation.x = 0.4;
    const list = Object.entries(offer.items).flatMap(([k, n]) => Array(n).fill(k));
    list.forEach((k, j) => {
      const it = makeItem(k);
      it.scale.setScalar(1.25);
      it.position.set(-1.35 + (j - (list.length - 1) / 2) * 0.95 + (list.length > 1 ? 0.1 : 0), 1.25, 0.1);
      g.add(it);
    });
    const sign = new THREE.Group();
    const plate = new THREE.Mesh(sharedGeo('mkSign', () => new RoundedBoxGeometry(2.1, 1.35, 0.14, 2, 0.12)), toon(offer.deal ? 0xffe14a : COLORS.white));
    plate.castShadow = true;
    const face = new THREE.Mesh(sharedGeo('mkFace', () => new THREE.PlaneGeometry(2, 1.3)), textMaterial(offer.deal ? [[t('market.deal'), 0.42], [`${offer.price} kr`, 1]] : [`${offer.price} kr`], { w: 384, h: 256 }));
    face.position.z = 0.09;
    sign.add(plate, face);
    sign.position.set(1.2, 1.95, 0.35);
    sign.rotation.x = -0.35;
    g.add(sign);
    const mat = new THREE.Mesh(sharedGeo('mkMat', () => new RoundedBoxGeometry(4.4, 0.08, 1.7, 2, 0.04)), toon(color));
    mat.position.set(0, 0.05, 1.9);
    mat.receiveShadow = true;
    g.add(mat);
    g.position.set(x, 0, z);
    g.scale.setScalar(0.01);
    this.group.add(g);
    this.stalls.push({ offer, g, sign, mat, x, z, solid: { x, z, w: 4.8, d: 1.7 } });
  }

  prepare() { this.next(); }

  next() {
    const level = this.levelKey(this.turn);
    const more = { easy: 0, medium: 1, hard: 2 }[level] + this.grade - 1;
    this.trip = makeTrip(level, more, this.step < 2 ? 2 : 3);
    for (const s of this.stalls) this.group.remove(s.g);
    this.stalls = [];
    const spots = ORDER[this.trip.offers.length];
    this.trip.offers.forEach((o, i) => this.makeStall(o, SPOTS[spots[i]], i));
    this.solids = [this.solids[0], ...this.stalls.map((s) => s.solid)];
    this.refill();
    if (this.started) this.readList();
  }

  start() { this.started = true; this.readList(); }
  readList() { speak(`${this.listWords(this.trip.need)}. ${this.trip.purse} kroner`); }
  listWords(need) { return Object.entries(need).map(([k, n]) => `${n > 1 ? `${n} ` : ''}${t(`market.i.${k}`)}`).join(', '); }

  refill() {
    this.purse = this.trip.purse;
    this.got = {};
    this.goods.clear();
    for (const f of this.fly) this.group.remove(f.m);
    this.fly = [];
  }

  stallAt(e) { return this.stalls.find((s) => Math.abs(e.x - s.x) < 2.5 && e.z - s.z > 0 && e.z - s.z < 3.1); }

  buy(e, s) {
    const o = s.offer;
    if (o.price > this.purse) { this.say(e, t('market.poor'), 1.2); this.game.audio.play('bump'); return; }
    this.purse -= o.price;
    for (const [k, n] of Object.entries(o.items)) {
      this.got[k] = (this.got[k] || 0) + n;
      for (let i = 0; i < n; i++) {
        const m = makeItem(k);
        m.position.set(s.x - 1.3, 1.5, s.z);
        this.group.add(m);
        this.fly.push({ m, k, x: s.x - 1.3, z: s.z, t: -i * 0.15 });
      }
    }
    this.game.audio.play('coin');
    e.ch.squash(1.25);
    const left = missing(this.trip.need, this.got);
    if (!left.length) {
      this.flash = t('market.home');
      this.flashOk = true;
      this.flashT = 2;
      this.pause = 2;
      const spare = this.purse;
      this.right(0, 0);
      if (spare) this.say(e, t('market.left', { n: spare }), 1.8, '#16a46a');
      if (!this.won) this.later(1.9, () => { if (this.live) this.next(); });
      return;
    }
    if ((waysToBuy(this.trip.need, this.trip.offers, this.got)[0] ?? Infinity) <= this.purse) return;
    // it can not be done any more: say so at once, and what is missing
    const x = this.listWords(Object.fromEntries(left.map(([k, n]) => [k, n - (this.got[k] || 0)])));
    this.flash = t('market.out', { x });
    this.flashOk = false;
    this.flashT = 3;
    this.pause = 3;
    if (this.wrong(t('market.lost', { n: this.trip.best }))) return;
    this.later(1.5, () => { if (this.live) { this.game.ui.toast(t('market.back'), 2400); this.game.audio.play('whoosh'); this.refill(); } });
  }

  tag(e) {
    const s = !this.pause && this.stallAt(e);
    return s ? esc(t('market.buy', { n: s.offer.price })) : '';
  }

  update(dt, playing) {
    this.tick(dt, playing);
    const go = playing && this.live;
    this.pause = Math.max(0, (this.pause || 0) - dt);
    this.flashT = Math.max(0, (this.flashT || 0) - dt);
    for (const e of this.ents) {
      const inp = this.walk(e, dt, go);
      const s = go && !this.pause && inp.aPressed ? this.stallAt(e) : null;
      if (s) this.buy(e, s);
    }
    this.apart();
    for (const e of this.ents) this.draw(e, dt);
    const near = new Set(go && !this.pause ? this.ents.map((e) => this.stallAt(e)) : []);
    for (const s of this.stalls) {
      s.g.scale.setScalar(THREE.MathUtils.lerp(s.g.scale.x, 1, Math.min(1, dt * 7)));
      s.sign.scale.setScalar(THREE.MathUtils.lerp(s.sign.scale.x, near.has(s) ? 1.25 : 1, Math.min(1, dt * 10)));
    }
    for (const f of [...this.fly]) {
      f.t += dt * 1.6;
      const k = THREE.MathUtils.clamp(f.t, 0, 1);
      f.m.visible = f.t > 0;
      f.m.position.set(THREE.MathUtils.lerp(f.x, 0, k), 1.5 + Math.sin(k * Math.PI) * 2.4 - k * 0.8, THREE.MathUtils.lerp(f.z, -0.6, k));
      f.m.rotation.y += dt * 6;
      if (k < 1) continue;
      this.fly.splice(this.fly.indexOf(f), 1);
      this.group.remove(f.m);
      const n = this.goods.children.length, a = n * 2.4;
      f.m.position.set(Math.cos(a) * 0.5, 0.45 + n * 0.05, Math.sin(a) * 0.5);
      f.m.scale.setScalar(0.85);
      this.goods.add(f.m);
      this.game.audio.play('land');
    }
    if (this.quiet || !this.trip) return;
    this.labelsNow(dt);
    const list = Object.entries(this.trip.need).map(([k, n]) => { const ok = (this.got[k] || 0) >= n; return `<span class="fin-want ${ok ? 'on' : ''}">${n > 1 ? `${Math.min(n, this.got[k] || 0)}/${n} ` : ''}${esc(t(`market.i.${k}`))}${ok ? ' ✓' : ''}</span>`; }).join('');
    const coins = coinsOf(this.purse).map(coinHtml).join('');
    this.hearted(esc(t('market.list')), `<div class="edu-word math">${this.flashT > 0 ? esc(this.flash) : list}</div><div class="fin-purse"><b>${esc(t('market.purse', { n: this.purse }))}</b> ${coins}</div>`, this.flashT > 0 && this.flashOk);
  }
}
