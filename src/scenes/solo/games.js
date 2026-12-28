import * as THREE from 'three';
import { timingScale, struggle, overcame } from '../../core/assist.js';
import { report as passportReport } from '../../core/passport.js';
import { t, tFor } from '../../core/i18n.js';
import { esc } from '../../core/ui.js';
import { say as speak } from '../../core/voice.js';
import { now, hourOf, give } from './save.js';
import { dayKey, dayRand } from './calendar.js';
import { heightAt, SEA_Y, bake } from './map.js';
import { mesh, sph } from './models.js';
import { makeLeafPile, makeSnowFort, makeSnowball, makeFlatStone, makeStonePile, makeKite, makeKiteStand } from './models9.js';
import { makeBush } from '../../core/world.js';
import './stringsplay.js';

// Island mini-games (the owner's "More fun" list):
// - Skipping stones on the beach: [B] at the pile of flat stones, then [B] again when the bar is in the green, and
//   [B] each time the stone touches the water to keep it going. Bells on buoys out there give two more skips.
// - Kite flying on kite hill: [B] at the kite stand; the stick keeps the kite in the ring of wind for 30 seconds and
//   darts out for stars. With a better best come a gull, gusts, and new kites.
// - Hide-and-seek with Mumble (he asks when you talk to him; play.js): count to five, then find the bush that
//   giggles at the meadow within a minute. The more often you find him, the more he does: frogs that rustle in
//   other bushes, and a dash to a new bush when you get near.
// - A snowball fight with Pip in winter weeks (she asks; play.js): [B] throws, jump over her snowballs (a ring
//   on the snow shows where one lands). Three hits in a row: a huge one. Every win makes her a better opponent.
// - Leaf piles in autumn weeks: jump into one (from a hop) and it bursts; some hide a little something.
// Rewards are small (coins, a seed, friendship); nothing is ever lost.

export const PILE = { x: 25.6, z: 40.2, face: { x: 0.35, z: 1 } }; // skipping stones (throw toward the sea)
export const KITE = { x: 13.4, z: -25.6 }; // the kite stand on kite hill
const HIDE = [[51.8, -7.6], [53.4, -11.6], [48.6, -13.6], [44.8, -9.4], [51.2, -13.0], [43.2, -12.6]]; // bushes at the meadow
export const LEAF_PILES = [[-3.7, -13.4], [2.5, -11.6], [1.5, 22.5], [6.2, 15.2], [33.5, 21.5], [-6.2, 16.4], [36.6, -6.2], [30.4, -6.8]];
export const ARENA = { x0: 22.8, x1: 28.8, them: 23.6, fort: 24.6, me: 31.1, myFort: 30.1 }; // the snowball fight, on the meadow south of the fairground
const ARENA_X = (ARENA.x0 + ARENA.x1) / 2;
const SKIP_SWEET = [0.72, 0.9];
/** The green part of the skipping meter: wider with forgiving timing ("Help me play"), around the same middle. */
const sweetFor = (p) => { const k = timingScale(p), mid = 0.81, h = 0.09 * k; return [mid - h, Math.min(0.99, mid + h)]; };
const DOT_GEO = new THREE.CircleGeometry(0.13, 12), LAND_GEO = new THREE.RingGeometry(0.62, 0.8, 26), WIND_GEO = new THREE.TorusGeometry(1.2, 0.035, 6, 40);
const MAX_SKIPS = 25;
const KITES = [0xff5d73, 0x4cc9f0, 0xffd23f, 0x9b5de5]; // (a new one at each KITE_AT points)
const KITE_AT = [25, 35, 45];
const kiteLevel = (best) => KITE_AT.filter((n) => best >= n).length;
const RIPPLE_GEO = new THREE.RingGeometry(0.75, 1, 28);
/** A five-pointed star (the ones the kite catches). */
let starShape = null;
function starGeo() {
  if (starShape) return starShape;
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 0.17 : 0.38; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  s.closePath();
  return (starShape = new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }));
}
const CSS = `.isl-meter { left: 50%; bottom: 24vh; transform: translateX(-50%); width: min(420px, 60vw); height: 26px; border-radius: 999px; background: rgba(255,255,255,.9);
  box-shadow: 0 3px 0 rgba(43,35,64,.2); overflow: hidden; }
.isl-meter .sweet { position: absolute; top: 0; bottom: 0; background: #8ddf4a; }
.isl-meter .needle { position: absolute; top: -2px; bottom: -2px; width: 8px; margin-left: -4px; background: #2b2340; border-radius: 4px; }`;

