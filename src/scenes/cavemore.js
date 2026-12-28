import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { t, addStrings } from '../core/i18n.js';
import { COLORS, toon, basic, sharedGeo, faceted } from '../core/palette.js';
import { seeded } from '../core/world.js';
import { LIGHTS, OIL_PRICE, makeOil } from './cavelamp.js';
import { simpleGraphics } from '../core/gfx.js';
import { TL, caveQuery, caveSearch, makeHeart } from './cave.js';

// Crystal Caves, what lies around the three caves:
// - GEAR: things that change how you move, for the rest of the run (bought in camp or found in a locked chest);
// - the camp between the caves: Digby the mole sells three pieces of gear and a bundle of ropes and bombs. Everyone
//   pays with the gems they carried out themselves;
// - a key and a locked chest in every cave, far from each other;
// - the way up: at the bottom lies the Crystal Heart. Take it and the goo rises: climb out, with rocks coming down;
// - the light: a lamp that goes with whoever leads, glowing crystals, a back wall with some depth.
// The scene (cave.js) mixes this in. Levels here have the same shape as generateCave()'s.

addStrings({
  en: {
    'cave.camp': 'Digby\'s camp', 'cave.campSub': 'Spend your gems, then go on down',
    'cave.campTip': 'Stand by something and press [B] to buy it. Gear lasts until you are out of the caves.',
    'cave.buy': '[B]: buy', 'cave.owned': 'You have it', 'cave.tooDear': '{n} gems short',
    'cave.got': '{name}: {thing}!',
    'cave.gear.boots': 'Frog boots', 'cave.gear.boots.d': 'Jump a whole block higher',
    'cave.gear.brolly': 'Umbrella', 'cave.gear.brolly.d': 'Hold [A] in the air to float down. No more hard landings',
    'cave.gear.gloves': 'Climbing gloves', 'cave.gear.gloves.d': 'Hold toward a wall to cling to it, [A] jumps off',
    'cave.gear.magnet': 'Magnet', 'cave.gear.magnet.d': 'Gems and gold fly to you',
    'cave.gear.hat': 'Hard hat', 'cave.gear.hat.d': 'The first bump in every cave costs nothing',
    'cave.gear.heart': 'Big heart', 'cave.gear.heart.d': 'Four hearts instead of three',
    'cave.gear.bigbomb': 'Boom bag', 'cave.gear.bigbomb.d': 'Your pop bombs clear twice as much',
    'cave.gear.bundle': 'Ropes and bombs', 'cave.gear.bundle.d': '3 ropes and 3 pop bombs. You can buy this again',
    'cave.keyFound': '{name} has the key! Somewhere there is a chest.',
    'cave.locked': 'Locked. The key is somewhere in this cave.',
    'cave.chestGems': '{name}: {n} gems!',
    'cave.lostGems': 'Half your gems are gone.',
    'cave.escape': 'The way up', 'cave.escapeSub': 'Take the Crystal Heart',
    'cave.run': 'Climb!', 'cave.runSub': 'The goo is rising',
    'cave.again': 'The Heart sank back down. Try again!',
    'cave.out': 'You got the Crystal Heart out!',
    'cave.hud.up': '{n} m to go',
  },
  no: {
    'cave.camp': 'Leiren til Digby', 'cave.campSub': 'Bruk edelsteinene, og gå så videre ned',
    'cave.campTip': 'Stå ved en ting og trykk [B] for å kjøpe den. Utstyret varer til dere er ute av grottene.',
    'cave.buy': '[B]: kjøp', 'cave.owned': 'Du har den', 'cave.tooDear': 'Mangler {n} edelsteiner',
    'cave.got': '{name}: {thing}!',
    'cave.gear.boots': 'Froskestøvler', 'cave.gear.boots.d': 'Hopp en hel blokk høyere',
    'cave.gear.brolly': 'Paraply', 'cave.gear.brolly.d': 'Hold [A] i lufta for å sveve ned. Ingen harde landinger mer',
    'cave.gear.gloves': 'Klatrehansker', 'cave.gear.gloves.d': 'Hold mot en vegg for å henge fast, [A] hopper fra',
    'cave.gear.magnet': 'Magnet', 'cave.gear.magnet.d': 'Edelsteiner og gull flyr til deg',
    'cave.gear.hat': 'Hjelm', 'cave.gear.hat.d': 'Den første smellen i hver grotte koster ingenting',
    'cave.gear.heart': 'Stort hjerte', 'cave.gear.heart.d': 'Fire hjerter i stedet for tre',
    'cave.gear.bigbomb': 'Smellesekk', 'cave.gear.bigbomb.d': 'Poppbombene dine rydder dobbelt så mye',
    'cave.gear.bundle': 'Tau og bomber', 'cave.gear.bundle.d': '3 tau og 3 poppbomber. Kan kjøpes flere ganger',
    'cave.keyFound': '{name} har nøkkelen! Et sted finnes det en kiste.',
    'cave.locked': 'Låst. Nøkkelen er et sted i denne grotten.',
    'cave.chestGems': '{name}: {n} edelsteiner!',
    'cave.lostGems': 'Halvparten av edelsteinene er borte.',
    'cave.escape': 'Veien opp', 'cave.escapeSub': 'Ta Krystallhjertet',
    'cave.run': 'Klatre!', 'cave.runSub': 'Slimet stiger',
    'cave.again': 'Hjertet sank ned igjen. Prøv på nytt!',
    'cave.out': 'Dere fikk Krystallhjertet ut!',
    'cave.hud.up': '{n} m igjen',
  },
});

export const GEAR = {
  boots: { price: 36, color: 0x5fd068 },
  brolly: { price: 28, color: 0xff5d73 },
  gloves: { price: 42, color: 0xffa94d },
  magnet: { price: 24, color: 0xe5484d },
  hat: { price: 32, color: 0xffd23f },
  heart: { price: 45, color: 0xff7eb6 },
  bigbomb: { price: 26, color: 0x9b5de5 },
};
export const GEAR_IDS = Object.keys(GEAR);
export const BUNDLE_PRICE = 12;
const CHEST_GEMS = 25;

// ---------- hand-made levels: the camp, and the pieces of the way up ----------

const CHAR = { '#': 'DIRT', R: 'ROCK', H: 'LADDER', V: 'VINE', '=': 'PLAT', m: 'MUSH', x: 'CRUMB', '^': 'SPIKE', h: 'HONEY' };

