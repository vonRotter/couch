import * as THREE from 'three';
import { t } from '../../core/i18n.js';
import { nameList } from '../../core/coop.js';
import { say as speak } from '../../core/voice.js';
import './strings17.js';
import { fromSave, guestGot, takeGuestNews, GUEST_GAMES, GUEST_EVENTS, GUEST_WON } from '../../core/guestlink.js';
import { markA11y } from '../../core/outline.js';
import { hourOf } from './save.js';
import { dayKey, dayIndex, dayRand } from './calendar.js';
import { heightAt } from './map.js';
import {
  makeStarTree, makeTreeRing, makeEchoStone, makeBeacon, makePod, freeFused,
  makeGlobe, paintWorld, landAt, tinyTreeGeo, TREE_MAT, makeWorldExtras, makeWorldStand, makeTinyClouds, WORLD_R,
} from './models12.js';
import { EmberPup } from './emberpup.js';
import { CliffPaint } from './cliffpaint.js';

// Things from the other worlds: what you do in a guest game (the Game Hall's cabinets) shows on your own island
// (core/guestlink.js reads what they tell us). One thing per game comes when you have won that whole game (GUEST_WON;
// not before), with everything you did there on it; what you do later adds to that same thing, never a new object each:
//   Soulspire     a CINDERPUP that lives by the cottage (emberpup.js)
//   Starhop       a STAR TREE south of the field: water it, it grows over days, then bears star fruit; a ring of light
//                 (hyperdrive), star lights and a wish a night (party), an echo stone that sings (stones), sprinklers (Bolt)
//   Starlite      the PAINTED CLIFF behind Aunt Hazel's: throw paint, a colour per mission (cliffpaint.js)
//   Foothold      a BEACON on the beach by the café: calls a supply pod every few days; lamps, flag, better pods
//   Beanopocene   a TINY WORLD that floats on the hill by the garage: plant a tree a day and it turns green; a town, a
//                 field of flowers, a wonder
// How it arrives: at most once a visit, whatever has come. The things stand there at once; when you are out walking and
// nothing else is going on, the view goes to one of them for a moment ([B] skips) with one line, and one letter in the
// mailbox tells about all of it. One villager mentions it, once (village.js 'worlds').
// Save: S.from (core/guestlink.js) = { got: { game: [events] }, at: { game: [x, z] }, seen, show: [games to show], and a
// part per thing: pup, tree, wall, mast, world }.

/** Where each thing stands (if something of yours is there already, the nearest clear spot), and the room it needs. */
export const WORLDS = {
  soulspire: { icon: '🔥', x: -18, z: -11, r: 0.95 },
  starhop: { icon: '⭐', x: -3, z: 5, r: 1.3 },
  starlite: { icon: '🎨', x: 1.5, z: -29.5, r: 0.5 },
  foothold: { icon: '📡', x: -19, z: 35, r: 1.4 },
  beanopocene: { icon: '🌍', x: 36.4, z: -0.4, r: 1.5 },
};
const LOOK_EVERY = 10; // seconds between looks for news while you are here
const GLIMPSE = 3.6;

const near = (P, at, r) => Math.hypot(P.x - at.x, P.z - at.z) < r;
/** A small save part of its own (mended if needed). */
const part = (F, k) => { if (!F[k] || typeof F[k] !== 'object') F[k] = {}; return F[k]; };

export class OtherWorlds {
  constructor(host) {
    this.host = host;
    this.t = 0;
    this.lookT = LOOK_EVERY;
    this.calm = 0;
    this.pup = new EmberPup(host, this);
    this.tree = new StarTree(host, this);
    this.paint = new CliffPaint(host, this);
    this.mast = new Beacon(host, this);
    this.world = new TinyWorld(host, this);
    this.things = { soulspire: this.pup, starhop: this.tree, starlite: this.paint, foothold: this.mast, beanopocene: this.world };
    fromSave(host.save);
    this.build(GUEST_GAMES.filter((g) => this.has(g)));
    this.takeNews();
  }

  get F() { return fromSave(this.host.save); }
  /** Has anything (or this event) come from a game? */
  has(game, event = null) { return guestGot(this.host.save, game, event); }