export class IslandGames {
  constructor(host) {
    this.host = host;
    const S = host.save;
    if (!S.games) S.games = {};
    const G = S.games;
    for (const [k, v] of Object.entries({ skipBest: 0, kiteBest: 0, hide: { day: '', n: 0, found: 0 }, snow: { day: '', wins: 0 }, leaves: { day: '', done: [] } })) if (G[k] === undefined) G[k] = v;
    if (!document.getElementById('isl-games-style')) {
      const el = document.createElement('style');
      el.id = 'isl-games-style';
      el.textContent = CSS;
      document.head.appendChild(el);
    }
    this.el = document.createElement('div');
    this.el.className = 'isl-hop';
    this.el.style.display = 'none';
    host.hud.root.appendChild(this.el);
    this.meter = document.createElement('div');
    this.meter.className = 'isl-meter';
    this.meter.style.display = 'none';
    this.meter.innerHTML = `<div class="sweet" style="left:${SKIP_SWEET[0] * 100}%;width:${(SKIP_SWEET[1] - SKIP_SWEET[0]) * 100}%"></div><div class="needle"></div>`;
    host.hud.root.appendChild(this.meter);
    const map = host.map;
    this.group = new THREE.Group();
    host.scene.add(this.group);
    // the pile of flat stones on the beach, the kite stand on the hill
    this.pile = makeStonePile();
    this.pile.position.set(PILE.x, heightAt(PILE.x, PILE.z), PILE.z);
    this.group.add(this.pile);
    this.stand = makeKiteStand();
    this.stand.position.set(KITE.x, heightAt(KITE.x, KITE.z), KITE.z);
    this.stand.rotation.y = -0.3;
    this.group.add(this.stand);
    map.longObs(KITE.x, KITE.z, -0.3, 0.35, 0.06); // (as wide as it looks: two posts and a bar)
    map.addKeepOut(PILE.x, PILE.z, 1.6, 'skipping stones');
    map.addKeepOut(KITE.x, KITE.z + 0.6, 1.6, 'kite stand');
    // Mumble's hiding bushes at the meadow
    const rnd = (() => { let s = 7; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
    this.bushes = HIDE.map(([x, z], i) => {
      const b = makeBush(rnd, 1.25);
      b.position.set(x, heightAt(x, z), z);
      b.rotation.y = i;
      this.group.add(b);
      map.circObs(x, z, 0.55);
      return { i, x, z, b, wig: 0 };
    });
    // autumn leaf piles
    const pile = bake(makeLeafPile()).group; // (one mesh per leaf color)
    this.piles = LEAF_PILES.map(([x, z], i) => {
      const g = pile.clone();
      g.position.set(x, heightAt(x, z), z);
      g.rotation.y = i * 1.3;
      g.visible = false;
      this.group.add(g);
      return { i, x, z, g, burst: 0 };
    });
    // winter snow forts for the snowball fight
    this.forts = [makeSnowFort(2.4), makeSnowFort(2.4)];
    this.forts[0].position.set(ARENA_X, heightAt(ARENA_X, ARENA.fort), ARENA.fort);
    this.forts[1].position.set(ARENA_X, heightAt(ARENA_X, ARENA.myFort), ARENA.myFort);
    for (const f of this.forts) { f.visible = false; this.group.add(f); }
    this.balls = [];
    this.marks = [];
    this.ripples = []; // skipping stones: ripple rings and floating counts
    this.nums = [];
    this.cur = null; // the mini-game with its own controls (mode 'game')
    this.hide = null;
    this.frogs = [];
    this.snow = null;
    this.t = 0;
    this.season = null;
  }

  get S() { return this.host.save; }
  get G() { return this.host.save.games; }

  tick() {
    const season = this.host.seasons.season;
    const today = dayKey();
    const L = this.G.leaves;
    if (L.day !== today) { L.day = today; L.done = []; }
    const isle = this.host.isle2?.here();
    for (const p of this.piles) p.g.visible = season === 'autumn' && !isle;
    for (const p of this.piles) if (!L.done.includes(p.i)) p.g.scale.setScalar(1); else p.g.scale.set(1.3, 0.25, 1.3);
    for (const f of this.forts) f.visible = season === 'winter';
    this.season = season;
  }

  // ---------- [B] ----------

  /** Things that take over [B] while a game runs (the snowball fight, hide-and-seek). */
  override(P, out, nm) {
    if (this.snow && !this.snow.done) { out.b = { text: nm('gm.h.throw'), fn: () => this.throwBall() }; return true; }
    if (this.hide && !this.hide.done) {
      const b = this.bushes.find((x) => Math.hypot(P.x - x.x, P.z - x.z) < 1.5);
      if (b) { out.b = { text: nm('gm.h.search'), fn: () => this.search(b) }; return true; }
    }
    return false;
  }

  interactions(P, out, nm) {
    if (Math.hypot(P.x - PILE.x, P.z - PILE.z) < 1.6) { out.b = { text: nm('gm.h.skip', { best: this.G.skipBest ? t('gm.bestSkips', { n: this.G.skipBest }) : '' }), fn: () => this.startSkip() }; return true; }
    if (Math.hypot(P.x - KITE.x, P.z - (KITE.z + 0.6)) < 1.6) { out.b = { text: nm('gm.h.kite'), fn: () => this.startKite() }; return true; }
    return false;
  }

  // ---------- skipping stones ----------

  startSkip() {
    const host = this.host, P = host.player;
    P.x = PILE.x - 0.6; P.z = PILE.z + 0.4;
    const f = PILE.face, L = Math.hypot(f.x, f.z);
    P.fx = f.x / L; P.fz = f.z / L;
    P.ch.face(P.fx, P.fz);
    host.mode = 'game';
    this.cur = { kind: 'skip', throws: 3, t: 0, phase: 'aim', best: 0, wait: 0.3, sweet: sweetFor(P.p), aim: 0, k: timingScale(P.p) };
    this.makeBuoys();
    const sw = this.cur.sweet;
    this.meter.querySelector('.sweet').style.cssText = `left:${sw[0] * 100}%;width:${(sw[1] - sw[0]) * 100}%`;
    this.meter.style.display = '';
    this.say('gp.skip.how', {}, true);
  }

  /** Three buoys with bells out on the water, somewhere new each time, and dots that show where you aim. */
  makeBuoys() {
    const c = this.cur, a0 = Math.atan2(PILE.face.x, PILE.face.z);
    c.base = a0;
    c.buoys = [[7.5, 9.5], [11, 13], [15, 17]].map(([lo, hi], i) => {
      const a = a0 + (Math.random() - 0.5) * 0.9, d = lo + Math.random() * (hi - lo), g = new THREE.Group();
      g.add(mesh(sph(0.42, 14, 9), [0xff5d73, 0xffa62b, 0x7b5cd6][i], 0, 0, 0, false), mesh(sph(0.3, 12, 8), 0xffffff, 0, 0.22, 0, false), mesh(sph(0.17, 10, 8), 0xffd23f, 0, 0.62, 0, false));
      g.position.set(PILE.x + Math.sin(a) * d, SEA_Y, PILE.z + Math.cos(a) * d);
      this.group.add(g);
      return { g, x: g.position.x, z: g.position.z, ring: 0, i };
    });
    c.touch = new THREE.Mesh(LAND_GEO, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false })); // closes on the place where the stone touches next
    c.touch.rotation.x = -Math.PI / 2;
    c.touch.visible = false;
    this.group.add(c.touch);
    c.dots = [...Array(7)].map((_, i) => { const m = new THREE.Mesh(DOT_GEO, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 - i * 0.09, depthWrite: false })); m.rotation.x = -Math.PI / 2; this.group.add(m); return m; });
  }

  updateBuoys(dt) {
    const c = this.cur, P = this.host.player;
    for (const b of c.buoys) {
      b.ring = Math.max(0, b.ring - dt);
      b.g.position.y = SEA_Y + 0.05 + Math.sin(this.t * 1.7 + b.i * 2) * 0.06;
      b.g.rotation.z = Math.sin(this.t * 1.3 + b.i) * 0.12 + Math.sin(b.ring * 26) * b.ring * 0.4;
    }
    c.dots.forEach((m, i) => { const d = 2.6 + i * 1.5; m.visible = c.phase === 'aim'; m.position.set(P.x + P.fx * d, Math.max(SEA_Y, heightAt(P.x + P.fx * d, P.z + P.fz * d)) + 0.05, P.z + P.fz * d); });
  }

  updateSkip(inp, dt) {
    const c = this.cur, host = this.host, P = host.player;
    c.t += dt;
    const power = (Math.sin(c.t * 2.6 - Math.PI / 2) + 1) / 2;
    if (c.phase === 'aim') {
      c.aim = THREE.MathUtils.clamp(c.aim + (inp.x || 0) * dt * 0.9, -0.55, 0.55);
      P.fx = Math.sin(c.base + c.aim); P.fz = Math.cos(c.base + c.aim);
      P.ch.face(P.fx, P.fz);
      if (c.wait <= 0 || c.throws === 3) host.camOffset = { x: c.aim * 5, z: 6.5 }; // (look out over the water)
    }
    c.touch.visible = c.phase === 'fly' && c.fly.i > 0 && c.fly.i < MAX_SKIPS;
    this.meter.style.display = c.phase === 'fly' ? 'none' : '';
    this.updateBuoys(dt);
    if (c.phase === 'aim') {
      this.meter.querySelector('.needle').style.left = `${(power * 100).toFixed(1)}%`;
      c.wait -= dt;
      if (inp.cPressed) { this.endSkip(); return; }
      if (c.wait <= 0 && inp.bPressed) {
        const SW = c.sweet || SKIP_SWEET, half = (SW[1] - SW[0]) / 2;
        const sweet = power >= SW[0] && power <= SW[1];
        const skips = sweet ? 5 + Math.round(Math.max(0, 1 - Math.abs(power - 0.81) / half) * 2) : Math.max(0, Math.floor(power * 5) - (power > SW[1] ? 1 : 0));
        if (!sweet) struggle(host, P.p, 'timing', 'skipstones'); else overcame(host, 'skipstones');
        const stone = makeFlatStone();
        stone.scale.multiplyScalar(2.2); // (big enough to follow from the island camera)
        this.group.add(stone);
        c.phase = 'fly';
        c.fly = { stone, skips, k: 0, i: 0, x: P.x + P.fx * 0.6, z: P.z + P.fz * 0.6, y: P.fy + 1.0, hop: 2.4 + power * 1.6, trail: 0, tap: null, saved: false };
        P.ch.squash(0.8);
        host.swing = 1;
        host.game.audio.play('whoosh');
      }
      return;
    }
    if (c.phase === 'done') return;
    // the stone flies and skips: each skip a bit shorter. The camera slides along with it (same distance, the
    // photo mode's offset), and the last skip plays in slow motion.
    const f = c.fly;
    if (inp.cPressed) c.quit = true; // (stops once this stone is down)
    const last = f.i === f.skips && f.skips >= 2, slow = last ? 0.4 : 1 + f.i * 0.05; // (it gets quicker as it goes)
    const tapFrom = (q) => 1 - 0.24 * Math.min(1.8, c.k) + Math.min(0.13, q.i * 0.011);
    // in time with the water: one more skip for each press just before it touches (one try a skip). On the very last
    // one, in slow motion, a press can save the throw once.
    if (inp.bPressed && f.tap === null && f.skips >= 2 && f.i > 0 && f.skips < MAX_SKIPS) {
      f.tap = f.k > tapFrom(f) && !(last && f.saved);
      if (last) f.saved = true;
      if (f.tap) { f.skips++; host.game.audio.tone?.(520 * 2 ** (Math.min(14, f.i) / 12), 0.1, { type: 'triangle', vol: 0.12 }); } else host.game.audio.play('bump');
      host.game.ui.toast(t(f.tap ? (last ? 'gp.skip.save' : 'gp.skip.tap') : 'gp.skip.early'), 700, { group: 'skip' });
    }
    f.k += dt * 2.0 * slow;
    const len = f.hop * Math.pow(0.84, f.i);
    const x0 = f.x, z0 = f.z;
    const k = Math.min(1, f.k);
    const arc = f.i === 0 ? 1.0 : 0.95 * Math.pow(0.84, f.i);
    f.stone.position.set(x0 + P.fx * len * k, (f.i === 0 ? f.y * (1 - k) + SEA_Y * k : SEA_Y + 0.04) + Math.sin(k * Math.PI) * arc, z0 + P.fz * len * k);
    f.stone.rotation.y += dt * 20 * slow;
    c.touch.position.set(x0 + P.fx * len, SEA_Y + 0.05, z0 + P.fz * len);
    c.touch.scale.setScalar(0.5 + 1.9 * (1 - k));
    c.touch.material.color.setHex(f.tap === false || (last && f.saved) ? 0x9fb4c8 : f.tap || k > tapFrom(f) ? 0x8ddf4a : 0xffffff);
    for (const b of c.buoys) {
      if (b.hit === c.throws || Math.hypot(f.stone.position.x - b.x, f.stone.position.z - b.z) > 0.85) continue;
      b.hit = c.throws; b.ring = 1.2; f.skips = Math.min(MAX_SKIPS, f.skips + 2);
      host.game.audio.tone?.(1180, 0.6, { type: 'sine', vol: 0.16 });
      host.game.ui.toast(t('gp.skip.bell'), 900, { group: 'skip' });
      host.confetti.burst(new THREE.Vector3(b.x, SEA_Y + 1, b.z), 0, { count: 12, speed: 3, up: 3, colors: [0xffd23f, 0xffffff], life: 0.8, gravity: -6 });
    }
    f.trail -= dt;
    if (f.trail <= 0) { f.trail = 0.06; host.puffs.burst(f.stone.position.clone(), 0xffffff, { count: 1, speed: 0.2, up: 0.2, size: 0.16, life: 0.35 }); }
    host.camOffset = { x: THREE.MathUtils.clamp((f.stone.position.x - P.x) * 0.8, -8, 8), z: THREE.MathUtils.clamp((f.stone.position.z - P.z) * 0.8, -2, 12) };
    if (f.k >= 1) {
      f.x = x0 + P.fx * len; f.z = z0 + P.fz * len; f.k = 0; f.i++; f.tap = null;
      const at = new THREE.Vector3(f.x, SEA_Y + 0.05, f.z);
      if (f.i <= f.skips) {
        host.puffs.burst(at, 0xdff8ff, { count: 12, speed: 2.4, up: 2.6, size: 0.3, life: 0.55 });
        this.ripple(at, 1.0);
        this.skipNum(at, f.i, f.i === f.skips);
        host.game.audio.play('pop');
      } else {
        host.puffs.burst(at, 0xdff8ff, { count: 18, speed: 2.8, up: 3.2, size: 0.38, life: 0.7 });
        this.ripple(at, 1.5);
        host.game.audio.play('splat');
        f.stone.removeFromParent();
        c.best = Math.max(c.best, f.skips);
        this.say(f.skips ? (f.skips >= 5 ? 'gm.skip.great' : 'gm.skip.n') : 'gm.skip.plop', { n: f.skips });
        c.throws--;
        c.phase = 'aim';
        c.wait = 0.9;
        this.later(0.7, () => { if (this.cur?.kind === 'skip' && this.cur.phase === 'done') host.camOffset = null; });
        if (c.throws <= 0 || c.quit) { c.phase = 'done'; this.later(1.4, () => this.endSkip()); }
      }
    }
  }

  /** A ring of ripples spreading on the water where the stone touched it. */
  ripple(at, size) {
    const m = new THREE.Mesh(RIPPLE_GEO, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
    m.material.userData = {};
    m.rotation.x = -Math.PI / 2;
    m.position.copy(at).setY(SEA_Y + 0.03);
    m.scale.setScalar(0.3);
    this.group.add(m);
    this.ripples.push({ m, t: 0, size });
  }

  /** The skip count floats up over each splash ("1", "2", "3!"). */
  skipNum(at, n, last) {
    const el = this.host.game.ui.label('label party-num');
    el.textContent = last ? `${n}!` : `${n}`;
    this.nums.push({ el, pos: at.clone().setY(SEA_Y + 0.6), t: 0 });
  }

  endSkip() {
    const host = this.host, c = this.cur;
    if (!c || c.kind !== 'skip') return;
    this.meter.style.display = 'none';
    for (const m of [...c.buoys.map((b) => b.g), ...c.dots, c.touch]) m.removeFromParent();
    for (const m of [...c.dots, c.touch]) m.material.dispose();
    this.cur = null;
    host.mode = 'walk';
    host.camOffset = null;
    if (c.best > this.G.skipBest) {
      const first = !this.G.skipBest;
      this.G.skipBest = c.best;
      this.say(first ? 'gm.skip.first' : 'gm.skip.record', { n: c.best });
      host.grant({ coins: c.best * 5 });
    }
    if (c.best >= 5) passportReport(host, 'island', { key: 'stones', what: `skip${Math.min(7, c.best)}` }); // the genre passport
    host.markDirty();
  }

  // ---------- kite flying ----------

  startKite() {
    const host = this.host, P = host.player;
    P.x = KITE.x - 0.4; P.z = KITE.z + 1.2; P.fx = 0; P.fz = -1;
    P.ch.face(0, -1);
    host.groundCheck(P, host.walkState);
    host.mode = 'game';
    const level = kiteLevel(this.G.kiteBest), kite = makeKite(KITES[level]);
    kite.scale.setScalar(1.35);
    this.group.add(kite);
    const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    const line = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff }));
    line.material.userData = {};
    line.frustumCulled = false;
    this.group.add(line);
    this.stand.userData.kite.visible = false;
    const parts = new THREE.Group();
    const rings = [1, 0.7].map((k) => { const m = new THREE.Mesh(WIND_GEO, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 * k, depthWrite: false })); m.scale.setScalar(k); parts.add(m); return m; });
    const star = mesh(starGeo(), 0xffd23f, 0, 0, 0, false), gull = new THREE.Group();
    gull.add(mesh(sph(0.26, 12, 8), 0xffffff, 0, 0, 0, false), mesh(sph(0.17, 10, 8), 0xffffff, 0.28, 0.12, 0, false), mesh(sph(0.07, 6, 5), 0xff9f43, 0.46, 0.1, 0, false));
    const wings = [1, -1].map((q) => { const w = new THREE.Group(), f = mesh(sph(0.3, 10, 6), 0xd8e2ee, 0, 0, q * 0.42, false); f.scale.set(0.6, 0.16, 1.5); w.add(f); gull.add(w); return w; });
    star.visible = gull.visible = false;
    parts.add(star, gull);
    this.group.add(parts);
    this.cur = { kind: 'kite', t: 30, kx: 0, ky: 1.5, wind: 0, kite, line, ph: Math.random() * 6, gust: 0, level, parts, rings, star, stars: 0, st: { t: -2.5 }, gull, wings, g: { t: -8, dir: 1 }, stun: 0, blow: 9 };
    host.camOffset = { x: 0, z: -3.2 }; // (the sky over the hill)
    this.say('gp.kite.how', {}, true);
  }

  updateKite(inp, dt) {
    const c = this.cur, host = this.host, P = host.player;
    c.t -= dt;
    c.ph += dt;
    // the wind spot drifts (faster as time goes on); the stick moves the kite
    const sp = 0.5 + (30 - c.t) * 0.02;
    // from the third kite on, gusts: the ring of wind jumps ahead
    if (c.level >= 2 && (c.blow -= dt) <= 0) { c.blow = 6 + Math.random() * 3; c.push = 0.6; host.game.audio.play('whoosh'); host.game.ui.toast(t('gp.kite.gust'), 800, { group: 'kite' }); }
    if (c.push > 0) { c.push -= dt; c.ph += dt * 3.2; }
    const wx = Math.sin(c.ph * sp) * 3 + Math.sin(c.ph * sp * 2.3) * 0.8, wy = 2 + Math.sin(c.ph * sp * 0.8 + 1) * 1.6;
    c.kx = THREE.MathUtils.clamp(c.kx + (c.stun > 0 ? 0 : inp.x) * dt * 4.4, -4, 4);
    c.ky = THREE.MathUtils.clamp(c.ky + (c.stun > 0 ? 0 : inp.y) * dt * 3.6, 0, 4);
    const inWind = Math.hypot(c.kx - wx, c.ky - wy) < 1.25;
    c.stun = Math.max(0, c.stun - dt);
    if (inWind && !c.stun) c.wind += dt; else c.ky = Math.max(0, c.ky - dt * 0.8); // out of the wind it sinks
    const base = new THREE.Vector3(P.x, P.fy, P.z - 3.6);
    const pos = base.clone().add(new THREE.Vector3(c.kx, 2.6 + c.ky * 0.8, 0));
    c.kite.position.copy(pos);
    c.kite.rotation.set(-0.4, 0, Math.sin(c.ph * 3) * (inWind ? 0.15 : 0.5) + c.stun * 9);
    c.kite.userData.tail.forEach((b, i) => { b.position.x = Math.sin(c.ph * 6 + i) * 0.12 * (i + 1); });
    const arr = c.line.geometry.attributes.position.array;
    arr[0] = P.x + 0.3; arr[1] = P.fy + 1.0; arr[2] = P.z; arr[3] = pos.x; arr[4] = pos.y - 0.5; arr[5] = pos.z;
    c.line.geometry.attributes.position.needsUpdate = true;
    const spot = (x, y) => base.clone().add(new THREE.Vector3(x, 2.6 + y * 0.8, 0));
    // the ring of wind (gold while you are in it)
    c.rings.forEach((m, i) => { m.position.copy(spot(wx, wy)); m.scale.setScalar((i ? 0.62 : 1) * (1 + Math.sin(c.ph * 4 + i * 2) * 0.05)); m.material.color.setHex(inWind && !c.stun ? 0xffb703 : 0x3fa9f5); });
    // a star, always outside the ring: a short dart, and back again
    const st = c.st;
    if ((st.t += dt) > 0 && !st.on) {
      st.on = true;
      // (near the edge of the sky some directions end inside the ring after all: then try the next one round)
      for (let k = 0, a = Math.random() * Math.PI * 2; k < 8; k++, a += Math.PI / 4) {
        st.x = THREE.MathUtils.clamp(wx + Math.cos(a) * 2.6, -3.8, 3.8); st.y = THREE.MathUtils.clamp(wy + Math.sin(a) * 2.2, 0.3, 3.9);
        if (Math.hypot(st.x - wx, st.y - wy) > 1.8) break;
      }
    }
    if (st.on) {
      c.star.visible = st.t < 3 || Math.sin(st.t * 24) > 0;
      c.star.position.copy(spot(st.x, st.y)); c.star.rotation.z += dt * 2;
      if (Math.hypot(c.kx - st.x, c.ky - st.y) < 0.75 && !c.stun) {
        c.stars++; st.on = false; st.t = -1.6;
        host.game.audio.play('star'); host.game.ui.toast(t('gp.kite.star'), 700, { group: 'kite' });
        host.confetti.burst(spot(st.x, st.y), 0, { count: 12, speed: 3, up: 2, colors: [0xffd23f, 0xffffff], life: 0.7, gravity: -6 });
      } else if (st.t > 4) { st.on = false; st.t = -1.2; }
    }
    if (!st.on) c.star.visible = false;
    // from the second kite on, a gull that flies across: get above or below it
    const g = c.g;
    if (c.level >= 1 && (g.t += dt) > 0) {
      if (!g.on) { g.on = true; g.dir = Math.random() < 0.5 ? 1 : -1; g.y = THREE.MathUtils.clamp(c.ky, 0.4, 3.6); host.game.audio.tone?.(900, 0.25, { type: 'sawtooth', slide: -300, vol: 0.06 }); host.game.ui.toast(t('gp.kite.gull'), 900, { group: 'kite' }); }
      const gx = -g.dir * 7 + g.dir * g.t * (3.4 + c.level * 0.5);
      c.gull.visible = true; c.gull.position.copy(spot(gx, g.y)); c.gull.rotation.y = g.dir > 0 ? 0 : Math.PI;
      c.wings.forEach((w, i) => { w.rotation.x = Math.sin(c.ph * 11) * 0.5 * (i ? 1 : -1); });
      if (!c.stun && !g.hit && Math.hypot(gx - c.kx, g.y - c.ky) < 0.8) { g.hit = true; c.stun = 0.9; host.game.audio.play('boing'); host.game.ui.toast(t('gp.kite.bump'), 1000, { group: 'kite' }); host.puffs.burst(spot(gx, g.y), 0xffffff, { count: 8, speed: 2, size: 0.25, life: 0.6 }); }
      if (Math.abs(gx) > 7.2) { g.on = g.hit = false; g.t = -(7 - c.level); c.gull.visible = false; }
    }
    // the wind spot shows as sparkles
    c.gust -= dt;
    if (c.gust <= 0) { c.gust = 0.25; host.puffs.burst(base.clone().add(new THREE.Vector3(wx, 2.6 + wy * 0.8, 0)), inWind ? 0xfff27a : 0xffffff, { count: 2, speed: 0.6, size: 0.25, life: 0.6, up: 0 }); }
    P.ch.face(c.kx * 0.2, -1);
    if (inp.cPressed || c.t <= 0) this.endKite();
  }

  /** A point for every second in the wind, two for each star. */
  kitePoints(c) { return Math.round(c.wind) + c.stars * 2; }

  endKite() {
    const host = this.host, c = this.cur;
    if (!c || c.kind !== 'kite') return;
    c.kite.removeFromParent();
    c.line.removeFromParent();
    c.line.geometry.dispose();
    c.parts.removeFromParent();
    host.camOffset = null;
    for (const m of c.rings) m.material.dispose();
    this.stand.userData.kite.visible = true;
    this.cur = null;
    host.mode = 'walk';
    const s = this.kitePoints(c);
    if (c.t > 0.5) { host.markDirty(); return; } // stopped early: nothing lost
    const best = s > this.G.kiteBest;
    if (best) this.G.kiteBest = s;
    this.say(best ? 'gp.kite.record' : 'gp.kite.done', { n: s, b: this.G.kiteBest });
    if (kiteLevel(this.G.kiteBest) > c.level) this.say('gp.kite.new');
    host.grant({ coins: Math.max(5, Math.min(40, s)) });
    passportReport(host, 'island', { key: 'kite', what: c.wind >= 19.5 ? 'wind20' : null }); // the genre passport (core/passport.js)
    host.markDirty();
  }

  // ---------- hide-and-seek with Mumble ----------

  /** Can Mumble play now? (daytime, awake, outside, not more than three rounds a day) */
  canHide() {
    const n = this.host.npc('mumble'), H = this.G.hide;
    const h = hourOf();
    return !!n && !n.sleep && !n.inside && !this.hide && !this.snow && !this.host.festGame.run && h >= 8 && h < 19.5 && (H.day !== dayKey() || H.n < 3);
  }

  startHide() {
    const host = this.host, H = this.G.hide;
    if (H.day !== dayKey()) { H.day = dayKey(); H.n = 0; }
    H.n++;
    const n = host.npc('mumble');
    const last = this.hide?.bush ?? -1;
    let i = Math.floor(Math.random() * this.bushes.length);
    if (i === last) i = (i + 1) % this.bushes.length;
    this.hide = { bush: i, t: 60, count: 5.2, done: false, giggled: false, wig: 2, n };
    const found = this.G.hide.found || 0, rest = this.bushes.map((b) => b.i).filter((k) => k !== i).sort(() => Math.random() - 0.5);
    this.hide.frogs = rest.slice(0, found >= 5 ? 2 : found >= 1 ? 1 : 0);
    this.hide.dashes = found >= 6 ? 2 : found >= 2 ? 1 : 0;
    n.busy = true; n.route = []; n.talking = false;
    host.mode = 'game';
    this.cur = { kind: 'count' };
    this.say('gm.hide.count', {}, true);
    host.markDirty();
  }

  updateCount(inp, dt) {
    const h = this.hide, host = this.host, el = host.hops.countEl;
    const before = Math.ceil(h.count);
    h.count -= dt;
    if (h.count <= 0) {
      el.textContent = t('gm.hide.ready');
      el.style.fontSize = 'clamp(28px, 4.4vw, 70px)';
      el.style.whiteSpace = 'nowrap';
      this.later(1.2, () => { el.style.fontSize = el.style.whiteSpace = ''; });
      host.hops.goT = 0.9;
      // Mumble is gone: into his bush
      h.n.away = true;
      h.n.x = this.bushes[h.bush].x; h.n.z = this.bushes[h.bush].z;
      this.cur = null;
      host.mode = 'walk';
      host.game.audio.play('go');
      return;
    }
    if (Math.ceil(h.count) !== before || el.style.display === 'none') { el.textContent = String(Math.min(5, Math.ceil(h.count))); el.style.display = ''; host.game.audio.play('beep'); }
    if (h.count > 4.6) { h.n.model.group.visible = true; h.n.model.face(0, 1); }
  }

  search(b) {
    const host = this.host, h = this.hide;
    b.wig = 0.8;
    host.puffs.burst(new THREE.Vector3(b.x, heightAt(b.x, b.z) + 0.8, b.z), 0x6fcf4a, { count: 10, speed: 2.5, size: 0.25, life: 0.5 });
    if (h.run) { host.game.audio.play('bump'); return; } // (he is on his way to another bush)
    if (b.i === h.bush) this.endHide(true);
    else if (h.frogs.includes(b.i)) {
      h.frogs = h.frogs.filter((k) => k !== b.i);
      this.frog(b);
      host.game.audio.tone?.(180, 0.16, { type: 'square', slide: 60, vol: 0.08 });
      this.say('gp.hide.frog');
    } else { host.game.audio.play('bump'); this.say('gm.hide.notHere'); }
  }

  /** A frog hops out of the bush and away. */
  frog(b) {
    const m = new THREE.Group();
    m.add(mesh(sph(0.24, 12, 8), 0x6fcf4a, 0, 0.2, 0));
    for (const q of [-1, 1]) m.add(mesh(sph(0.09, 8, 6), 0xffffff, q * 0.12, 0.42, 0.1, false), mesh(sph(0.045, 6, 5), 0x2b2340, q * 0.12, 0.44, 0.18, false));
    this.group.add(m);
    this.frogs.push({ m, x: b.x, z: b.z + 0.7, a: (Math.random() - 0.5) * 1.6, t: 0 });
  }

  /** Mumble slips out of his bush and runs to another: only the leaves he kicks up give him away. */
  dash() {
    const h = this.hide, P = this.host.player, from = this.bushes[h.bush];
    const to = this.bushes.filter((b) => b.i !== h.bush && !h.frogs.includes(b.i)).sort((a, b) => Math.hypot(b.x - P.x, b.z - P.z) - Math.hypot(a.x - P.x, a.z - P.z))[Math.random() < 0.6 ? 0 : 1];
    h.dashes--;
    h.run = { from, to, k: 0, d: Math.hypot(to.x - from.x, to.z - from.z), trail: 0 };
    h.giggled = false;
    from.wig = 0.8;
    this.host.game.audio.play('dash');
    this.say('gp.hide.run');
  }

  updateRun(dt) {
    const h = this.hide, r = h.run, host = this.host;
    r.k = Math.min(1, r.k + dt * 6.5 / r.d);
    r.trail -= dt;
    if (r.trail <= 0) {
      r.trail = 0.05;
      const x = r.from.x + (r.to.x - r.from.x) * r.k, z = r.from.z + (r.to.z - r.from.z) * r.k;
      host.puffs.burst(new THREE.Vector3(x, heightAt(x, z) + 0.25, z), r.k * 20 % 2 < 1 ? 0x6fcf4a : 0xc9e86a, { count: 2, speed: 1.4, up: 2, size: 0.26, life: 0.8 });
    }
    if (r.k >= 1) { h.bush = r.to.i; h.n.x = r.to.x; h.n.z = r.to.z; r.to.wig = 0.8; h.run = null; h.wig = 2.2; }
  }

  endHide(found) {
    const host = this.host, h = this.hide, n = h.n, b = this.bushes[h.bush];
    h.done = true;
    n.away = false; n.busy = false; n.spotName = null;
    n.x = b.x + 0.9; n.z = b.z + 0.7; n.hop = 1;
    host.puffs.burst(new THREE.Vector3(n.x, heightAt(n.x, n.z) + 0.6, n.z), 0x6fcf4a, { count: 14, speed: 3, size: 0.3 });
    if (found) {
      this.G.hide.found = (this.G.hide.found || 0) + 1;
      passportReport(host, 'island', { key: 'islplay', what: `hide${Math.min(3, this.G.hide.found)}` }); // the genre passport
      host.confetti.burst(new THREE.Vector3(n.x, 1.6, n.z), 0, { count: 30, speed: 5, up: 4, life: 1.2, gravity: -6, colors: [0x6fcf4a, 0xffd23f, 0xffffff] });
      host.game.audio.play('fanfare');
      this.sayNpc('mumble', 'gm.hide.found');
      host.addPts('mumble', 5);
      host.giveItems([['radish', 1]]);
      const quick = Math.max(0, Math.floor((h.t - 25) / 2) * 2);
      if (quick) { this.say('gp.hide.quick', { n: quick }); host.grant({ coins: quick }); }
    } else { host.game.audio.play('boing'); this.sayNpc('mumble', 'gm.hide.timeUp'); }
    this.hide = null;
    host.markDirty();
  }

  // ---------- the snowball fight (winter) ----------

  canSnow() {
    const n = this.host.npc('pip'), h = hourOf();
    return this.season === 'winter' && !!n && !n.sleep && !n.inside && !this.snow && !this.hide && !this.host.festGame.run && h >= 8 && h < 18.5 && !this.host.isle2?.here();
  }

  startSnow() {
    const host = this.host, P = host.player, n = host.npc('pip');
    n.busy = true; n.route = []; n.talking = false;
    host.puffs.burst(new THREE.Vector3(n.x, n.y + 0.6, n.z), 0xffffff, { count: 10, speed: 3, size: 0.35 });
    n.x = ARENA_X; n.z = ARENA.them;
    P.x = ARENA_X; P.z = ARENA.me; P.fx = 0; P.fz = -1;
    P.ch.face(0, -1);
    host.groundCheck(P, host.walkState);
    this.snow = { t: 40, me: 0, them: 0, n, next: 2.5, dir: 1, cool: 0, done: false, level: Math.min(6, this.G.snow.wins || 0), row: 0, big: false, wind: null, roll: 7 };
    this.sayNpc('pip', 'gm.snow.go');
    host.game.audio.play('go');
  }

  throwBall() {
    const host = this.host, P = host.player, s = this.snow;
    if (s.cool > 0) return;
    s.cool = 0.55;
    const big = s.big;
    s.big = false;
    // roughly facing Pip: the snowball curves a little toward where she is now (not where she runs),
    // so you still have to lead her; she sometimes ducks (updateSnow)
    const y0 = P.fy + 1.0;
    let T = 0.5, tx = s.n.x - P.x, tz = s.n.z - P.z;
    const d0 = Math.hypot(tx, tz) || 1;
    if ((P.fx * tx + P.fz * tz) / d0 > 0.6) {
      T = d0 / 11;
      // half aim help: halfway between straight ahead and at her, plus a wobble
      tx = (tx + P.fx * d0) / 2 + (Math.random() - 0.5) * 1.6;
      tz = (tz + P.fz * d0) / 2;
      const vy = (s.n.y + 0.9 - y0) / T + 6 * T;
      this.ball(new THREE.Vector3(P.x, y0, P.z), tx / T, vy, tz / T, 'me', big);
    } else this.ball(new THREE.Vector3(P.x + P.fx * 0.4, y0, P.z + P.fz * 0.4), P.fx * 11, 3.2, P.fz * 11, 'me', big);
    host.swing = 1;
    host.game.audio.play('whoosh');
  }

  ball(pos, vx, vy, vz, from, big = false) {
    const m = makeSnowball();
    if (big) m.scale.setScalar(3.2);
    m.position.copy(pos);
    this.group.add(m);
    this.balls.push({ m, vx, vy, vz, from, big, life: 3 });
  }

  /** A ring on the snow where a snowball will land: it closes as the snowball comes down. */
  mark(x, z, T) {
    const m = new THREE.Mesh(LAND_GEO, new THREE.MeshBasicMaterial({ color: 0xff5d73, transparent: true, opacity: 0.8, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, heightAt(x, z) + 0.06, z);
    this.group.add(m);
    this.marks.push({ m, t: 0, T });
  }

  updateSnow(dt) {
    const s = this.snow, host = this.host, P = host.player, n = s.n;
    this.marks = this.marks.filter((k) => {
      k.t += dt;
      k.m.scale.setScalar(1.7 - 0.9 * Math.min(1, k.t / k.T));
      if (k.t < k.T && !s.done) return true;
      k.m.removeFromParent(); k.m.material.dispose();
      return false;
    });
    if (!s.done) {
      s.t -= dt;
      s.cool -= dt;
      // Pip runs to and fro behind her fort (quicker for every fight you have won)
      const L = s.level;
      if (!s.wind) n.x += s.dir * dt * (2.3 + L * 0.28);
      if (n.x > ARENA.x1) s.dir = -1; else if (n.x < ARENA.x0) s.dir = 1;
      if (Math.random() < dt * (0.4 + L * 0.08)) s.dir *= -1;
      n.z = ARENA.them;
      n.model.face(P.x - n.x, P.z - n.z);
      s.next -= dt;
      if (s.next <= 0 && !s.wind) {
        // she stops, aims where you are going, and a ring on the snow shows where it lands
        const lead = P.moving ? 0.6 : 0, x = P.x + P.fx * lead * 3 + (Math.random() - 0.5) * (2.6 - L * 0.25), z = P.z + P.fz * lead * 3;
        const three = L >= 2 && Math.random() < 0.25 + L * 0.05;
        s.wind = { t: 0.42, at: (three ? [-1.9, 0, 1.9] : [0]).map((o) => ({ x: x + o, z })) };
        n.hop = 0.6;
        for (const a of s.wind.at) this.mark(a.x, a.z, 0.42 + 0.95);
      }
      if (s.wind && (s.wind.t -= dt) <= 0) {
        const T = 0.95;
        for (const a of s.wind.at) this.ball(new THREE.Vector3(n.x, 1.1, n.z + 0.4), (a.x - n.x) / T, 0.5 * 12 * T - 0.8 / T, (a.z - n.z) / T, 'them');
        s.wind = null;
        s.next = (1.7 + Math.random() * 1.4) * (1 - L * 0.06);
        host.game.audio.play('whoosh');
      }
      // from her fourth fight on she also sends a big one rolling: jump over it, or break it for a point
      if (L >= 3 && (s.roll -= dt) <= 0 && s.t > 4) {
        s.roll = 9 - L * 0.5;
        const m = makeSnowball();
        m.scale.setScalar(3.6);
        this.group.add(m);
        this.balls.push({ m, vx: 0, vz: 4.6, vy: 0, from: 'them', roll: true, life: 3.2 });
        m.position.set(THREE.MathUtils.clamp(P.x, ARENA.x0, ARENA.x1), heightAt(P.x, ARENA.fort + 0.9) + 0.55, ARENA.fort + 0.9);
        host.game.audio.play('thud');
        host.game.ui.toast(t('gp.snow.roll'), 1500, { group: 'gm-roll' });
      }
      if (s.t <= 0) this.endSnow();
    }
    for (const b of [...this.balls]) {
      if (!b.roll) b.vy -= 12 * dt;
      b.m.position.x += b.vx * dt; b.m.position.y += b.vy * dt; b.m.position.z += b.vz * dt;
      if (b.roll) b.m.position.y = heightAt(b.m.position.x, b.m.position.z) + 0.55;
      b.life -= dt;
      const p = b.m.position;
      let hit = null;
      // the forts stop low snowballs (the big ones crash through)
      if (!b.roll && !b.big) for (const f of this.forts) if (Math.abs(p.x - f.position.x) < 1.2 && Math.abs(p.z - f.position.z) < 0.35 && p.y < f.position.y + 0.7) hit = 'fort';
      if (!hit && b.from === 'me' && !s.done) {
        const roll = this.balls.find((o) => o.roll && Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z) < 0.95 && p.y < o.m.position.y + 0.9);
        if (roll) { hit = 'roll'; roll.life = 0; s.me++; host.game.audio.play('break'); host.game.ui.toast(t('gp.snow.broke'), 1000, { group: 'gm-roll' }); }
      }
      if (!hit && b.from === 'me' && !s.done && Math.hypot(p.x - n.x, p.z - n.z) < (b.big ? 1.5 : 0.75) && p.y < n.y + 1.4 + (b.big ? 0.6 : 0)) {
        if (b.dodge === undefined) b.dodge = !b.big && Math.random() < 0.2 + s.level * 0.04; // Pip ducks one throw in five (more later)
        if (b.dodge) n.hop = 1;
        else {
          hit = 'pip'; s.me += b.big ? 2 : 1; n.hop = 1; s.wind = null; s.next = Math.max(s.next, 0.7);
          if (!b.big && ++s.row >= 3) { s.row = 0; s.big = true; host.game.audio.play('star'); host.game.ui.toast(t('gp.snow.super'), 1500, { group: 'gm-roll' }); }
          this.sayNpc('pip', Math.random() < 0.5 ? 'gm.snow.hitPip' : 'gm.snow.hitPip2', {}, false);
        }
      }
      if (!hit && b.from === 'them' && !s.done && Math.hypot(p.x - P.x, p.z - P.z) < (b.roll ? 0.85 : 0.6) && (b.roll ? P.fy < p.y + 0.1 : p.y < P.fy + 1.3 && p.y > P.fy)) { hit = 'me'; s.them++; s.row = 0; P.ch.squash(0.7); }
      if (!hit && !b.roll && p.y < heightAt(p.x, p.z)) hit = 'ground';
      if (hit || b.life <= 0) {
        host.puffs.burst(p.clone(), 0xffffff, { count: b.big || b.roll ? 24 : hit === 'pip' || hit === 'me' ? 14 : 6, speed: 2.5, size: 0.25, life: 0.5 });
        if (hit === 'pip' || hit === 'me') host.game.audio.play('splat');
        b.m.removeFromParent();
        this.balls.splice(this.balls.indexOf(b), 1);
      }
    }
  }

  endSnow() {
    const host = this.host, s = this.snow;
    s.done = true;
    const win = s.me > s.them, draw = s.me === s.them;
    if (win) this.G.snow.wins = (this.G.snow.wins || 0) + 1;
    passportReport(host, 'island', { key: 'islplay', what: win ? `snow${Math.min(3, this.G.snow.wins)}` : null }); // the genre passport
    this.G.snow.day = dayKey();
    this.sayNpc('pip', win ? 'gm.snow.win' : draw ? 'gm.snow.draw' : 'gm.snow.lose', { n: s.me, m: s.them });
    if (win && this.G.snow.wins <= 6) this.later(3.2, () => this.sayNpc('pip', 'gp.snow.level'));
    host.game.audio.play(win ? 'fanfare' : 'star');
    host.addPts('pip', win ? 5 : 4);
    host.grant({ coins: win ? 40 : 15, items: win && this.G.snow.wins === 1 ? [['cocoa', 1]] : [] });
    this.later(2.5, () => { s.n.busy = false; s.n.spotName = null; this.snow = null; });
    host.markDirty();
  }

  // ---------- leaf piles (autumn) ----------

  /** Landed (island.js): a jump into a leaf pile bursts it, and some hide something. */
  onLand(P) {
    if (this.season !== 'autumn' || P.peak == null || P.peak - P.fy < 0.3) return;
    const L = this.G.leaves;
    const p = this.piles.find((x) => x.g.visible && Math.hypot(P.x - x.x, P.z - x.z) < 1.05);
    if (!p) return;
    const host = this.host;
    host.puffs.burst(new THREE.Vector3(p.x, heightAt(p.x, p.z) + 0.6, p.z), 0xff8c42, { count: 16, speed: 4, up: 4, size: 0.35, life: 1.0, gravity: 3 });
    host.puffs.burst(new THREE.Vector3(p.x, heightAt(p.x, p.z) + 0.6, p.z), 0xffd23f, { count: 10, speed: 3.5, up: 4, size: 0.3, life: 1.0, gravity: 3 });
    host.game.audio.play('boing');
    p.burst = 1;
    if (L.done.includes(p.i)) return; // (already found what it hid today: just a whoosh of leaves)
    L.done.push(p.i);
    const r = dayRand(`leaf:${L.day}:${p.i}`);
    if (r < 0.35) { const n = 5 + Math.round(r * 30); host.save.coins += n; host.coinToast(n); host.game.audio.play('coin'); }
    else if (r < 0.55) { give(host.save, 'goldenAcorn', 1); this.say('gm.leaf.acorn'); }
    else if (r < 0.7) { give(host.save, 'beetSeed', 2); this.say('gm.leaf.seeds'); }
    else if (r < 0.8) this.say('gm.leaf.sock'), give(host.save, 'oddSock', 1);
    else this.say('gm.leaf.whee');
    host.markDirty();
  }

  // ---------- every frame ----------

  updateMode(inp, dt) {
    const c = this.cur;
    if (!c) { this.host.mode = 'walk'; return; }
    if (c.kind === 'skip') this.updateSkip(inp, dt);
    else if (c.kind === 'kite') this.updateKite(inp, dt);
    else if (c.kind === 'count') this.updateCount(inp, dt);
  }

  update(dt) {
    const host = this.host, P = host.player;
    this.t += dt;
    for (const p of this.piles) {
      if (p.burst > 0) { p.burst = Math.max(0, p.burst - dt * 1.5); const k = 1 + Math.sin(p.burst * Math.PI) * 0.4; p.g.scale.set(k, 1 - p.burst * 0.6, k); if (!p.burst) this.tick(); }
    }
    for (const b of this.bushes) { if (b.wig > 0) { b.wig = Math.max(0, b.wig - dt * 2); b.b.rotation.z = Math.sin(b.wig * 30) * 0.12 * b.wig; } }
    const h = this.hide;
    if (h && !h.done && host.mode === 'walk') {
      h.t -= dt;
      h.wig -= dt;
      const b = this.bushes[h.bush];
      if (h.run) this.updateRun(dt);
      else if (P && h.dashes > 0 && Math.hypot(P.x - b.x, P.z - b.z) < 2.6) this.dash();
      // (the frogs rustle too, but only Mumble giggles)
      if (Math.random() < dt * 0.35 && h.frogs.length) this.bushes[h.frogs[Math.floor(Math.random() * h.frogs.length)]].wig = 0.6;
      if (!h.run && h.wig <= 0) { h.wig = 2.6 + Math.random() * 1.5; b.wig = 0.6; host.puffs.burst(new THREE.Vector3(b.x, heightAt(b.x, b.z) + 1.0, b.z), 0x6fcf4a, { count: 3, speed: 1.2, size: 0.2, life: 0.4 }); }
      if (P && !h.run && !h.giggled && Math.hypot(P.x - b.x, P.z - b.z) < 5.5) { h.giggled = true; this.sayNpc('mumble', 'gm.hide.giggle', {}, false); }
      if (h.t <= 0) this.endHide(false);
    }
    this.frogs = this.frogs.filter((f) => {
      f.t += dt; f.x += Math.sin(f.a) * dt * 2.2; f.z += Math.cos(f.a) * dt * 2.2;
      f.m.position.set(f.x, heightAt(f.x, f.z) + Math.abs(Math.sin(f.t * 5)) * 0.7, f.z); f.m.rotation.y = f.a;
      if (f.t > 3.4) { host.puffs.burst(f.m.position.clone(), 0x6fcf4a, { count: 6, speed: 2, size: 0.25 }); f.m.removeFromParent(); return false; }
      return true;
    });
    if (this.snow) this.updateSnow(dt);
    // skipping stones: the ripples spread and fade, the numbers float up
    this.ripples = this.ripples.filter((r) => {
      r.t += dt;
      const k = r.t / 0.9;
      r.m.scale.setScalar(0.3 + k * 1.6 * r.size);
      r.m.material.opacity = 0.9 * (1 - k);
      if (k >= 1) { r.m.removeFromParent(); r.m.material.dispose(); return false; }
      return true;
    });
    this.nums = this.nums.filter((n) => {
      n.t += dt;
      n.pos.y += dt * 0.9;
      host.game.ui.place(n.el, n.pos, host.camera);
      n.el.style.opacity = String(Math.min(1, 2.5 * (1.4 - n.t)));
      if (n.t >= 1.4) { n.el.remove(); return false; }
      return true;
    });
    // the status pill
    let html = '';
    if (h && !h.done && host.mode === 'walk') html = `🙈 ${esc(t('gm.hide.pill', { s: Math.ceil(h.t) }))}`;
    else if (this.snow && !this.snow.done) html = `❄ ${esc(t('gm.snow.pill', { s: Math.ceil(this.snow.t), n: this.snow.me, m: this.snow.them }))}`;
    else if (this.cur?.kind === 'kite') html = `🪁 ${esc(t('gp.kite.pill', { s: Math.ceil(this.cur.t), n: this.kitePoints(this.cur) }))}`;
    else if (this.cur?.kind === 'skip') html = `🪨 ${esc(t('gm.skip.pill', { n: this.cur.throws, b: this.cur.best }))}`;
    this.el.style.display = html && !host.hops.run ? '' : 'none';
    if (html && this.el.innerHTML !== html) this.el.innerHTML = html;
  }

  // ---------- talk ----------

  /** A toast; read aloud only when it is help (how to play: read = true). */
  say(key, vars = {}, read = false) {
    const s = t(key, vars);
    this.host.game.ui.toast(s, Math.max(2200, s.length * 60));
    if (read) speak(s, 'narrator');
  }

  sayNpc(id, key, vars = {}, toast = true) {
    const s = t(key, vars);
    if (toast) this.host.game.ui.toast(`${t(`isl.npc.${id}`)}: ${s}`, Math.max(2400, s.length * 60));
    else this.host.game.ui.toast(`${t(`isl.npc.${id}`)}: ${s}`, 1400, { group: `gm-${id}` });
    speak(s, `isl.${id}`);
  }

  later(s, fn) { this.host.later(s, fn); }

  tasks() {
    const out = [];
    if (this.season === 'autumn' && this.G.leaves.done.length < LEAF_PILES.length && !this.host.isle2?.here()) out.push(t('gm.task.leaves'));
    if (this.hide && !this.hide.done) out.push(t('gm.task.hide'));
    return out;
  }

  dispose() {
    this.el.remove();
    this.meter.remove();
    for (const n of this.nums) n.el.remove();
  }
}
