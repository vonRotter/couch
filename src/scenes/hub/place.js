import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addStrings, t, tFor } from '../../core/i18n.js';
import { COLORS, PLAYER_COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { esc } from '../../core/ui.js';
import { say } from '../../core/voice.js';
import { SITES, SITE_KEYS, placeOf, isBuilt, allBuilt, remember } from '../../core/place.js';
import { nameList } from '../../core/coop.js';

// Our place, on the shared island: the crates and the building (the saved part and how crates are won: core/place.js).
// A crate stands by the plaza for every game won together. It is heavy: alone it hardly moves, two carry it at a walk,
// and it goes where the carriers pull it on average, so they have to agree. Carried onto a building's ring it opens, and
// everyone near hammers ([B]); two hammers falling together count double. A building's next part shows as a blueprint.
// The buildings themselves, and what the group does there: fire.js, stage.js, treehouse.js, cannon.js.
// When everything is built, a crate is a party crate: set down anywhere it goes off as fireworks.
// Methods of HubScene (hub.js).

/** The bridge starts on the south-west shore, in the gap between two game pads. */
export const BRIDGE_A = (17.5 / 27) * Math.PI * 2;
export const BRIDGE_DIR = { x: Math.sin(BRIDGE_A), z: -Math.cos(BRIDGE_A) };
export const SPOTS = {
  fire: { x: 0, z: -21.5, r: 3.4, clear: 4.6 },
  stage: { x: 18.6, z: 14, r: 4.4, clear: 8 },
  tree: { x: -22, z: -13, r: 4, clear: 9 },
  bridge: { x: BRIDGE_DIR.x * 41.4, z: BRIDGE_DIR.z * 41.4, r: 2.4 },
};
const PILE = { x: 0, z: -4.3 };
const PULL = [0, 0.26, 0.66, 0.86, 1, 1, 1]; // how fast a crate goes with so many carriers
const CR = 0.85;
const _p = new THREE.Vector3();

addStrings({
  en: {
    'place.fire': 'Campfire', 'place.stage': 'Stage', 'place.tree': 'Treehouse', 'place.bridge': 'Bridge and bean cannon',
    'place.for.fire': 'Sit down together, and evening falls', 'place.for.stage': 'Play music together', 'place.for.tree': 'A lift, water balloons, and a rope slide', 'place.for.bridge': 'Shoot each other out of a cannon',
    'place.need': '{a} of {b} crates', 'place.how': 'Win games together to get crates', 'place.here': 'Bring the crate here!',
    'place.crate': 'Materials', 'place.party': 'Party crate', 'place.crateSub': '[B]: lift it together', 'place.crateMany': '{n} crates · [B]: lift together', 'place.partySub': '[B]: carry it anywhere, then let go',
    'place.heavy': 'Heavy! It takes two', 'place.letGo': '[A]: let go',
    'place.hammer': 'Hammer! [B]', 'place.sync': 'Together!', 'place.part': '{what}: {a} of {b} done', 'place.done': '{what} is finished!', 'place.by': 'Built {d} by {who}',
    'place.new': 'You won a crate together! Carry it to what you want to build.',
  },
  no: {
    'place.fire': 'Leirbål', 'place.stage': 'Scene', 'place.tree': 'Trehytte', 'place.bridge': 'Bru og bønnekanon',
    'place.for.fire': 'Sett dere sammen, så faller kvelden på', 'place.for.stage': 'Spill musikk sammen', 'place.for.tree': 'Heis, vannballonger og taubane', 'place.for.bridge': 'Skyt hverandre ut av en kanon',
    'place.need': '{a} av {b} kasser', 'place.how': 'Vinn spill sammen for å få kasser', 'place.here': 'Bær kassa hit!',
    'place.crate': 'Materialer', 'place.party': 'Festkasse', 'place.crateSub': '[B]: løft den sammen', 'place.crateMany': '{n} kasser · [B]: løft sammen', 'place.partySub': '[B]: bær den hvor som helst, og slipp',
    'place.heavy': 'Tung! Det må to til', 'place.letGo': '[A]: slipp',
    'place.hammer': 'Hamre! [B]', 'place.sync': 'Sammen!', 'place.part': '{what}: {a} av {b} ferdig', 'place.done': '{what} er ferdig!', 'place.by': 'Bygd {d} av {who}',
    'place.new': 'Dere vant en kasse sammen! Bær den til det dere vil bygge.',
  },
});

const box = (key, w, h, d, r = 0.06) => sharedGeo(`plc-${key}`, () => new RoundedBoxGeometry(w, h, d, 2, r));
export function put(g, geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true;
  g.add(m);
  return m;
}

function makeCrate(party) {
  const g = new THREE.Group();
  put(g, box('crate', 1.25, 0.9, 1.25), toon(party ? 0xb56bff : 0xc98f55), 0, 0.45, 0);
  for (const y of [0.16, 0.74]) put(g, box('crateBand', 1.32, 0.14, 1.32, 0.04), toon(party ? 0xffc93c : 0x8a5a32), 0, y, 0);
  if (party) for (let i = 0; i < 4; i++) put(g, sharedGeo('plc-rocket', () => new THREE.ConeGeometry(0.13, 0.6, 10)), toon(PLAYER_COLORS[i].hex), (i % 2 ? 0.3 : -0.3), 1.15, i < 2 ? 0.3 : -0.3);
  else for (let i = 0; i < 4; i++) { const m = put(g, box('cratePlank', 0.2, 1.1, 0.09, 0.03), toon(i % 2 ? 0xe0ac70 : 0xd29a5c), -0.4 + i * 0.27, 1.05, (i % 2) * 0.24 - 0.1); m.rotation.z = (i - 1.5) * 0.12; }
  return g;
}

let ghostMat = null;
/**
 * A finished building stands still: every mesh in g that shares a material (and its shadow) becomes one, in g's own
 * space, so it costs a few draw calls and not a few dozen. What moves has userData.keep and stays as it is.
 */
export function settle(g) {
  const sets = new Map(), gone = [];
  g.updateMatrixWorld(true);
  const inv = g.matrixWorld.clone().invert(), m4 = new THREE.Matrix4();
  (function walk(o) {
    if (o !== g && o.userData.keep) return;
    if (o.isMesh && !o.material.transparent) {
      const k = `${o.material.uuid}|${o.castShadow}|${o.receiveShadow}`, q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n);
      q.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
      if (!sets.has(k)) sets.set(k, { o, list: [] });
      sets.get(k).list.push(q); gone.push(o);
    }
    for (const c of o.children) walk(c);
  })(g);
  for (const o of gone) o.removeFromParent();
  for (const { o, list } of sets.values()) {
    const m = put(g, mergeGeometries(list, false), o.material, 0, 0, 0, o.castShadow);
    m.receiveShadow = o.receiveShadow;
    for (const q of list) q.dispose();
  }
}