  /** Where a thing stands (found once, then kept). extra: a second spot next to it (the echo stone, the pod). */
  at(game, extra = null, dx = 0, dz = 0, r = 0.5) {
    const F = this.F, W = WORLDS[game], k = extra || game, v = F.at[k];
    if (Array.isArray(v) && Number.isFinite(v[0]) && Number.isFinite(v[1])) return { x: v[0], z: v[1] };
    const base = extra ? this.at(game) : W, map = this.host.map;
    // (not on what you have built in your yard either, flat things too)
    map.spotClear(base.x, base.z); // (makes the list of places to keep clear)
    const keep = map.keepOut;
    map.keepOut = [...keep, ...(this.host.save.yard || []).map((p) => ({ x: p.x, z: p.z, r: 0.5, why: 'yard' }))];
    const q = map.findSpot(base.x + dx, base.z + dz, extra ? r : W.r);
    map.keepOut = keep;
    F.at[k] = [+q.x.toFixed(2), +q.z.toFixed(2)];
    this.host.markDirty();
    return { x: F.at[k][0], z: F.at[k][1] };
  }

  /** On a guest game's cabinet: that something comes home for winning it all; once won, how much has come (' · ⭐ 4/5'). */
  cabinetInfo(game) {
    if (!GUEST_EVENTS[game]) return '';
    const n = this.F.got[game]?.length;
    return ` · ${n ? `⭐ ${n}/${GUEST_EVENTS[game].length}` : t('wo.prize')}`;
  }

  /** Is this on top of one of the things (decorating the yard)? */
  blocks(x, z) { return GUEST_GAMES.some((g) => this.has(g) && Math.hypot(x - this.at(g).x, z - this.at(g).z) < WORLDS[g].r + 0.4); }

  /** Put up (or bring up to date) these games' things. */
  build(games) {
    this.kept ||= new Set();
    for (const g of games) {
      const at = this.at(g);
      this.things[g].build();
      // nothing else turns up on top of it
      if (!this.kept.has(g)) { this.kept.add(g); this.host.map.addKeepOut(at.x, at.z, WORLDS[g].r + 0.3, `world:${g}`); }
    }
  }

  // ---------- news from the guest games ----------

  /** Look for news: everything new comes at once, with one letter and (later) one look. Returns what came. */
  takeNews() {
    const host = this.host, S = host.save, id = host.game.solo?.profile?.id;
    if (!S.intro || !id) return [];
    const news = takeGuestNews(id, S);
    if (!news.length) return news;
    this.build(news.map((n) => n.game));
    const F = this.F;
    for (const n of news) delete F.seen[n.game];
    // the look: at the most important first arrival, else at the newest addition
    F.show = [...new Set([...news.filter((n) => n.first).map((n) => n.game), ...news.map((n) => n.game), ...F.show])];
    F.fresh = [...new Set([...news.filter((n) => n.first).map((n) => n.game), ...(F.fresh || [])])];
    const items = [];
    const got = (g, e) => news.some((n) => n.game === g && n.events.includes(e));
    if (got('starhop', 'hyperdrive')) items.push(['starfruitSeed', 3]);
    if (got('starhop', 'bolt')) items.push(['sprinkler', 2]);
    // one letter for all of it (a letter still unread grows)
    const old = S.mail.find((m) => m.id === 'worlds');
    if (old) { old.news = [...(old.news || []), ...news]; old.items = [...(old.items || []), ...items]; }
    else S.mail.push({ id: 'worlds', from: 'worlds', news, ...(items.length ? { items } : {}) });
    host.village?.note('worlds', { what: `@wo.what.${F.show[0]}` });
    // the whole save at once: what has come and what it brought are never apart
    host.markDirty();
    host.flush();
    return news;
  }

  /** The letter's lines: what came first; a few additions in words, many of them in one line a game. */
  static letterVars(r) {
    const news = Array.isArray(r.news) ? r.news : [], n = news.reduce((a, x) => a + x.events.length, 0), out = [];
    // a child who has played for months: one sentence for all of it
    const firsts = news.filter((x) => x.first).map((x) => x.game);
    if (firsts.length > 2) return { lines: t('wl.all', { list: nameList(firsts.map((g) => t(`wl.s.${g}`))) }) };
    for (const x of news) {
      if (x.first) out.push(t(`wl.g.${x.game}`));
      const own = x.events.filter((e) => !(x.first && GUEST_WON[x.game]?.includes(e))); // (the win itself: the line above says it)
      if (!x.first || n <= 3) for (const e of own.slice(-2)) out.push(t(`wl.e.${x.game}.${e}`));
    }
    return { lines: out.join(' ') };
  }