/** Rows of text (without the rock frame) as a level like generateCave()'s: no treasure, no critters. */
function levelFrom(rows, depth) {
  const W = rows[0].length + 2, H = rows.length + 2;
  const grid = new Uint8Array(W * H).fill(TL.ROCK);
  const gems = [];
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    grid[(y + 1) * W + x + 1] = TL[CHAR[ch] || 'EMPTY'];
    if (ch === '*' || ch === '$') gems.push({ c: x + 1, r: y + 1, kind: ch === '*' ? 'gem' : 'gold' });
  }));
  return { W, H, grid, depth, gems, crates: [], snowballs: [], hearts: [], stalactites: [], bats: [], grumbles: [], plants: [], puppy: null, need: [], safe: true, special: true };
}

const CAMP = [
  '########################',
  '####................####',
  '##....................##',
  '#......................#',
  '#......................#',
  '........................',
  '........................',
  '........................',
  '########################',
  '########################',
  '########################',
  '########################',
];

/** The camp before cave `depth`: what Digby sells is drawn from the seed. */
export function campLevel(seed, depth) {
  const lv = levelFrom(CAMP, depth);
  const rand = seeded((seed * 31 + depth * 977 + 5) >>> 0);
  const pool = GEAR_IDS.slice();
  lv.stock = [];
  for (let k = 0; k < 3; k++) lv.stock.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  lv.stock.push('bundle', 'oil');
  lv.entrance = { c: 3, r: 8 };
  lv.exit = { c: 22, r: 8 };
  return lv;
}

// Pieces of the way up, 16 wide and 8 high. Each has footing on its bottom row and again near its top, so any piece
// fits on any other; the finished shaft is checked with the movement model all the same (see escapeLevel).
export const CLIMBS = [
  ['................', '................', '..====....====..', '...*........*...', '.....======.....', '................', '................', '##====.##.====##'],
  ['....V......V....', '....V......V....', '....V......V....', '....V..##..V....', '....V..##..V....', '....V......V....', '.......**.......', '..====....====..'],
  ['................', '................', '..====.##.====..', '.......##.......', '.....*....*.....', '................', '.....m....m.....', '#.====.##.====.#'],
  ['................', '.xxxx......xxxx.', '................', '.......$$.......', '....xxxxxxxx....', '................', '................', '..===......===..'],
  ['...H........H...', '...H........H...', '...H..####..H...', '...H...**...H...', '...H........H...', '...H........H...', '...H........H...', '##=H==....==H=##'],
  ['................', '..======........', '....*...........', '................', '......========..', '................', '......^.........', '..====####====..'],
  ['................', '###==......==###', '................', '...##......##...', '.......**.......', '.....======.....', '................', '#.====....====.#'],
  ['................', '....==....==....', '.....*....*.....', '..===..==..===..', '................', '.....======.....', '................', '.=====.##.=====.'],
  ['................', '...xx.####.xx...', '................', '................', '...====..====...', '......^..^......', '......####......', '.xx==......==xx.'],
];
const TOP = ['................', '................', '................', '................', '................', '....========....'];
const BASE = ['................', '.====......====.', '................', '................', '.....======.....', '................', '................', '################'];

/** The shaft out of the caves, from the Crystal Heart's hall to the door at the top. Checked: it can be climbed. */
export function escapeLevel(seed, pieces = 7, only = null, any = false) {
  const rand = seeded((seed * 131 + 77) >>> 0);
  for (let attempt = 0; attempt < 60; attempt++) {
    const rows = [...TOP];
    let last = -1;
    for (let k = 0; k < pieces; k++) {
      let i = only ? only[k % only.length] : Math.floor(rand() * CLIMBS.length);
      if (!only && i === last) i = (i + 1) % CLIMBS.length;
      last = i;
      rows.push(...(rand() < 0.5 || only ? CLIMBS[i] : CLIMBS[i].map((r) => [...r].reverse().join(''))));
    }
    rows.push(...BASE);
    const lv = levelFrom(rows, 2);
    lv.entrance = { c: 3, r: lv.H - 3 };
    lv.exit = { c: 8, r: TOP.length - 1 };
    lv.heart = { c: 9, r: lv.H - 3 };
    if (any || climbable(lv)) { lv.attempts = attempt + 1; return lv; }
  }
  return null;
}

/** Up the shaft without touching a danger, with the crumbly floors in place. */
export function climbable(lv) {
  const q = caveQuery(lv, null, { safe: true });
  const s = caveSearch(q, lv.entrance.r * lv.W + lv.entrance.c);
  return !!s.seen[lv.exit.r * lv.W + lv.exit.c];
}

/** A key and a locked chest on floor you can reach, far from each other (after everything else, with its own dice). */
export function hideTreasure(lv, seed) {
  const { W, H } = lv;
  const rand = seeded((seed * 57 + lv.depth * 13 + 3) >>> 0);
  const q = caveQuery(lv, null, { safe: true });
  const s = caveSearch(q, lv.entrance.r * W + lv.entrance.c);
  const taken = new Set();
  const busy = (c, r) => taken.add(r * W + c);
  for (const list of [lv.gems, lv.crates, lv.snowballs, lv.hearts]) for (const o of list) busy(o.c, o.r);
  if (lv.puppy) busy(lv.puppy.c, lv.puppy.r);
  const spots = [];
  for (let i = 0; i < W * H; i++) {
    if (!s.seen[i] || taken.has(i)) continue;
    const c = i % W, r = Math.floor(i / W);
    if (q.at(c, r) !== TL.EMPTY || ![TL.DIRT, TL.ROCK, TL.GOLD].includes(q.at(c, r + 1)) || !q.pass(c, r - 1)) continue;
    if (Math.abs(c - lv.entrance.c) + Math.abs(r - lv.entrance.r) < 9 || Math.abs(c - lv.exit.c) + Math.abs(r - lv.exit.r) < 5) continue;
    spots.push({ c, r });
  }
  lv.key = lv.chest = null;
  if (spots.length < 2) return lv;
  let best = null;
  for (let k = 0; k < 24; k++) {
    const a = spots[Math.floor(rand() * spots.length)], b = spots[Math.floor(rand() * spots.length)];
    const d = Math.abs(a.c - b.c) + Math.abs(a.r - b.r) + rand() * 8;
    if (!best || d > best.d) best = { a, b, d };
  }
  if (Math.abs(best.a.c - best.b.c) + Math.abs(best.a.r - best.b.r) < 8) return lv;
  lv.key = best.a;
  lv.chest = best.b;
  return lv;
}