/** A see-through blueprint of a part. */
function ghostOf(part) {
  if (!ghostMat) { ghostMat = new THREE.MeshBasicMaterial({ color: 0x3f8fff, transparent: true, opacity: 0.2, depthWrite: false }); ghostMat.userData.shared = true; }
  const g = part.clone(true);
  g.traverse((o) => { if (o.isMesh) { o.material = ghostMat; o.castShadow = o.receiveShadow = false; } });
  return g;
}

export const Place = {
  /** The part builders of every building: makers[k](this) -> { parts: [Group], ...}, in the building's own space. */
  initPlace(makers) {
    this.P = placeOf(this.game.roster.progress);
    this.sites = {};
    this.raising = {};
    this.crates = [];
    this.decks = []; // flat floors: { x, z, hw, hd, top }
    this.sparksUp = [];
    for (const k of SITE_KEYS) {
      const spot = SPOTS[k], g = new THREE.Group();
      g.position.set(spot.x, 0, spot.z);
      this.scene.add(g);
      const S = { k, ...spot, g, ...makers[k].call(this, g), on: false };
      S.ghosts = S.parts.map((part) => { const gh = ghostOf(part); gh.visible = false; g.add(gh); return gh; });
      const done = Math.min(SITES[k], this.P.sites[k] || 0);
      S.parts.forEach((part, i) => { part.visible = i < done; g.add(part); });
      S.ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.75, 40), basic(0x3f8fff, { transparent: true, opacity: 0.55 }));
      S.ring.rotation.x = -Math.PI / 2; S.ring.position.y = 0.04;
      g.add(S.ring);
      S.label = this.game.ui.label('label');
      S.label.style.color = '#2f74d8';
      S.labelPos = new THREE.Vector3(spot.x, { tree: 3.4, stage: 5.1 }[k] || 2.7, spot.z);
      this.sites[k] = S;
      if (done >= SITES[k]) this.openSite(S);
    }
    this.crateLabel = this.game.ui.label('label');
    this.crateLabel.style.color = '#8a5a32';
    this.crateLabelPos = new THREE.Vector3();
    this.nextCrate(true);
    if (this.P.crates && !this.P.told && this.players.length) {
      this.P.told = 1; this.game.roster.save();
      this.later(1.2, () => { this.game.ui.toast(t('place.new'), 4200); say(t('place.new'), 'narrator'); });
    }
  },

  siteBuilt(k) { return this.sites[k].on; },

  /** A building stands: its floors, seats and things to do. */
  openSite(S) {
    S.on = true;
    S.ring.visible = false;
    for (const m of S.moves || []) m.userData.keep = true;
    for (const g of [...S.parts, ...(S.moves || [])]) settle(g);
    S.open?.call(this, S);
  },

  // ---------- crates ----------

  /** The next crate waits by the plaza (one at a time: the others are counted on its sign). */
  nextCrate(quiet = false) {
    const out = this.crates.filter((c) => !c.gone).length;
    if (this.P.crates <= out || this.crates.some((c) => !c.gone && (c.home || Math.hypot(c.x - PILE.x, c.z - PILE.z) < 3.2))) return; // (not on top of the one being carried off)
    if ([...this.entities.values()].some((e) => Math.hypot(e.x - PILE.x, e.z - PILE.z) < CR + 0.6)) return; // (nor on somebody)
    const party = allBuilt(this.P), g = makeCrate(party);
    const c = { g, party, x: PILE.x, z: PILE.z, y: 0, vx: 0, vz: 0, hands: [], home: true, yaw: 0, o: { x: PILE.x, z: PILE.z, r: CR, top: 0.92, crate: true } };
    g.position.set(c.x, 0, c.z);
    this.scene.add(g);
    this.obstacles.push(c.o);
    this.crates.push(c);
    if (!quiet) { this.game.audio.play('pop'); this.puffs.burst(_p.set(c.x, 0.6, c.z), 0xffffff, { count: 14, size: 0.4 }); }
  },

  dropCrate(c) {
    c.gone = true;
    for (const e of [...c.hands]) this.unhand(e);
    this.scene.remove(c.g);
    this.obstacles = this.obstacles.filter((o) => o !== c.o);
    this.crates = this.crates.filter((o) => o !== c);
  },

  takeHold(e, c) {
    e.busy = 'crate'; e.hands = c; e.handIn = { x: 0, y: 0 };
    e.on = null;
    e.slot = Math.atan2(e.x - c.x, e.z - c.z);
    c.hands.push(e);
    c.liftT = this.time;
    c.home = false;
    e.ch.squash(0.8);
    this.game.audio.play('select');
    if (c.hands.length === 1 && this.entities.size > 1) this.game.ui.toast(t('place.heavy'), 1500);
    else if (c.hands.length === 2) this.game.audio.play('rescue');
  },

  unhand(e) {
    const c = e.hands;
    if (!c) return;
    e.hands = null; e.busy = null; e.grounded = true; e.y = 0; e.vx = e.vz = e.vy = 0;
    c.hands = c.hands.filter((o) => o !== e);
    if (!c.hands.length && c.party && !c.gone && Math.hypot(c.x - PILE.x, c.z - PILE.z) > 2) this.partyCrate(c);
  },

  updateCrates(dt) {
    for (const c of [...this.crates]) {
      const n = c.hands.length;
      let tx = 0, tz = 0;
      for (const e of c.hands) { tx += e.handIn.x / n; tz -= e.handIn.y / n; }
      const sp = 7.5 * PULL[n], k = Math.min(1, dt * 7);
      c.vx += (tx * sp - c.vx) * k; c.vz += (tz * sp - c.vz) * k;
      c.x += c.vx * dt; c.z += c.vz * dt;
      for (const o of this.obstacles) {
        if (o === c.o || o.deck) continue;
        const dx = c.x - o.x, dz = c.z - o.z, d = Math.hypot(dx, dz), min = o.r + CR;
        if (d < min && d > 1e-4) { c.x = o.x + (dx / d) * min; c.z = o.z + (dz / d) * min; }
      }
      const rr = Math.hypot(c.x, c.z);
      if (rr > 42.6) { c.x *= 42.6 / rr; c.z *= 42.6 / rr; }
      const speed = Math.hypot(c.vx, c.vz);
      c.y += ((n > 1 ? 0.5 : 0) - c.y) * Math.min(1, dt * 9);
      if (n === 1 && speed > 0.8 && Math.random() < dt * 9) this.puffs.burst(_p.set(c.x, 0.15, c.z), 0xe8d3a0, { count: 2, size: 0.3, speed: 1.5, life: 0.5 });
      c.o.x = c.x; c.o.z = c.z; c.o.top = n ? undefined : 0.92; // (being carried it is no step)
      c.g.position.set(c.x, c.y + (n > 1 ? Math.abs(Math.sin(this.time * 9)) * 0.05 * Math.min(1, speed) : 0), c.z);
      c.g.rotation.z = Math.sin(this.time * 7) * 0.03 * Math.min(1, speed);
      // the carriers stand round it, each at their own side
      const by = [...c.hands].sort((a, b) => a.slot - b.slot);
      by.forEach((e, i) => {
        if (n > 1) { const nx = by[(i + 1) % n], gap = Math.PI * 2 / Math.max(n, 2); let d = nx.slot - e.slot; d = ((d % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2); if (d < gap * 0.8) { nx.slot += dt * 3; e.slot -= dt * 3; } }
        const ex = c.x + Math.sin(e.slot) * 1.32, ez = c.z + Math.cos(e.slot) * 1.32, kk = Math.min(1, dt * 14);
        e.x += (ex - e.x) * kk; e.z += (ez - e.z) * kk; e.y = 0;
        e.ch.targetYaw = Math.atan2(c.x - e.x, c.z - e.z);
        e.ch.group.position.set(e.x, e.y, e.z);
        e.ch.update(dt, { moving: Math.min(1, speed / 5 + (Math.hypot(e.handIn.x, e.handIn.y) > 0.2 ? 0.35 : 0)), grounded: true });
        e.ch.pivot.rotation.x = 0.16;
      });
      if (c.party || !n) continue;
      const S = Object.values(this.sites).find((s) => !isBuilt(this.P, s.k) && !this.raising[s.k] && Math.hypot(s.x - c.x, s.z - c.z) < 1.9);
      if (S) this.deliver(c, S);
    }
    if (!this.crates.some((c) => c.home)) this.nextCrate();
  },

  /** A crate on a building's ring: it opens, and there is hammering to do. */
  deliver(c, S) {
    const P = this.P, who = [...c.hands];
    for (const e of who) { const a = Math.atan2(e.x - S.x, e.z - S.z), r = Math.max(2.1, Math.hypot(e.x - S.x, e.z - S.z)); this.unhand(e); e.x = S.x + Math.sin(a) * r; e.z = S.z + Math.cos(a) * r; e.ch.pivot.rotation.x = 0; }
    this.dropCrate(c);
    P.crates = Math.max(0, P.crates - 1);
    const part = P.sites[S.k] || 0;
    P.sites[S.k] = part + 1; // (saved as built at once: leaving in the middle of the hammering loses nothing)
    if (isBuilt(P, S.k)) { P.by ||= {}; const names = [...this.entities.values()].map((e) => e.p.name); P.by[S.k] = names; remember(P, 'built', S.k, names); }
    this.game.roster.save();
    const g = S.parts[part];
    g.visible = true;
    for (const m of g.children) { m.userData.pop = 0; m.userData.s0 ||= m.scale.clone(); m.visible = false; }
    this.raising[S.k] = { S, part, g, hits: 0, need: 4 + 4 * Math.min(4, this.entities.size), last: null, shown: 0 };
    this.game.audio.play('break');
    this.puffs.burst(_p.set(S.x, 0.7, S.z), 0xe0ac70, { count: 24, speed: 5, size: 0.35 });
    this.game.ui.toast(t('place.hammer'), 1600);
  },

  /** One blow of the hammer. */
  hammer(e, R) {
    const now = this.time, both = R.last && R.last.e !== e && now - R.last.t < 0.24;
    R.hits += both ? 2 : 1;
    R.last = { e, t: now };
    e.ch.face(R.S.x - e.x, R.S.z - e.z);
    e.ch.squash(0.8);
    if (!e.hammerG) {
      e.hammerG = new THREE.Group();
      put(e.hammerG, sharedGeo('plc-haft', () => new THREE.CylinderGeometry(0.04, 0.05, 0.7, 8)), toon(0xa8713f), 0, 0.35, 0);
      put(e.hammerG, box('hammerHead', 0.42, 0.2, 0.2, 0.05), toon(0x8d94a8), 0, 0.72, 0);
    }
    e.ch.group.add(e.hammerG);
    e.hammerG.position.set(0.42, 0.45, 0.25);
    e.hammerT = 0.26;
    this.game.audio.noise(0.06, { vol: 0.16, freq: 900 });
    this.game.audio.tone(both ? 330 : 220, 0.09, { type: 'triangle', vol: 0.16, slide: 0.7 });
    this.puffs.burst(_p.set(e.x + (R.S.x - e.x) * 0.4, 0.5, e.z + (R.S.z - e.z) * 0.4), 0xffe0a0, { count: both ? 9 : 4, size: 0.2, speed: 3, life: 0.4 });
    if (both) this.emotes.floatText(_p.set(R.S.x, 1.9, R.S.z), t('place.sync'), { css: '#16b874', dx: (Math.random() - 0.5) * 1.6 });
  },

  updateRaising(dt) {
    for (const e of this.entities.values()) if (e.hammerT > 0) { e.hammerT -= dt; e.hammerG.rotation.x = 1.3 * Math.sin(Math.min(1, (0.26 - e.hammerT) / 0.13) * Math.PI / 2); if (e.hammerT <= 0) e.hammerG.removeFromParent(); }
    for (const R of Object.values(this.raising)) {
      const kids = R.g.children, k = Math.min(1, R.hits / R.need), upTo = Math.ceil(k * kids.length - 1e-6);
      while (R.shown < upTo) { const m = kids[R.shown++]; m.visible = true; m.userData.pop = 0.001; }
      let ready = true;
      for (const m of kids) {
        if (m.userData.pop > 0 && m.userData.pop < 1) { m.userData.pop = Math.min(1, m.userData.pop + dt * 4); const q = m.userData.pop, s = q < 1 ? 1 + Math.sin(q * Math.PI) * 0.35 - (1 - q) : 1; m.scale.copy(m.userData.s0).multiplyScalar(Math.max(0.01, s)); }
        if (m.userData.pop < 1) ready = false;
      }
      if (k < 1 || !ready) continue;
      delete this.raising[R.S.k];
      const what = t(`place.${R.S.k}`), all = SITES[R.S.k], done = R.part + 1 >= all;
      this.game.audio.play(done ? 'fanfare' : 'star');
      this.confetti.burst(_p.set(R.S.x, 2, R.S.z), 0, { count: done ? 70 : 26, speed: done ? 8 : 5, colors: PLAYER_COLORS.map((c) => c.hex).concat(COLORS.gold) });
      this.game.ui.toast(done ? t('place.done', { what }) : t('place.part', { what, a: R.part + 1, b: all }), done ? 3200 : 2200);
      if (done) { say(`${t('place.done', { what })} ${t(`place.for.${R.S.k}`)}`, 'narrator'); this.openSite(R.S); for (const e of this.entities.values()) if (!e.busy && !e.heldBy && !e.act && Math.hypot(e.x - R.S.x, e.z - R.S.z) < 9) this.emotes.play(e.ch, 'dance', { small: true, css: e.p.css }); }
    }
  },

  /** Everything is built: a crate set down is fireworks. */
  partyCrate(c) {
    this.P.crates = Math.max(0, this.P.crates - 1);
    this.game.roster.save();
    this.dropCrate(c);
    for (let i = 0; i < 9; i++) this.later(0.25 + i * 0.42 + Math.random() * 0.2, () => {
      const x = c.x + (Math.random() - 0.5) * 7, z = c.z - 2 + (Math.random() - 0.5) * 5, col = PLAYER_COLORS[i % PLAYER_COLORS.length].hex;
      this.game.audio.play('whoosh');
      this.later(0.55, () => { this.game.audio.play('pop'); this.game.audio.noise(0.5, { vol: 0.12, freq: 900 }); this.confetti.burst(_p.set(x, 6 + Math.random() * 3, z), 0, { count: 60, speed: 8, colors: [col, 0xffffff, 0xffc93c], life: 1.6, gravity: -5, size: 0.24 }); });
    });
  },

  // ---------- [B] near our things, and being busy with one ----------

  /** [B] next to something of ours: starts it and returns its name, or null. */
  placeB(e) {
    if (e.y < 0.5) {
      const c = this.crates.find((q) => Math.hypot(q.x - e.x, q.z - e.z) < CR + 1.15 && q.hands.length < 6);
      if (c) { this.takeHold(e, c); return 'crate'; }
    }
    const R = Object.values(this.raising).find((q) => Math.hypot(q.S.x - e.x, q.S.z - e.z) < q.S.r + 2);
    if (R) { this.hammer(e, R); return 'hammer'; }
    for (const S of Object.values(this.sites)) if (S.on && S.useB) { const did = S.useB.call(this, e, S); if (did) return did; }
    return null;
  },

  updateBusy(e, inp, dt) {
    if (e.busy === 'crate') {
      if (inp.aPressed || inp.bPressed) { this.unhand(e); e.ch.pivot.rotation.x = 0; this.game.audio.play('select'); return; }
      e.handIn = { x: inp.x, y: inp.y };
      this.hintOver(e, tFor(e.p, 'place.letGo'));
      return;
    }
    this.sites[e.busyAt]?.busy.call(this, e, inp, dt, this.sites[e.busyAt]);
  },

  /** Let go of everything (a player leaves, or a scene ends). */
  freeAll(e) {
    if (e.hands) this.unhand(e);
    if (e.holds) this.letGo(e);
    if (e.heldBy) this.letGo(e.heldBy);
    if (e.busy) { this.sites[e.busyAt]?.leave?.call(this, e, this.sites[e.busyAt]); e.busy = null; }
    if (e.act) e.act.who = e.act.who.filter((o) => o !== e);
    for (const o of this.entities.values()) if (o.on === e) o.on = null;
  },

  // ---------- every frame ----------

  updatePlace(dt) {
    this.updateCrates(dt);
    this.updateRaising(dt);
    const carried = this.crates.find((c) => c.hands.length && !c.party), ents = [...this.entities.values()];
    for (const S of Object.values(this.sites)) {
      const near = ents.some((e) => Math.hypot(e.x - S.x, e.z - S.z) < S.r + 5), raising = this.raising[S.k], done = isBuilt(this.P, S.k);
      S.ring.visible = !done && !raising;
      S.ring.scale.setScalar(carried ? 1 + Math.sin(this.time * 5) * 0.08 : 1);
      const next = this.P.sites[S.k] || 0;
      S.ghosts.forEach((gh, i) => { gh.visible = raising ? i === raising.part : !done && i === next && (near || !!carried); });
      let html = '';
      if (raising) html = `${t(`place.${S.k}`)}<small>${t('place.hammer')} ${Math.round(Math.min(1, raising.hits / raising.need) * 100)} %</small>`;
      else if (!done && (near || carried)) html = `${t(`place.${S.k}`)}<small>${carried ? t('place.here') : t(`place.for.${S.k}`)}</small><small>${t('place.need', { a: next, b: SITES[S.k] })}${carried || this.P.crates ? '' : ` · ${t('place.how')}`}</small>`;
      else if (done && S.sign) html = S.sign.call(this, S, ents) || '';
      S.label.style.display = html ? '' : 'none';
      if (html) { if (S.label.innerHTML !== html) S.label.innerHTML = html; this.game.ui.place(S.label, S.labelPos, this.camera); }
      if (S.on) S.update?.call(this, dt, S, ents);
    }
    const c = this.crates.find((q) => !q.hands.length);
    this.crateLabel.style.display = c && ents.length ? '' : 'none';
    if (c && ents.length) {
      const waiting = this.P.crates - this.crates.filter((q) => q.hands.length).length;
      const html = `${t(c.party ? 'place.party' : 'place.crate')}<small>${c.party ? t('place.partySub') : waiting > 1 ? t('place.crateMany', { n: waiting }) : t('place.crateSub')}</small>`;
      if (this.crateLabel.innerHTML !== html) this.crateLabel.innerHTML = html;
      this.crateLabelPos.set(c.x, c.y + 2.2, c.z);
      this.game.ui.place(this.crateLabel, this.crateLabelPos, this.camera);
    }
  },

  /** "Built 27 December by Ola and Kari" for a building's sign. */
  builtLine(k) {
    const l = this.P.log.find((q) => q.k === 'built' && q.what === k);
    if (!l) return '';
    const [y, m, d] = l.d.split('-').map(Number);
    const day = new Date(y, m - 1, d).toLocaleDateString(t('lang.name') === 'Norsk' ? 'nb-NO' : 'en-GB', { day: 'numeric', month: 'long' });
    return esc(t('place.by', { d: day, who: nameList(l.who) }));
  },

  /** Where the island ends (and the bridge and the islet, once they are there): keeps a bean on land. */
  keepOnLand(e, R) {
    const rr = Math.hypot(e.x, e.z);
    if (rr <= R) return;
    const S = this.sites?.bridge;
    if (S?.on) {
      const d = BRIDGE_DIR, along = e.x * d.x + e.z * d.z, side = e.x * d.z - e.z * d.x, isl = S.islet;
      const ix = e.x - isl.x, iz = e.z - isl.z, ir = Math.hypot(ix, iz);
      if (ir <= isl.r) return;
      if (along > R - 2 && along < isl.along && Math.abs(side) < 2.4) { // on the bridge: between its rails
        const s = THREE.MathUtils.clamp(side, -0.75, 0.75);
        e.x = d.x * along + d.z * s; e.z = d.z * along - d.x * s;
        return;
      }
      if (rr > R + 4) { e.x = isl.x + (ix / ir) * isl.r; e.z = isl.z + (iz / ir) * isl.r; return; }
    }
    e.x *= R / rr; e.z *= R / rr;
  },

  /** The highest flat floor under a spot (the stage, the lift): { top } or null. */
  deckUnder(x, z, prevY) {
    let best = null;
    for (const d of this.decks) if (Math.abs(x - d.x) < d.hw && Math.abs(z - d.z) < d.hd && prevY >= d.top - 0.35 && (!best || d.top > best.top)) best = d;
    return best;
  },
};