  /** Is this a good moment for the look: out walking, nothing else going on? */
  quiet() {
    const h = this.host, P = h.player;
    return h.mode === 'walk' && !!P && !P.air && !h.indoors && (h.hallCam || 0) < 0.05 && !h.isle2?.here() && !h.camView && !h.hud.cinemaOn && !h.dlg && !h.helpEl && !h.panelOpen
      && !h.launching && !h.toasts?.texts.length && !(h.hops?.run && !h.hops.run.done) && !h.emotes?.anyOpen();
  }

  startGlimpse() {
    const host = this.host, F = this.F, games = F.show.filter((g) => WORLDS[g] && this.has(g)), g = games[0];
    F.show = [];
    const first = (F.fresh || []).includes(g);
    F.fresh = [];
    host.markDirty();
    if (!g) return;
    const text = t(`${first ? 'wo.t' : 'wo.t2'}.${g}`);
    this.glimpse = { g, t: 0, text: games.length > 1 ? t('wo.more', { text }) : text, first };
    host.mode = 'glimpse';
    host.hud.setCinema(true);
    host.hud.setPrompt('');
  }

  updateMode(mode, inp, panel, dt) {
    if (mode === 'paint') { this.paint.updateMode(inp, dt); return; }
    if (mode !== 'glimpse') return;
    const host = this.host, G = this.glimpse;
    if (!G) { this.endGlimpse(); return; }
    const was = G.t;
    G.t += dt;
    const at = this.at(G.g), y = heightAt(at.x, at.z), k = Math.min(1, G.t / GLIMPSE), wall = G.g === 'starlite';
    const look = wall ? this.paint.point(0.5, 0.45) : new THREE.Vector3(at.x, y + (G.g === 'foothold' ? 2.1 : 1), at.z);
    const back = (G.g === 'foothold' ? 9.5 : 7) - k * 1.2;
    host.camView = { pos: new THREE.Vector3(look.x + 1.2 - k * 1.6, look.y + back * 0.55, look.z + back), look, fov: 42 };
    if (wall) host.camView = this.paint.view(1.5 - k * 1.5);
    if (was < 0.55 && G.t >= 0.55) {
      const top = look.clone();
      host.puffs.burst(top, 0xffffff, { count: 12, speed: 3.5, size: 0.32 });
      host.confetti.burst(top.setY(top.y + 0.6), 0, { count: G.first ? 40 : 22, speed: 5, up: 5, life: 1.5, gravity: -6, colors: [0xffd23f, 0xff7eb6, 0x4cc9f0, 0xffffff] });
      host.game.audio.play(G.first ? 'fanfare' : 'star');
      host.hud.setPrompt(`${WORLDS[G.g].icon} ${G.text}`); // (not a toast: those wait in line, and this belongs to the picture)
      speak(G.text, 'narrator');
      if (G.g === 'soulspire') { this.pup.hop = 3; this.pup.wag = 3; this.pup.bark(); }
    }
    if (G.t > GLIMPSE || (G.t > 0.8 && (inp.aPressed || inp.bPressed || inp.cPressed))) this.endGlimpse();
  }

  endGlimpse() {
    const host = this.host;
    this.glimpse = null;
    host.camView = null;
    host.hud.setCinema(false);
    host.hud.setPrompt('');
    if (host.mode === 'glimpse') host.mode = 'walk';
    host.snapCamera?.();
  }

  // ---------- the hub's hooks (odd.js) ----------

  newDay(at) { for (const g of GUEST_GAMES) if (this.has(g)) this.things[g].newDay?.(at); }

  tick(at) {
    if (--this.lookT <= 0) { this.lookT = LOOK_EVERY; if (this.host.mode === 'walk' && this.takeNews().length) this.host.mailToast(); }
    const P = this.host.player, F = this.F;
    for (const g of GUEST_GAMES) {
      if (!this.has(g)) continue;
      this.things[g].tick?.(at);
      if (P && !F.seen[g] && near(P, this.at(g), 5)) { F.seen[g] = 1; this.host.markDirty(); }
    }
  }

  interactions(P, out, nm) {
    if (this.host.isle2?.here()) return false;
    for (const g of ['starhop', 'starlite', 'foothold', 'beanopocene', 'soulspire']) if (this.has(g) && this.things[g].interactions(P, out, nm)) return true;
    return false;
  }