// ---------- models ----------

const G = {
  box: (key, w, h, d, r = 0.05) => sharedGeo(`cm-${key}`, () => new RoundedBoxGeometry(w, h, d, 2, r)),
  sph: (r, w = 14, h = 10) => sharedGeo(`cmSph${r}|${w}`, () => new THREE.SphereGeometry(r, w, h)),
  cyl: (key, a, b, h, s = 12) => sharedGeo(`cm-${key}`, () => new THREE.CylinderGeometry(a, b, h, s)),
  cone: (key, r, h, s = 12) => sharedGeo(`cm-${key}`, () => new THREE.ConeGeometry(r, h, s)),
  tor: (key, r, w, arc = Math.PI * 2) => sharedGeo(`cm-${key}`, () => new THREE.TorusGeometry(r, w, 8, 20, arc)),
};
function put(g, geometry, mat, x = 0, y = 0, z = 0, shadow = false) {
  const m = new THREE.Mesh(geometry, mat);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  g.add(m);
  return m;
}

/** What stands on Digby's pedestals (and pops out of the chest). About 0.6 high, its middle at 0. */
export function makeGearModel(id) {
  const g = new THREE.Group();
  const m = toon(GEAR[id]?.color ?? 0xe8c07a), dark = toon(COLORS.ink), white = toon(COLORS.white);
  if (id === 'boots') {
    for (const s of [-1, 1]) {
      put(g, G.cyl('bootLeg', 0.12, 0.13, 0.32), m, s * 0.17, 0.05, 0, true);
      put(g, G.sph(0.15), m, s * 0.17, -0.14, 0.09, true).scale.set(1, 0.75, 1.5);
      for (const e of [-1, 1]) { put(g, G.sph(0.055), white, s * 0.17 + e * 0.06, -0.03, 0.2); put(g, G.sph(0.028), dark, s * 0.17 + e * 0.06, -0.03, 0.25); }
    }
  } else if (id === 'brolly') {
    const top = put(g, sharedGeo('cm-brolly', () => new THREE.SphereGeometry(0.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), m, 0, 0.05, 0, true);
    top.scale.y = 0.75;
    top.material = toon(GEAR.brolly.color, { side: THREE.DoubleSide });
    put(g, G.cyl('brollyStick', 0.025, 0.025, 0.6, 8), toon(0x8a5a34), 0, -0.05, 0);
    put(g, G.tor('brollyHook', 0.07, 0.025, Math.PI), toon(0x8a5a34), 0.07, -0.35, 0).rotation.z = Math.PI;
    put(g, G.sph(0.045), white, 0, 0.37, 0);
  } else if (id === 'gloves') {
    for (const s of [-1, 1]) {
      put(g, G.box('palm', 0.24, 0.26, 0.14, 0.06), m, s * 0.18, -0.02, 0, true);
      for (let k = -1; k <= 1; k++) { put(g, G.box('finger', 0.07, 0.16, 0.1, 0.03), m, s * 0.18 + k * 0.08, 0.17, 0, true); put(g, G.cone('claw', 0.03, 0.08, 6), white, s * 0.18 + k * 0.08, 0.28, 0); }
      put(g, G.box('cuff', 0.28, 0.08, 0.18, 0.03), toon(0x8a5a34), s * 0.18, -0.18, 0);
    }
  } else if (id === 'magnet') {
    put(g, G.tor('magnet', 0.2, 0.085, Math.PI), m, 0, 0.02, 0, true).rotation.z = Math.PI;
    for (const s of [-1, 1]) { put(g, G.cyl('magLeg', 0.085, 0.085, 0.16), m, s * 0.2, 0.09, 0, true); put(g, G.cyl('magTip', 0.088, 0.088, 0.1), white, s * 0.2, 0.21, 0); }
  } else if (id === 'hat') {
    const dome = put(g, sharedGeo('cm-hard', () => new THREE.SphereGeometry(0.32, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2)), m, 0, -0.08, 0, true);
    dome.scale.y = 0.9;
    put(g, G.cyl('brim', 0.42, 0.42, 0.05, 20), m, 0, -0.08, 0, true);
    put(g, G.sph(0.09), basic(0xfff3b0), 0, 0.06, 0.29);
    put(g, G.tor('lampRing', 0.1, 0.03), toon(0x8f96a8), 0, 0.06, 0.29);
  } else if (id === 'heart') {
    const h = makeHeart(0xff7eb6, 0x440022);
    h.scale.setScalar(2);
    g.add(h);
  } else if (id === 'bigbomb') {
    put(g, G.sph(0.24), m, 0, -0.05, 0, true).scale.set(1.15, 1, 1);
    put(g, G.cyl('sackNeck', 0.09, 0.14, 0.14), m, 0, 0.2, 0);
    put(g, G.tor('sackTie', 0.1, 0.03), toon(0xe8c07a), 0, 0.17, 0).rotation.x = Math.PI / 2;
    put(g, G.sph(0.11), toon(0xff7eb6), 0.2, -0.17, 0.2);
    put(g, G.sph(0.05), basic(0xffe14d), 0.2, -0.02, 0.2);
  } else { // the bundle
    const coil = put(g, G.tor('coil', 0.19, 0.075), toon(0xe8c07a), -0.12, -0.06, 0, true);
    coil.rotation.y = 0.3;
    put(g, G.sph(0.17), toon(0xff7eb6), 0.2, -0.1, 0.08, true);
    put(g, G.sph(0.045), basic(0xffe14d), 0.2, 0.11, 0.08);
  }
  return g;
}

function makeDigby() {
  const g = new THREE.Group();
  const fur = toon(0x6b5668), skin = toon(0xffb3c1), ink = toon(COLORS.ink), white = toon(COLORS.white);
  put(g, G.sph(0.55, 20, 14), fur, 0, 0.55, 0, true).scale.set(1.05, 1.15, 0.95);
  put(g, G.sph(0.4, 16, 12), toon(0x8a7288), 0, 0.42, 0.24).scale.set(0.95, 1, 0.8);
  const head = new THREE.Group();
  head.position.set(0, 1.05, 0.12);
  put(head, G.sph(0.4, 18, 12), fur, 0, 0.05, 0, true);
  put(head, G.cone('snout', 0.17, 0.3), toon(0x8a7288), 0, 0, 0.42).rotation.x = Math.PI / 2;
  put(head, G.sph(0.09), skin, 0, 0.0, 0.6);
  for (const s of [-1, 1]) {
    // round glasses: a mole sees badly
    put(head, G.sph(0.115), white, s * 0.16, 0.16, 0.33).scale.z = 0.5;
    put(head, G.sph(0.05), ink, s * 0.15, 0.16, 0.39);
    put(head, G.tor('specs', 0.125, 0.025), toon(COLORS.gold), s * 0.16, 0.16, 0.36);
    put(g, G.sph(0.14), skin, s * 0.56, 0.6, 0.24, true).scale.set(1, 1.2, 0.7);
  }
  const hat = makeGearModel('hat');
  hat.position.set(0, 0.42, -0.02);
  hat.scale.setScalar(1.05);
  head.add(hat);
  g.add(head);
  put(g, G.box('scarf', 0.72, 0.16, 0.62, 0.07), toon(0xff5d73), 0, 0.84, 0.06);
  g.userData.head = head;
  return g;
}

function makeKey() {
  const g = new THREE.Group();
  const m = toon(0xffd23f, { emissive: 0x4a3300 });
  put(g, G.tor('keyRing', 0.15, 0.05), m, 0, 0.18, 0, true);
  put(g, G.cyl('keyRod', 0.045, 0.045, 0.42), m, 0, -0.14, 0, true);
  for (const y of [-0.22, -0.32]) put(g, G.box('keyTooth', 0.14, 0.06, 0.06, 0.02), m, 0.08, y, 0);
  return g;
}

function makeChest() {
  const g = new THREE.Group();
  const wood = toon(0x8f4fd0), band = toon(0xffd23f, { emissive: 0x221800 });
  put(g, G.box('chest', 0.95, 0.5, 0.75, 0.06), wood, 0, 0.25, 0, true);
  const lid = new THREE.Group();
  lid.position.set(0, 0.5, -0.36);
  const top = put(lid, sharedGeo('cm-lid', () => new THREE.CylinderGeometry(0.375, 0.375, 0.95, 16, 1, false, 0, Math.PI)), wood, 0, 0, 0.36, true);
  top.rotation.set(0, 0, Math.PI / 2);
  for (const x of [-0.36, 0.36]) { const b = put(lid, sharedGeo('cm-lidBand', () => new THREE.CylinderGeometry(0.39, 0.39, 0.1, 16, 1, false, 0, Math.PI)), band, x, 0, 0.36); b.rotation.z = Math.PI / 2; put(g, G.box('band', 0.1, 0.52, 0.79, 0.02), band, x, 0.25, 0); }
  g.add(lid);
  put(g, G.box('lock', 0.2, 0.24, 0.08, 0.03), band, 0, 0.44, 0.39);
  put(g, G.sph(0.04), toon(COLORS.ink), 0, 0.46, 0.44);
  g.userData.lid = lid;
  return g;
}

let glowTex = null;
/** A soft round glow (one shared texture). */
function glowMaterial(color, opacity) {
  if (!glowTex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.4, 'rgba(255,255,255,0.35)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(c);
  }
  return new THREE.MeshBasicMaterial({ map: glowTex, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });
}

// ---------- icons for the chip ----------
const ic = (body) => `<svg viewBox="0 0 10 10" style="width:0.95em;height:0.95em;vertical-align:-0.12em;margin-left:0.22em">${body}</svg>`;
const ICON = {
  boots: ic('<path d="M3 1h3v4.4l2.6 1.2a1.2 1.2 0 0 1 .7 1.1V9H3z" fill="#3fae4b"/>'),
  brolly: ic('<path d="M.5 5.2a4.5 4.5 0 0 1 9 0z" fill="#ff5d73"/><path d="M5 5v3.4a.9.9 0 0 1-1.8 0" fill="none" stroke="#8a5a34"/>'),
  gloves: ic('<path d="M2 9V4.2l1-.2V1.6h1.2V4h.6V1h1.2v3h.6V1.6h1.2V9z" fill="#f08c2e"/>'),
  magnet: ic('<path d="M1 1h2.6v4a1.4 1.4 0 0 0 2.8 0V1H9v4a4 4 0 0 1-8 0z" fill="#e5484d"/><path d="M1 1h2.6v1.6H1zM6.4 1H9v1.6H6.4z" fill="#98a0b3"/>'),
  hat: ic('<path d="M1.6 6.6a3.4 3.9 0 0 1 6.8 0zM.4 6.6h9.2v1.3H.4z" fill="#e0a800"/>'),
  heart: ic('<path d="M5 8.6C2 6.4.4 4.8.4 3A2.3 2.3 0 0 1 5 1.9 2.3 2.3 0 0 1 9.6 3C9.6 4.8 8 6.4 5 8.6Z" fill="#ff7eb6"/>'),
  bigbomb: ic('<circle cx="4.6" cy="6" r="3.6" fill="#9b5de5"/><path d="M6.8 3.2 8.6 1" stroke="#e0a800" stroke-width="1.2"/>'),
};
export const gearIcons = (e) => [...e.gear].map((id) => ICON[id] || '').join('');

// ---------- the mixin ----------

const FLOAT_FALL = -3.6;
const DEBRIS_SPEED = 9.5;

export const CaveMore = {
  /** Lamp light: the caves are dim, with a warm lamp that goes with whoever leads. */
  setupLight(lights) {
    lights.hemi.color.set(0xd9d0ff);
    lights.hemi.groundColor.set(0x6a5aa0);
    this.hemi = lights.hemi;
    lights.hemi.intensity = 1.15;
    lights.sun.intensity = 1.5;
    this.lamp = new THREE.PointLight(0xffc27a, 0, 14, 1.0);
    this.scene.add(this.lamp);
  },

  updateLight(dt, lead) {
    const camp = this.kind === 'camp';
    const x = camp ? this.camX : lead ? lead.body.x : this.camX, y = camp ? this.bottomOf(8) + 1.4 : lead ? lead.body.y + 1.2 : this.camY;
    const k = Math.min(1, dt * 7);
    this.lamp.position.x += (x - this.lamp.position.x) * k;
    this.lamp.position.y += (y - this.lamp.position.y) * k;
    this.lamp.position.z = 2.9;
    this.lamp.intensity = (camp ? 15 : 11) + Math.sin(this.time * 9) * 0.5 + Math.sin(this.time * 5.3) * 0.5;
    this.lamp.color.set(this.kind === 'escape' && this.tide?.on ? 0xffa27a : 0xffc27a);
  },

  /** Depth behind the tiles: bulging rock on the back wall, fossils, old mine beams, and a glow round the crystals. */
  buildBackdrop(rand) {
    const used = [];
    const apart = (c, r) => used.every((u) => Math.abs(u[0] - c) + Math.abs(u[1] - r) > 5);
    const { W, H } = this.lv, g = this.levelGroup, th = this.theme;
    const n = Math.floor(W * H * 0.16);
    const lumps = new THREE.InstancedMesh(sharedGeo('cm-lump', () => faceted(new THREE.IcosahedronGeometry(1, 1))), toon(0xffffff), n);
    const o = new THREE.Object3D(), base = new THREE.Color(th.wall), col = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const s = 0.5 + rand() * 1.5;
      o.position.set(rand() * W, rand() * H, -1.08);
      o.scale.set(s * (1 + rand() * 0.6), s, 0.12 + rand() * 0.16);
      o.rotation.set(0, 0, rand() * 3);
      o.updateMatrix();
      lumps.setMatrixAt(k, o.matrix);
      lumps.setColorAt(k, col.copy(base).multiplyScalar(0.82 + rand() * 0.34));
    }
    lumps.receiveShadow = true;
    g.add(lumps);
    const open = (c, r) => this.tile(c, r) === TL.EMPTY;
    const roomy = (c, r) => { for (let dc = -1; dc <= 1; dc++) for (let dr = 0; dr <= 1; dr++) if (!open(c + dc, r - dr)) return false; return true; };
    const old = toon(new THREE.Color(th.wall).lerp(new THREE.Color(0xffffff), 0.22).getHex()), wood = toon(0x7d5640);
    let fossils = 0, beams = 0;
    for (let tries = 0; tries < 400 && (fossils < 7 || beams < 6); tries++) {
      const c = 2 + Math.floor(rand() * (W - 4)), r = 2 + Math.floor(rand() * (H - 4));
      if (this.kind === 'camp' || !roomy(c, r) || !apart(c, r)) continue;
      used.push([c, r]);
      const x = c + 0.5, y = this.bottomOf(r) + 1;
      if (this.passable(c, r + 1) === false && beams < 6 && roomy(c + 1, r)) {
        beams++;
        const lean = (rand() - 0.5) * 0.12;
        for (const s of [-1, 1]) put(g, G.box('beam', 0.2, 2, 0.12, 0.03), wood, x + 0.5 + s * 1.1, y, -0.86).rotation.z = lean;
        put(g, G.box('beamTop', 2.7, 0.2, 0.14, 0.03), wood, x + 0.5 - lean * 1.2, y + 0.95, -0.84).rotation.z = lean;
      } else if (fossils < 7) {
        fossils++;
        if (rand() < 0.5) { // a snail shell in the stone
          for (let k = 0; k < 3; k++) put(g, G.tor(`fos${k}`, 0.5 - k * 0.16, 0.07 - k * 0.012, Math.PI * 1.7), old, x + k * 0.05, y, -0.86).rotation.z = k * 1.9;
        } else { // a fish
          put(g, G.box('spine', 1.1, 0.07, 0.06, 0.02), old, x, y, -0.86);
          for (let k = 0; k < 5; k++) put(g, G.box('rib', 0.06, 0.62 - Math.abs(k - 1) * 0.12, 0.06, 0.02), old, x - 0.3 + k * 0.18, y, -0.86).rotation.z = 0.25;
          put(g, G.sph(0.2), old, x - 0.62, y, -0.88).scale.z = 0.3;
          for (const s of [-1, 1]) put(g, G.box('tail', 0.34, 0.07, 0.06, 0.02), old, x + 0.62, y + s * 0.12, -0.86).rotation.z = s * 0.7;
        }
      }
    }
  },

  addGlow(x, y, color, size = 1.6, opacity = 0.35, z = -0.6) {
    if (simpleGraphics()) return null;
    const m = new THREE.Mesh(sharedGeo('cm-glow', () => new THREE.PlaneGeometry(1, 1)), glowMaterial(color, opacity));
    m.position.set(x, y, z);
    m.scale.setScalar(size);
    this.levelGroup.add(m);
    return m;
  },

  // ---------- gear ----------

  gearLabel(id) { return t(`cave.gear.${id}`); },

  giveGear(e, id) {
    if (id === 'bundle') { e.ropes = Math.min(this.maxItems, e.ropes + 3); e.bombs = Math.min(this.maxItems, e.bombs + 3); } else {
      e.gear.add(id);
      if (id === 'heart') { e.maxHearts = 4; e.hearts = Math.min(4, e.hearts + 1); e.heartShow = 2.2; }
      if (id === 'boots') e.phys = { ...e.phys, jump: 18.4 };
      if (id === 'hat') e.hatFresh = true;
      if (id === 'brolly' && !e.brolly) { e.brolly = makeGearModel('brolly'); e.brolly.scale.setScalar(1.9); e.brolly.visible = false; this.scene.add(e.brolly); }
    }
    const b = e.body;
    e.ch.squash(1.35);
    this.game.audio.play('star');
    this.confetti.burst(new THREE.Vector3(b.x, b.y + 1.2, 0.4), 0, { count: 22, speed: 5, colors: [GEAR[id]?.color ?? 0xe8c07a, COLORS.gold, COLORS.white] });
    this.game.ui.toast(`${t('cave.got', { name: e.p.name, thing: this.gearLabel(id) })} ${t(`cave.gear.${id}.d`)}`, 3000);
  },

  /** Umbrella and gloves, after the normal jump (cave.js updateExplorer). Returns true when they jumped off a wall. */
  gearMove(e, ctrl) {
    const b = e.body;
    let off = false;
    e.cling = 0;
    if (e.gear.has('gloves') && !b.grounded && b.vy < 2 && Math.abs(ctrl.x) > 0.4) {
      const dir = Math.sign(ctrl.x), c = Math.floor(b.x + dir * (b.w / 2 + 0.12)), r = this.rowAt(b.y + 0.45);
      if (this.tile(c, r) !== TL.MUSH && !this.passable(c, r)) {
        e.cling = dir;
        b.vy = Math.max(b.vy, -1.6);
        e.peakY = b.y;
        if (ctrl.aPressed) { b.vy = 14.6; b.vx = -dir * 6.5; e.knock = 0.14; b.buffer = 0; b.coyote = 0; e.cling = 0; off = true; }
      }
    }
    const floating = !off && !e.cling && e.gear.has('brolly') && ctrl.a && !b.grounded && b.vy < FLOAT_FALL;
    if (floating) { b.vy = FLOAT_FALL; e.peakY = b.y + 1; }
    e.floating = floating;
    return off;
  },

  /** The hard hat takes the first bump in each cave. */
  hatTakes(e) {
    if (!e.gear.has('hat') || !e.hatFresh) return false;
    e.hatFresh = false;
    this.game.audio.play('bump');
    this.confetti.burst(new THREE.Vector3(e.body.x, e.body.y + 1, 0.4), 0, { count: 10, speed: 4, colors: [GEAR.hat.color, COLORS.white] });
    return true;
  },

  pullGems(dt) {
    for (const e of this.ents) {
      if (e.state !== 'play' || !e.gear.has('magnet')) continue;
      for (const pk of this.pickups) {
        if (pk.taken || pk.heart) continue;
        const dx = e.body.x - pk.x, dy = e.body.y + 0.45 - pk.y, d = Math.hypot(dx, dy);
        if (d > 3.6 || d < 0.05) continue;
        const v = Math.min(d, (13 - d * 2) * dt);
        pk.x += (dx / d) * v;
        pk.y += (dy / d) * v;
        pk.baseY = pk.y;
        pk.body = null;
        pk.mesh.position.x = pk.x;
      }
    }
  },

  // ---------- the camp ----------

  buildCamp() {
    const g = this.levelGroup, floor = this.bottomOf(8);
    this.stalls = this.lv.stock.map((id, k) => {
      const x = 8.3 + k * 2.45;
      const top = put(g, G.cyl('pedTop', 0.62, 0.62, 0.12, 20), toon(0xd9a66b), x, floor + 0.62, -0.55, true);
      top.receiveShadow = true;
      put(g, G.cyl('pedLeg', 0.3, 0.45, 0.58, 12), toon(0x8a5a34), x, floor + 0.29, -0.55, true);
      const model = id === 'oil' ? makeOil() : makeGearModel(id);
      model.position.set(x, floor + 1.15, -0.5);
      model.scale.setScalar(1.25);
      g.add(model);
      this.addGlow(x, floor + 1.15, GEAR[id]?.color ?? (id === 'oil' ? 0xffc46b : 0xe8c07a), 2.6, 0.4, -0.9);
      const price = id === 'oil' ? OIL_PRICE : GEAR[id]?.price ?? BUNDLE_PRICE;
      const tag = this.game.ui.label('label cave-tag');
      tag.innerHTML = `${this.gearLabel(id)}<small>${price} \u25C6</small>`;
      tag.style.display = 'none'; // (until updateCamp puts it over its table)
      return { id, x, y: floor, price, model, tag, t: k };
    });
    this.stallTip = this.game.ui.label('pill cave-tip');
    this.stallTip.style.display = 'none';
    // Digby behind his things, a fire, a tent, lanterns on a string; the puppies you saved sleep by the fire
    this.digby = makeDigby();
    this.digby.position.set(19.6, floor, -0.3);
    this.digby.rotation.y = -0.5;
    g.add(this.digby);
    const tent = put(g, G.cone('tent', 1.5, 2.1, 4), toon(0x4f9fd8), 5.2, floor + 1.05, -0.75, true);
    tent.rotation.y = Math.PI / 4;
    tent.scale.z = 0.35;
    put(g, G.cone('tentDoor', 0.62, 1.25, 4), toon(0x2b3a66), 5.2, floor + 0.62, -0.3).scale.z = 0.3;
    const fire = new THREE.Group();
    fire.position.set(6.9, floor, 0.35);
    for (let k = 0; k < 3; k++) { const log = put(fire, G.cyl('log', 0.07, 0.07, 0.6, 7), toon(0x7d5640), 0, 0.09, 0, true); log.rotation.set(Math.PI / 2, 0, k * 1.05 + 0.3); }
    this.flames = [[0, 0.32, 0.17, 0xff7a3d], [0.08, 0.26, 0.12, 0xffc93c], [-0.07, 0.22, 0.1, 0xffe9a8]].map(([x, y, r, c]) => { const m = put(fire, G.cone(`fl${r}`, r, r * 3, 8), basic(c), x, y, 0.02 * r); return m; });
    g.add(fire);
    this.addGlow(6.9, floor + 0.4, 0xff9a4d, 4, 0.55, -0.2);
    for (let k = 0; k <= 12; k++) {
      const x = 3 + k * 1.65, y = floor + 4.6 - Math.sin((k % 4) / 4 * Math.PI) * 0.45;
      put(g, G.sph(0.13), basic([0xffe9a8, 0xff9fd0, 0x9fe8ff][k % 3]), x, y, -0.4);
      if (k % 2 === 0) this.addGlow(x, y, 0xffd9a0, 1.8, 0.35, -0.5);
    }
    this.campPups = [];
    for (let k = 0; k < this.puppiesSaved; k++) {
      const pup = this.makePuppy();
      pup.scale.setScalar(0.75);
      pup.position.set(6.1 + k * 1.5, floor, 0.55);
      pup.rotation.y = k ? Math.PI + 0.4 : -0.4;
      g.add(pup);
      this.campPups.push(pup);
    }
  },

  updateCamp(dt) {
    if (!this.stalls.length) return;
    let near = null;
    for (const s of this.stalls) {
      s.t += dt;
      s.model.position.y = s.y + 1.15 + Math.sin(s.t * 2.2) * 0.07;
      s.model.rotation.y = Math.sin(s.t * 0.9) * 0.6;
      this.game.ui.place(s.tag, new THREE.Vector3(s.x, s.y + 1.75, -0.5), this.camera);
    }
    for (const e of this.ents) {
      if (e.state !== 'play') continue;
      const s = this.stallAt(e);
      if (s && !near) near = { s, e };
      if (s && this.input(e.p)?.bPressed) this.buy(e, s);
    }
    const tip = this.stallTip;
    if (near) {
      const { s, e } = near, full = s.id === 'oil' && this.lights >= LIGHTS, own = full || e.gear.has(s.id), short = s.price - e.purse;
      const html = `${t(`cave.gear.${s.id}.d`)}<br><b>${full ? t('cave.lampFull') : own ? t('cave.owned') : short > 0 ? t('cave.tooDear', { n: short }) : t('cave.buy')}</b>`;
      if (tip.dataset.html !== html) { tip.dataset.html = html; tip.innerHTML = this.game.ui.keys ? this.game.ui.keys(html) : html; }
      this.game.ui.place(tip, new THREE.Vector3(s.x, s.y + 3, -0.5), this.camera);
    } else tip.style.display = 'none';
    const d = this.digby.userData.head;
    const who = this.leader();
    d.rotation.y = THREE.MathUtils.lerp(d.rotation.y, who ? THREE.MathUtils.clamp((who.body.x - this.digby.position.x) * 0.12, -0.9, 0.9) + 0.3 : 0, Math.min(1, dt * 4));
    d.rotation.z = Math.sin(this.time * 1.7) * 0.05;
    this.flames.forEach((f, k) => { f.scale.y = 1 + Math.sin(this.time * (9 + k * 2) + k) * 0.2; f.rotation.z = Math.sin(this.time * 6 + k * 2) * 0.12; });
    for (const p of this.campPups) p.userData.tail.rotation.z = 0.6 + Math.sin(this.time * 7) * 0.4;
  },

  stallAt(e) {
    if (this.kind !== 'camp' || !e.body.grounded) return null;
    return this.stalls.find((s) => Math.abs(s.x - e.body.x) < 1.1) || null;
  },

  buy(e, s) {
    if (s.id === 'oil') return this.buyLight(e);
    if (e.gear.has(s.id) || e.purse < s.price) { this.game.audio.play('bump'); e.ch.squash(0.8); return false; }
    e.purse -= s.price;
    this.giveGear(e, s.id);
    return true;
  },

  clearTags() {
    for (const s of this.stalls || []) s.tag.remove();
    this.stallTip?.remove();
    this.stalls = [];
    this.stallTip = null;
  },

  // ---------- a key and a locked chest ----------

  buildTreasure() {
    this.key3 = this.chest = null;
    const lv = this.lv, g = this.levelGroup;
    if (!lv.key) return;
    const key = makeKey();
    g.add(key);
    const kx = lv.key.c + 0.5, ky = this.bottomOf(lv.key.r);
    this.key3 = { x: kx, y: ky, mesh: key, carrier: null, used: false, glow: this.addGlow(kx, ky + 0.7, 0xffd23f, 1.8, 0.5, -0.4) };
    const chest = makeChest();
    chest.position.set(lv.chest.c + 0.5, this.bottomOf(lv.chest.r), -0.35);
    g.add(chest);
    this.chest = { x: lv.chest.c + 0.5, y: this.bottomOf(lv.chest.r), mesh: chest, open: false, t: 0, toldAt: -9 };
    this.addGlow(this.chest.x, this.chest.y + 0.5, 0xc9a8ff, 2.2, 0.4, -0.85);
  },

  dropKey(e) {
    const k = this.key3;
    if (!k || k.carrier !== e || k.used) return;
    k.carrier = null;
    k.x = e.lastSafe.x;
    k.y = e.lastSafe.y;
  },

  updateTreasure(dt) {
    const k = this.key3, ch = this.chest;
    if (!k) return;
    const near = (e, o, w = 0.75) => e.state === 'play' && Math.abs(e.body.x - o.x) < w && Math.abs(e.body.y - o.y) < 0.9;
    if (!k.used) {
      if (k.carrier) k.mesh.position.set(k.carrier.body.x - k.carrier.facing * 0.55, k.carrier.body.y + 0.95 + Math.sin(this.time * 4) * 0.08, 0.35);
      else {
        k.mesh.position.set(k.x, k.y + 0.7 + Math.sin(this.time * 3) * 0.1, 0);
        const e = this.ents.find((x) => near(x, k));
        if (e) { k.carrier = e; if (k.glow) k.glow.visible = false; this.game.audio.play('rescue'); this.game.ui.toast(t('cave.keyFound', { name: e.p.name }), 2200); }
      }
      k.mesh.rotation.y += dt * 2.4;
    }
    if (ch.open) { ch.t += dt; ch.mesh.userData.lid.rotation.x = -1.9 * Math.min(1, ch.t * 4); return; }
    for (const e of this.ents) {
      if (!near(e, ch, 0.85)) continue;
      if (k.carrier === e) this.openChest(e);
      else if (!k.carrier && this.time - ch.toldAt > 6) { ch.toldAt = this.time; this.game.audio.play('bump'); this.game.ui.toast(t('cave.locked'), 1800); }
      break;
    }
  },

  openChest(e) {
    this.chest.open = true;
    this.key3.used = true;
    this.key3.mesh.visible = false;
    this.puffs.burst(new THREE.Vector3(this.chest.x, this.chest.y + 0.6, 0.4), 0xffe9a8, { count: 14, size: 0.35 });
    const left = GEAR_IDS.filter((id) => !e.gear.has(id));
    if (left.length) this.giveGear(e, left[Math.floor(Math.random() * left.length)]);
    else {
      this.earn(e, CHEST_GEMS);
      this.game.audio.play('star');
      this.game.ui.toast(t('cave.chestGems', { name: e.p.name, n: CHEST_GEMS }), 2200);
    }
  },

  /** Gems for one player: counted for the team, and in their purse. */
  earn(e, n) {
    e.gems += n;
    e.purse += n;
    this.teamGems += n;
  },

  // ---------- the way up ----------

  buildEscape() {
    const g = this.levelGroup, lv = this.lv;
    const hx = lv.heart.c + 0.5, hy = this.bottomOf(lv.heart.r);
    put(g, G.cyl('altar', 0.75, 0.95, 0.4, 8), toon(0x6a4f8c), hx, hy + 0.2, -0.35, true);
    const heart = makeHeart(0xff4f9a, 0x7a1040);
    heart.scale.setScalar(3.2);
    heart.position.set(hx, hy + 1.25, -0.2);
    g.add(heart);
    this.heart3 = { x: hx, y: hy, mesh: heart, carrier: null, glow: this.addGlow(hx, hy + 1.25, 0xff6fae, 5, 0.7, -0.5) };
    const W = lv.W;
    const goo = new THREE.Group();
    const gc = 0xff5a2e;
    const body = put(goo, sharedGeo('cm-tide', () => new THREE.BoxGeometry(1, 1, 1)), toon(gc, { emissive: 0x7a1c00 }), W / 2, -20, 0.02);
    body.scale.set(W - 2 + 0.02, 40, 2.02);
    const waves = [];
    for (let k = 0; k < W - 2; k++) waves.push(put(goo, G.sph(0.62, 12, 8), toon(0xffa14a, { emissive: 0x8a3000 }), k + 1.5, 0, 0.35));
    goo.visible = false;
    g.add(goo);
    this.tide = { y: -2.5, on: false, t: 0, group: goo, waves };
    this.debris = [];
    this.debrisT = 5;
  },

  /** Someone took the Heart: a rumble, and the goo comes. */
  takeHeart(e) {
    this.heart3.carrier = e;
    this.tide.on = true;
    this.tide.group.visible = true;
    this.game.audio.play('rescue');
    this.shakeT = 1.2;
    this.game.ui.banner(t('cave.run'), t('cave.runSub'), 1300);
  },

  updateEscape(dt) {
    const h = this.heart3, td = this.tide;
    if (!h || !td) return;
    h.mesh.rotation.y += dt * 1.6;
    if (!h.carrier) {
      h.mesh.position.y = h.y + 1.25 + Math.sin(this.time * 2.4) * 0.12;
      h.mesh.scale.setScalar(3.2 + Math.sin(this.time * 5) * 0.12);
      const e = this.ents.find((x) => x.state === 'play' && Math.abs(x.body.x - h.x) < 0.95 && x.body.y < h.y + 1.6);
      if (e) this.takeHeart(e);
    } else {
      if (h.carrier.state === 'ghost') h.carrier = this.ents.find((e) => e.state === 'play') || h.carrier;
      const b = h.carrier.body;
      h.mesh.scale.setScalar(1.5);
      h.mesh.position.set(b.x, b.y + 1.55 + Math.sin(this.time * 5) * 0.06, 0.1);
      h.mesh.visible = h.carrier.state !== 'done';
      if (h.glow) { h.glow.position.set(b.x, b.y + 1.5, -0.3); h.glow.scale.setScalar(3.2); h.glow.visible = h.mesh.visible; }
    }
    if (!td.on) return;
    td.t += dt;
    this.shakeT = Math.max(0, (this.shakeT || 0) - dt);
    const lead = this.leader();
    if (lead) {
      // it keeps coming, faster as time goes; far behind it hurries, so there is always something at your heels
      const gap = lead.body.y - td.y;
      td.y += (td.t < 2 ? 0.5 : 0.95 + Math.min(0.75, td.t * 0.02)) * (gap > 9 ? 2.2 : 1) * dt;
    }
    td.group.position.y = td.y;
    td.waves.forEach((w, k) => { w.position.y = -0.38 + Math.sin(this.time * 3 + k * 0.9) * 0.16; });
    if (Math.random() < dt * 8) this.puffs.burst(new THREE.Vector3(1.5 + Math.random() * (this.lv.W - 3), td.y + 0.3, 0.9), 0xffc46b, { count: 2, size: 0.18, speed: 2 });
    for (const e of this.ents) {
      if (e.state !== 'play' || e.body.y > td.y - 0.05) continue;
      if (e.invuln > 0) { e.climbing = false; e.body.vy = Math.max(e.body.vy, 17); } else this.hurtBy(e, 'tide', 0, 18.5, 0, true);
      this.puffs.burst(new THREE.Vector3(e.body.x, td.y + 0.2, 0.6), 0xffa14a, { count: 8, size: 0.3 });
    }
    this.updateDebris(dt, lead);
  },

  /** Rocks shaken loose: dust shows the column first, then it falls until it hits a floor. */
  updateDebris(dt, lead) {
    this.debrisT -= dt;
    if (this.debrisT <= 0 && lead && this.state === 'play') {
      this.debrisT = 1.5 + Math.random() * 0.9;
      const c = THREE.MathUtils.clamp(Math.floor(lead.body.x + (Math.random() - 0.5) * 7), 1, this.lv.W - 2);
      const top = Math.min(this.lv.H - 2, lead.body.y + 7.5);
      const mesh = new THREE.Group();
      put(mesh, sharedGeo('cm-debris', () => faceted(new THREE.IcosahedronGeometry(0.42, 0))), toon(0x8d6bb8, { flat: true }), 0, 0, 0, true);
      mesh.position.set(c + 0.5, top, 0.1);
      mesh.visible = false;
      this.levelGroup.add(mesh);
      this.debris.push({ x: c + 0.5, y: top, t: 0, mesh, dead: false });
    }
    for (const d of this.debris) {
      d.t += dt;
      if (d.t < 0.8) {
        if (Math.random() < dt * 26) this.puffs.burst(new THREE.Vector3(d.x + (Math.random() - 0.5) * 0.5, Math.min(d.y, this.camY + 5.4), 0.9), 0xd8c8ef, { count: 1, size: 0.22, speed: 0.6 });
        continue;
      }
      d.mesh.visible = true;
      d.y -= DEBRIS_SPEED * dt;
      d.mesh.position.y = d.y;
      d.mesh.rotation.z += dt * 5;
      d.mesh.rotation.x += dt * 3;
      for (const e of this.ents) {
        if (e.state !== 'play' || e.invuln > 0) continue;
        if (Math.abs(e.body.x - d.x) < 0.62 && d.y > e.body.y - 0.2 && d.y < e.body.y + 1.15) { this.hurtBy(e, 'rock', e.body.x >= d.x ? 1 : -1, 6, 4); d.dead = true; }
      }
      if (!this.passable(Math.floor(d.x), this.rowAt(d.y - 0.35)) || d.y < this.tide.y) d.dead = true;
      if (d.dead) { this.levelGroup.remove(d.mesh); this.puffs.burst(new THREE.Vector3(d.x, d.y, 0.6), 0xb79ad8, { count: 8, size: 0.3 }); }
    }
    this.debris = this.debris.filter((d) => !d.dead);
  },
};