  /** The places on the map. */
  markers() { return GUEST_GAMES.filter((g) => this.has(g)).map((g) => { const at = this.at(g); return { key: `wo:${g}`, kind: 'place', icon: WORLDS[g].icon, name: t(`map.a.wo.${g}`), x: at.x, z: at.z, tx: at.x, tz: at.z + 1.4 }; }); }

  /** Today on the map: what is new and you have not been to yet. */
  mapItems() { return GUEST_GAMES.filter((g) => this.has(g) && !this.F.seen[g]).map((g) => ({ key: `wo:${g}`, icon: WORLDS[g].icon, name: t(`map.a.wo.${g}`), ...this.at(g) })); }

  onJump(P) { if (this.has('soulspire')) this.pup.onJump(P); }
  onEmote(kind, P) { return this.has('soulspire') ? this.pup.onEmote(kind, P) : 0; }

  update(dt) {
    this.t += dt;
    for (const g of GUEST_GAMES) if (this.has(g)) this.things[g].update(dt);
    // the look, once you have been out walking for a moment
    this.calm = this.F.show.length && this.t > 1.5 && this.quiet() ? this.calm + dt : 0;
    if (this.calm > 1.4) { this.calm = 0; this.startGlimpse(); }
  }

  dispose() {
    if (this.glimpse) this.endGlimpse();
    this.paint.dispose();
  }
}

/** Put a model on the ground at a spot (the scene's, outlined like other things you use). */
function put(host, obj, at, y = 0) {
  obj.position.set(at.x, heightAt(at.x, at.z) + y, at.z);
  markA11y(obj, 'item');
  host.scene.add(obj);
  return obj;
}

// ---------- Starhop: the star tree ----------

const STAGE_AT = [0, 1, 3, 6]; // growth points for a sprout, a sapling, a tree: a day is one, a day you water it one more
const FRUIT_DAYS = 2, FRUIT_MAX = 3;

/** Save (S.from.tree): { since (day it came), care (days watered), day (watered last), pick (day the fruit started), wish (night) }. */
class StarTree {
  constructor(host, worlds) { this.host = host; this.worlds = worlds; this.t = 0; this.shake = 0; }

  get T() {
    const T = part(this.worlds.F, 'tree'), di = dayIndex();
    if (!Number.isFinite(T.since) || T.since > di + 1) T.since = di;
    if (!(T.care >= 0)) T.care = 0;
    return T;
  }
  get points() { return Math.max(0, dayIndex() - this.T.since) + this.T.care; }
  get stage() { const p = this.points; let s = 0; while (s < 3 && p >= STAGE_AT[s + 1]) s++; return s; }
  /** Ripe fruit now (a full-grown tree starts with all of them; then one every other day). */
  get fruits() {
    const T = this.T, di = dayIndex();
    if (this.stage < 3) return 0;
    if (!Number.isFinite(T.pick) || T.pick > di) T.pick = di - FRUIT_DAYS * FRUIT_MAX;
    return Math.min(FRUIT_MAX, Math.floor((di - T.pick) / FRUIT_DAYS));
  }

  build() {
    const host = this.host, at = this.worlds.at('starhop'), st = this.stage, fr = this.fruits, lights = this.worlds.has('starhop', 'party');
    const sig = `${st}|${fr}|${lights}`;
    if (this.sig !== sig) {
      this.sig = sig;
      freeFused(this.g); this.g?.removeFromParent();
      this.g = put(host, makeStarTree(st, { fruits: fr, lights }), at);
    }
    if (st >= 2 && !this.obs) this.obs = host.map.circObs(at.x, at.z, 0.32);
    if (this.obs) this.obs.x = st >= 2 ? at.x : 1e5;
    if (this.worlds.has('starhop', 'hyperdrive') && !this.ring) { this.ring = makeTreeRing(); host.scene.add(this.ring); }
    if (this.ring) { const k = [0.42, 0.42, 0.62, 1][st]; this.ring.scale.setScalar(k); this.ring.position.set(at.x, heightAt(at.x, at.z) + [0.35, 0.6, 1.2, 2.05][st], at.z); }
    if (this.worlds.has('starhop', 'stones') && !this.stone) {
      const q = this.stoneAt = this.worlds.at('starhop', 'echo', 2.1, 0.7, 0.6);
      this.stone = put(host, makeEchoStone(), q);
      host.map.circObs(q.x, q.z, 0.34);
      host.map.addKeepOut(q.x, q.z, 0.9, 'world:echo');
    }
  }

  tick() { this.build(); }
  newDay() { this.build(); }

  interactions(P, out, nm) {
    if (this.stoneAt && near(P, this.stoneAt, 1.25)) { out.b = { text: nm('st.h.echo'), fn: () => this.sing() }; return true; }
    if (!near(P, this.worlds.at('starhop'), 1.7)) return false;
    const T = this.T, n = this.fruits, h = this.host.forceHour ?? hourOf(), night = h >= 20 || h < 6;
    const bump = () => { this.shake = 0.5; this.host.game.audio.play('bump'); };
    if (n > 0) out.b = { text: nm('st.h.pick', { n }), fn: () => this.pickFruit() };
    else if (this.stage === 3 && night && this.worlds.has('starhop', 'party') && T.wish !== dayKey()) out.b = { text: nm('st.h.wish'), fn: () => this.wish() };
    else if (this.stage < 3 && T.day !== dayKey()) out.b = { text: nm('st.h.care'), fn: () => this.care() };
    else out.b = { text: t(this.stage < 3 ? 'st.h.wait' : 'st.h.none'), fn: bump };
    return true;
  }

  top(y = 1) { const at = this.worlds.at('starhop'); return new THREE.Vector3(at.x, heightAt(at.x, at.z) + y, at.z); }

  care() {
    const host = this.host, T = this.T, was = this.stage;
    T.day = dayKey();
    T.care++;
    host.puffs.burst(this.top(0.9), 0x6fd0ff, { count: 12, speed: 2, up: 1, size: 0.18, life: 0.7, gravity: -10 });
    host.game.audio.play('bubble');
    this.shake = 0.6;
    if (this.stage > was) {
      host.later(0.45, () => { this.build(); this.shake = 0.8; host.confetti.burst(this.top(1.4), 0, { count: 24, speed: 4, up: 4, life: 1.2, gravity: -6, colors: [0xffe14a, 0x7ce6c0, 0xffffff] }); host.game.audio.play('star'); });
      host.game.ui.toast(t('st.t.care'), 1800);
    }
    host.markDirty();
  }

  pickFruit() {
    const host = this.host, n = this.fruits;
    if (!n) return;
    this.T.pick = dayIndex();
    this.shake = 0.8;
    host.confetti.burst(this.top(1.7), 0, { count: 20, speed: 3.5, up: 3, life: 1, gravity: -8, colors: [0xffe14a, 0xfff3b0] });
    host.game.audio.play('star');
    host.giveItems([['starfruit', n]]);
    this.build();
    host.markDirty();
  }

  /** A wish at night (once): the lights fly up, and one star answers. */
  wish() {
    const host = this.host;
    this.T.wish = dayKey();
    const top = this.top(2.4);
    for (let k = 0; k < 3; k++) host.later(k * 0.35, () => host.confetti.burst(top, 0, { count: 16, speed: 2.5, up: 9, life: 2.2, gravity: -1.5, colors: [0xffffff, 0xff9fd0, 0x9fe6ff, 0xfff3b0] }));
    const A = host.game.audio;
    if (A.ctx && !A.muted) [523, 659, 784, 1047].forEach((f, i) => A.tone(f, 0.5, { type: 'sine', vol: 0.07, delay: i * 0.18 }));
    host.later(1.3, () => { host.giveItems([['starBit', 2]], true); host.game.ui.toast(t('st.t.wish', { item: `2 ${t('isl.i.starBit')}` }), 2600); host.game.audio.play('star'); });
    host.markDirty();
  }

  /** The echo stone's tune: five notes, another tune each day. */
  sing() {
    const A = this.host.game.audio, S = [392, 440, 523, 587, 659, 784, 880], day = dayKey();
    this.hum = 2.2;
    if (A.ctx && !A.muted) for (let i = 0; i < 5; i++) { const f = S[Math.floor(dayRand(`echo:${day}:${i}`) * S.length)]; A.tone(f, 0.7, { type: 'sine', vol: 0.09, delay: i * 0.34 }); A.tone(f * 2, 0.5, { type: 'sine', vol: 0.025, delay: i * 0.34 + 0.12 }); }
    for (let i = 0; i < 5; i++) this.host.later(i * 0.34, () => { this.shake = Math.max(this.shake, 0.35); this.host.puffs.burst(new THREE.Vector3(this.stoneAt.x, heightAt(this.stoneAt.x, this.stoneAt.z) + 1.1, this.stoneAt.z), 0x9ff0ff, { count: 4, speed: 1.4, up: 2, size: 0.13, life: 0.8, gravity: 0 }); });
  }

  update(dt) {
    if (!this.g) return;
    this.t += dt;
    this.shake = Math.max(0, this.shake - dt);
    this.g.rotation.z = Math.sin(this.t * 1.3) * 0.012 + Math.sin(this.t * 24) * this.shake * 0.05;
    if (this.ring) { this.ring.rotation.y += dt * 0.5; this.ring.rotation.z = 0.28 + Math.sin(this.t * 0.6) * 0.04; }
    if (this.stone) { this.hum = Math.max(0, (this.hum || 0) - dt); this.stone.scale.y = 1 + Math.sin(this.t * 18) * Math.min(1, this.hum) * 0.05; }
  }
}

// ---------- Foothold: the beacon ----------

const POD_FALL = 4.2;

/** Save (S.from.mast): { next (the day the next pod can come), pod (1: one stands there), n (pods opened) }. */
class Beacon {
  constructor(host, worlds) { this.host = host; this.worlds = worlds; this.t = 0; }

  get M() { const M = part(this.worlds.F, 'mast'); if (!Number.isFinite(M.next)) M.next = 0; if (!(M.n >= 0)) M.n = 0; return M; }
  /** Missions held: lamps lit, and better pods. */
  get lamps() { return ['held1', 'held2', 'held3'].filter((e) => this.worlds.has('foothold', e)).length; }
  /** Where the pod lands: next to the beacon, on open ground. */
  get podAt() { return this.worlds.at('foothold', 'pod', 0.4, 2.8, 0.9); }
  daysLeft() { const d = this.M.next - dayIndex(); return d > 5 ? 1 : Math.max(0, d); } // (a clock set back never locks it)

  build() {
    const host = this.host, at = this.worlds.at('foothold'), flag = this.worlds.has('foothold', 'campaign'), sig = `${this.lamps}|${flag}`;
    if (this.sig !== sig) {
      this.sig = sig;
      freeFused(this.g); this.g?.removeFromParent();
      this.g = put(host, makeBeacon(this.lamps, flag), at);
      if (!this.obs) this.obs = host.map.circObs(at.x, at.z, 0.62);
    }
    if (!this.pod) {
      const q = this.podAt;
      this.pod = put(host, makePod(), q);
      this.podObs = host.map.circObs(1e5, q.z, 0.52);
      host.map.addKeepOut(q.x, q.z, 1.0, 'world:pod');
      this.land(false);
    }
  }

  /** The pod stands (or not); it is only in the way once you are clear of it. */
  land(boom = true) {
    this.fall = null;
    const on = !!this.M.pod, q = this.podAt;
    this.pod.visible = on;
    this.pod.userData.chute.visible = false;
    this.pod.position.y = heightAt(q.x, q.z);
    this.pod.rotation.set(0, 0, 0);
    if (boom && on) { this.host.puffs.burst(new THREE.Vector3(q.x, heightAt(q.x, q.z) + 0.3, q.z), 0xf0e0b0, { count: 16, speed: 4, size: 0.35 }); this.host.game.audio.play('land'); }
  }

  interactions(P, out, nm) {
    const M = this.M, q = this.podAt;
    if (M.pod && !this.fall && near(P, q, 1.5)) { out.b = { text: nm('bc.h.open'), fn: () => this.open() }; return true; }
    if (!near(P, this.worlds.at('foothold'), 1.8)) return false;
    const d = this.daysLeft(), no = () => this.host.game.audio.play('bump');
    if (this.fall) out.b = { text: t('bc.h.falling'), fn: no };
    else if (M.pod) return false;
    else if (d > 0) out.b = { text: t(d === 1 ? 'bc.h.wait.1' : 'bc.h.wait.2', { n: d }), fn: no };
    else out.b = { text: nm('bc.h.call'), fn: () => this.call() };
    return true;
  }

  call() {
    const host = this.host, M = this.M, A = host.game.audio;
    M.pod = 1; // (it is yours from now on: a reload finds it standing there)
    M.next = dayIndex() + (this.worlds.has('foothold', 'campaign') ? 2 : 3);
    this.fall = { t: 0 };
    this.pod.visible = this.pod.userData.chute.visible = true;
    this.pod.position.y = 60;
    if (A.ctx && !A.muted) [880, 660, 880].forEach((f, i) => A.tone(f, 0.12, { type: 'sine', vol: 0.08, delay: i * 0.18 }));
    host.game.ui.toast(t('bc.t.call'), 1600);
    host.markDirty();
  }

  open() {
    const host = this.host, M = this.M, k = this.lamps, q = this.podAt;
    if (!M.pod) return;
    M.pod = 0;
    M.n++;
    const items = [['wood', 3 + 2 * k], ['stone', 2 + k * 2]];
    if (this.worlds.has('foothold', 'campaign')) items.push(M.n % 2 ? ['mysterySeed', 2] : ['goldenAcorn', 1]);
    host.confetti.burst(new THREE.Vector3(q.x, heightAt(q.x, q.z) + 0.9, q.z), 0, { count: 26, speed: 4, up: 5, life: 1.2, gravity: -7, colors: [0xff8c42, 0x8affb0, 0xffffff] });
    host.game.audio.play('star');
    host.giveItems(items);
    this.land(false);
    host.markDirty();
  }

  update(dt) {
    if (!this.g) return;
    this.t += dt;
    const u = this.g.userData, host = this.host, P = host.player, q = this.podAt;
    u.dish.rotation.y += dt * (this.fall ? 2.4 : 0.35);
    if (u.flag) { u.flag.rotation.y = Math.sin(this.t * 1.4) * 0.3 - 0.2; u.flag.scale.x = 1 + Math.sin(this.t * 3.1) * 0.05; }
    if (this.fall) {
      const f = this.fall;
      f.t += dt;
      const k = Math.min(1, f.t / POD_FALL), e = 1 - (1 - k) * (1 - k * 0.3); // (a little slower near the ground)
      this.pod.position.y = heightAt(q.x, q.z) + (1 - e) * 16;
      this.pod.rotation.set(Math.sin(this.t * 1.7) * 0.1 * (1 - k), this.t * 0.4, Math.sin(this.t * 2.1) * 0.12 * (1 - k));
      if (k >= 1) this.land();
    }
    // solid once it has landed and you are not under it (never in the way unseen, never holding you)
    const solid = this.M.pod && !this.fall;
    if (!solid) this.podObs.x = 1e5;
    else if (this.podObs.x > 1e4 && (!P || !near(P, q, 0.95))) this.podObs.x = q.x;
  }
}

// ---------- Beanopocene: the tiny world ----------

/** Spots for trees, spread over the land (the town's and the wonder's places stay free). */
const TREE_DIRS = (() => {
  const out = [], town = new THREE.Vector3(1, 0.35, 0.55).normalize(), wonder = new THREE.Vector3(-0.55, 0.62, 0.72).normalize();
  for (let i = 0; i < 160; i++) {
    const y = 1 - ((i + 0.5) / 160) * 2, a = i * 2.399963, r = Math.sqrt(1 - y * y), d = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    if (landAt(d) > 0.18 && d.angleTo(town) > 0.38 && d.angleTo(wonder) > 0.22) out.push(d);
  }
  // in an order that jumps about, so a few trees are already spread out; the upper half first (that is what you see)
  return out.map((d, i) => [((i * 37) % out.length) + (d.y < -0.1 ? 200 : 0), d]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, 32);
})();
const GREEN_AT = 10; // trees until it is green all over
const GREEN_TOAST = { 2: 1, 5: 2, 10: 3 };

/** Save (S.from.world): { trees, day (planted last) }. */
class TinyWorld {
  constructor(host, worlds) { this.host = host; this.worlds = worlds; this.t = 0; this.spin = 0.12; }

  get D() { const D = part(this.worlds.F, 'world'); D.trees = Math.max(0, Math.min(TREE_DIRS.length, Math.floor(D.trees) || 0)); return D; }

  build() {
    const host = this.host, at = this.worlds.at('beanopocene');
    if (!this.g) {
      put(host, makeWorldStand(), at);
      this.g = new THREE.Group(); // (it floats and turns)
      this.globe = makeGlobe();
      this.tilt = new THREE.Group();
      this.tilt.rotation.z = 0.22;
      this.body = new THREE.Group();
      this.trees = new THREE.InstancedMesh(tinyTreeGeo(), TREE_MAT, TREE_DIRS.length);
      this.trees.boundingSphere = new THREE.Sphere(new THREE.Vector3(), WORLD_R + 0.7); // (skipped when out of view)
      this.body.add(this.globe, this.trees);
      this.tilt.add(this.body);
      this.clouds = makeTinyClouds();
      this.g.add(this.tilt, this.clouds);
      put(host, this.g, at, 1.75);
      this.baseY = this.g.position.y;
      host.map.circObs(at.x, at.z, 0.86);
      this.green = this.D.trees / GREEN_AT;
      paintWorld(this.globe, Math.min(1, this.green));
    }
    const on = { win: this.worlds.has('beanopocene', 'win'), care: this.worlds.has('beanopocene', 'winCare'), wonder: this.worlds.has('beanopocene', 'wonder') };
    const sig = JSON.stringify(on);
    if (this.sig !== sig) {
      this.sig = sig;
      freeFused(this.extras); this.extras?.removeFromParent();
      this.extras = makeWorldExtras(on);
      this.body.add(this.extras);
    }
    this.placeTrees();
  }

  placeTrees() {
    const n = this.D.trees, m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const k = Math.min(1.5, 0.75 + (n - i) * 0.12) * (i === n - 1 && this.grow > 0 ? 1 - this.grow : 1); // (the older the bigger)
      m.compose(TREE_DIRS[i].clone().multiplyScalar(WORLD_R * 1.045), q.setFromUnitVectors(up, TREE_DIRS[i]), s.setScalar(Math.max(0.01, k)));
      this.trees.setMatrixAt(i, m);
    }
    this.trees.count = n;
    this.trees.instanceMatrix.needsUpdate = true;
  }

  interactions(P, out, nm) {
    if (!near(P, this.worlds.at('beanopocene'), 1.95)) return false;
    const D = this.D;
    out.b = D.day !== dayKey() && D.trees < TREE_DIRS.length ? { text: nm('tw.h.plant'), fn: () => this.plant() } : { text: nm('tw.h.spin'), fn: () => this.whirl() };
    return true;
  }

  plant() {
    const host = this.host, D = this.D;
    D.day = dayKey();
    D.trees++;
    this.grow = 1;
    // turn the new tree to the front, so you see it grow
    const d = TREE_DIRS[D.trees - 1];
    this.turnTo = -Math.atan2(d.x, d.z);
    this.placeTrees();
    host.game.audio.play('bubble');
    host.later(0.5, () => { host.game.audio.play('star'); host.puffs.burst(new THREE.Vector3(this.g.position.x, this.baseY + d.y, this.g.position.z + 1.1), 0x7fd65a, { count: 8, speed: 1.8, up: 2, size: 0.15, life: 0.6 }); });
    const g = GREEN_TOAST[D.trees];
    if (g) host.later(1.2, () => { host.game.ui.toast(t(`tw.t.green.${g}`), 2600); host.game.audio.play('fanfare'); });
    host.markDirty();
  }

  whirl() { this.spin = Math.min(9, this.spin + 4.5); this.turnTo = null; this.host.game.audio.play('whoosh'); }

  update(dt) {
    if (!this.g) return;
    this.t += dt;
    this.g.position.y = this.baseY + Math.sin(this.t * 0.9) * 0.07;
    this.spin += (0.12 - this.spin) * Math.min(1, dt * 0.7);
    if (this.turnTo !== null && this.turnTo !== undefined) {
      const y = this.body.rotation.y, d = Math.atan2(Math.sin(this.turnTo - y), Math.cos(this.turnTo - y));
      this.body.rotation.y = y + d * Math.min(1, dt * 5);
      if ((this.turnT = (this.turnT || 0) + dt) > 3) { this.turnTo = null; this.turnT = 0; }
    } else this.body.rotation.y += this.spin * dt;
    this.clouds.rotation.y += dt * (0.08 + this.spin * 0.4);
    if (this.grow > 0) { this.grow = Math.max(0, this.grow - dt * 1.1); this.placeTrees(); }
    // the ground turns greener little by little
    const want = this.D.trees / GREEN_AT;
    if (Math.abs(this.green - want) > 0.001 && (this.paintT = (this.paintT || 0) - dt) <= 0) {
      this.paintT = 0.12;
      this.green += THREE.MathUtils.clamp(want - this.green, -0.02, 0.02);
      paintWorld(this.globe, Math.min(1, this.green));
    }
  }
}

