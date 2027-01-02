import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { makeGrumble } from '../../core/critters.js';
import { makeStar, makeCloud, skyTexture, seeded } from '../../core/world.js';
import { markA11y } from '../../core/outline.js';
import { VotePicker } from '../../core/vote.js';
import { Build, toonMesh } from '../room/build.js';
import { timingScale, blinkOn, shakeScale, struggle, overcame } from '../../core/assist.js';
import { moveBody, approach } from '../../core/physics2d.js';

// The Bubble Tower (Bubble Buddies in free play; the story stage keeps its three waves). Eight floors in four rooms:
// the candy kitchen, the treehouse, the ice cellar (slippery) and the starry roof, where the Grumble King waits.
// New grumbles: hoppers, flyers, chargers (they lower their horns and rush) and pots (the first bubble only takes
// the pot). Magic bubbles drift in: bolts, floods and starbursts. Chains drop treats that make you better until you
// are hit. The team shares hearts; a friend who frees you before your bubble bursts saves the heart.

addStrings({
  en: {
    'bub.intro': 'Climb the Bubble Tower! Pop several grumbles at once for treats.',
    'bub.h.blow': '[B]: blow a bubble', 'bub.h.pop': 'Jump into the bubble!', 'bub.h.out': '[A]: wriggle out',
    'bub.start': 'Where do you start?', 'bub.bottom': 'From the bottom', 'bub.from': 'Floor {n}',
    'bub.floor': 'Floor {n}', 'bub.hud': 'Floor {n}/{m}',
    'bub.room.0': 'The Candy Kitchen', 'bub.room.1': 'The Treehouse', 'bub.room.2': 'The Ice Cellar', 'bub.room.3': 'The Starry Roof',
    'bub.new.h': 'Hoppers! They crouch before they leap.', 'bub.new.f': 'Flyers! They bounce off the walls.',
    'bub.new.c': 'Chargers! Get off their floor when they shake.', 'bub.new.p': 'Pot heads! The first bubble only takes the pot.',
    'bub.hurry': 'Hurry! The grumbles are getting angry!', 'bub.cloud': 'The storm cloud is after you!',
    'bub.magic.bolt': 'Zap!', 'bub.magic.flood': 'Splash!', 'bub.magic.burst': 'Starburst!',
    'bub.treat.far': '{name}: long bubbles!', 'bub.treat.quick': '{name}: quick bubbles!', 'bub.treat.shoes': '{name}: fast shoes!',
    'bub.chainN': '{n} in one pop!', 'bub.heart': 'An extra heart!', 'bub.last': 'The last heart!',
    'bub.king': 'The Grumble King', 'bub.kingHow': 'Fill him with bubbles, then pop him!', 'bub.kingPop': 'He is full of air! Jump into him!', 'bub.kingLeft': 'Pop him {n} more!',
    'bub.win': 'You popped the Grumble King!', 'bub.lose': 'You reached floor {n} of {m}', 'bub.again': 'Next time you can start from floor {n}',
  },
  no: {
    'bub.intro': 'Klatre opp Bobletårnet! Sprekk flere grumlinger på én gang for godbiter.',
    'bub.h.blow': '[B]: blås en boble', 'bub.h.pop': 'Hopp inn i boblen!', 'bub.h.out': '[A]: vri deg løs',
    'bub.start': 'Hvor begynner dere?', 'bub.bottom': 'Helt nederst', 'bub.from': 'Etasje {n}',
    'bub.floor': 'Etasje {n}', 'bub.hud': 'Etasje {n}/{m}',
    'bub.room.0': 'Godterikjøkkenet', 'bub.room.1': 'Trehytta', 'bub.room.2': 'Iskjelleren', 'bub.room.3': 'Stjernetaket',
    'bub.new.h': 'Hoppere! De bøyer seg før de spretter.', 'bub.new.f': 'Flygere! De spretter mellom veggene.',
    'bub.new.c': 'Stangere! Kom deg vekk fra etasjen når de rister.', 'bub.new.p': 'Grytehoder! Den første bobla tar bare gryta.',
    'bub.hurry': 'Fort! Grumlingene blir sinte!', 'bub.cloud': 'Tordenskyen er etter dere!',
    'bub.magic.bolt': 'Zapp!', 'bub.magic.flood': 'Plask!', 'bub.magic.burst': 'Stjernesprut!',
    'bub.treat.far': '{name}: lange bobler!', 'bub.treat.quick': '{name}: raske bobler!', 'bub.treat.shoes': '{name}: raske sko!',
    'bub.chainN': '{n} på én gang!', 'bub.heart': 'Et ekstra hjerte!', 'bub.last': 'Det siste hjertet!',
    'bub.king': 'Grumlekongen', 'bub.kingHow': 'Fyll ham med bobler, og sprekk ham!', 'bub.kingPop': 'Han er full av luft! Hopp inn i ham!', 'bub.kingLeft': 'Sprekk ham {n} til!',
    'bub.win': 'Dere sprakk Grumlekongen!', 'bub.lose': 'Dere kom til etasje {n} av {m}', 'bub.again': 'Neste gang kan dere begynne i etasje {n}',
  },
});

const LEFT = -13, RIGHT = 13, TOP = 15;

// w walker, h hopper, f flyer, c charger, p pot head
export const FLOORS = [
  { room: 0, foes: 'wwww' }, { room: 0, foes: 'wwhwhw' },
  { room: 1, foes: 'wwffw' }, { room: 1, foes: 'hffwhwf' },
  { room: 2, foes: 'wcwcw' }, { room: 2, foes: 'pwcpfwc' },
  { room: 3, foes: 'phcfwpch' }, { room: 3, king: true },
];
const KIND = { w: 'walk', h: 'hop', f: 'fly', c: 'charge', p: 'pot' };

export const ROOMS = [
  { // as the story stage
    sky: ['#ffc8ec', '#c9f3ff'], wall: 0xfff0fa, dots: [0xffd6ec, 0xd6f1ff, 0xfff1c2, 0xdcffe9, 0xeadcff], floor: COLORS.candyLilac, side: COLORS.candyPink, roof: COLORS.candyBlue, icing: COLORS.icing,
    gaps: [[-2, 2]], drift: 0,
    plats: [[-11, -5, 3.5, COLORS.candyMint], [5, 11, 3.5, COLORS.candyMint], [-13, -9.5, 6.5, COLORS.candyYellow], [-4, 4, 6.5, COLORS.candyYellow], [9.5, 13, 6.5, COLORS.candyYellow], [-10, -4, 9.5, COLORS.candyBlue], [4, 10, 9.5, COLORS.candyBlue], [-2.5, 2.5, 12.3, COLORS.candyPink]],
  },
  {
    sky: ['#8fe3c0', '#fff3c4'], wall: 0xd9f2c4, dots: [0xc3e8a6, 0xb4dd98, 0xe6f7cf], floor: 0xa9744f, side: 0x8a5a3c, roof: 0x5fae57, icing: 0x7ccf63,
    gaps: [[-9, -5], [5, 9]], drift: -6,
    plats: [[-4, 4, 3.3, 0xc98b5a], [-13, -8, 4.6, 0xc98b5a], [8, 13, 4.6, 0xc98b5a], [-7, -1.5, 7, 0xb87b4c], [1.5, 7, 7, 0xb87b4c], [-13, -9, 9.6, 0xc98b5a], [9, 13, 9.6, 0xc98b5a], [-4.5, 4.5, 10.4, 0xb87b4c]],
  },
  {
    sky: ['#9fd8ff', '#eefaff'], wall: 0xdff1ff, dots: [0xcfe8fb, 0xf4fbff, 0xc2defa], floor: 0x7fb6e8, side: 0x5b93d6, roof: 0x9fcff5, icing: 0xffffff, ice: true,
    gaps: [[-13, -10], [10, 13]], drift: 6,
    plats: [[-8, 8, 3.4, 0x9fcff5], [-13, -7, 6.5, 0x8fc1ee], [7, 13, 6.5, 0x8fc1ee], [-4.5, 4.5, 7.4, 0x9fcff5], [-10, -3, 10.4, 0x8fc1ee], [3, 10, 10.4, 0x8fc1ee]],
  },
  {
    sky: ['#1f2560', '#8a5cc4'], wall: 0x3a3a7e, dots: [0x484a96, 0x55509f, 0x43438c], floor: 0x7f6bd1, side: 0x5a4bb0, roof: 0x5a4bb0, icing: 0xf4ecff, night: true,
    gaps: [[-2, 2]], drift: 0,
    plats: [[-12, -6, 3.4, 0x9a86e6], [6, 12, 3.4, 0x9a86e6], [-3.5, 3.5, 5.6, 0xffc93c], [-13, -8, 7.8, 0x9a86e6], [8, 13, 7.8, 0x9a86e6], [-6.5, -2, 10.2, 0xb79cf2], [2, 6.5, 10.2, 0xb79cf2]],
  },
];

const mesh = (geo, color, x, y, z, o) => { const m = new THREE.Mesh(geo, toon(color, o)); m.position.set(x, y, z); return m; };
const TREATS = { far: 0x4cc9f0, quick: 0xff5d73, shoes: 0x3ddc97 };
const MAGIC = { bolt: 0xffe14d, flood: 0x4cc9f0, burst: 0xff8ae2 };

/** The Candy Kitchen's back wall, in pale colours so that everybody in front of it stands out: tiles, a big oven, a window, jars in cupboards, and things on hooks. */
function kitchen() {
  const b = new Build(), W = 0xffe9f2, D = 0xf6cfe0, rim = 0xf2b8cf, z = -1.36;
  const disc = (r, color, x, y, dz = 0.02) => b.add(new THREE.CircleGeometry(r, 32), color, x, y, z + dz);
  for (let x = -12.5; x < 13; x += 1) for (let y = 0.5; y < 3; y += 1) if ((Math.round(x - 0.5) + Math.round(y - 0.5)) % 2 === 0) b.box(0.94, 0.94, 0.03, 0xffdfeb, x, y - 0.47, z, { round: 0 });
  b.box(26, 0.22, 0.1, rim, 0, 3.02, z, { round: 0.03 });
  // the oven, with a cake rising in it
  b.box(6.4, 5.6, 0.16, 0xd9e6f7, -8.2, 0, z, { round: 0.08 }); b.box(6.4, 0.9, 0.2, 0xc3d6ee, -8.2, 4.7, z, { round: 0.08 });
  b.box(4.9, 2.9, 0.2, 0xb9cbe6, -8.2, 0.9, z, { round: 0.08 }); b.box(4.3, 2.3, 0.22, 0xffdf9e, -8.2, 1.2, z, { round: 0.06 });
  b.box(2.6, 0.9, 0.24, 0xe9a86d, -8.2, 1.35, z, { round: 0.1 }); b.add(new THREE.CircleGeometry(1.35, 32, 0, Math.PI), 0xf6c08a, -8.2, 2.2, z + 0.13, { s: [1, 0.62, 1] });
  b.box(4.4, 0.2, 0.34, 0x93a9cc, -8.2, 4.05, z, { round: 0.06 });
  for (let k = 0; k < 4; k++) disc(0.27, [0xff9fb8, 0xffd98a, 0xa9e3c4, 0xb9cff6][k], -10.2 + k * 1.33, 5.15, 0.24);
  // the window: hills of ice cream and a round sun, with curtains
  b.box(6.6, 5.2, 0.1, 0xffffff, 0, 8.1, z, { round: 0.05 }); b.box(6, 4.6, 0.12, 0xc9ecff, 0, 8.4, z, { round: 0.02 });
  disc(0.75, 0xffe7a0, 1.7, 11.8, 0.13);
  for (const [x, r, c] of [[-1.7, 1.5, 0xffd1e2], [0.9, 1.9, 0xfff4cf], [2.3, 0.7, 0xd4f5df]]) b.add(new THREE.CircleGeometry(r, 32, 0, Math.PI), c, x, 8.42, z + 0.14);
  b.box(0.18, 4.6, 0.2, 0xffffff, 0, 8.4, z, { round: 0.02 }); b.box(6, 0.18, 0.2, 0xffffff, 0, 10.6, z, { round: 0.02 });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.add(new THREE.CapsuleGeometry(0.34, 4.1, 4, 10), k % 2 ? 0xffb9cf : 0xffcbdc, s * (3.35 - k * 0.42), 10.7, z + 0.12, { s: [1, 1, 0.4], r: [0, 0, s * k * 0.05] });
  // cupboards with jars of sweets
  for (const [x, y, n] of [[8.6, 6.3, 4], [8.6, 3.7, 4], [-8.6, 8.6, 4], [8.6, 10.9, 4]]) {
    b.box(6.5, 2.15, 0.05, rim, x, y - 0.1, z, { round: 0.02 }); b.box(6.1, 1.8, 0.07, 0xffdfeb, x, y + 0.08, z, { round: 0.02 }); b.box(0.16, 1.8, 0.2, rim, x, y + 0.08, z, { round: 0.02 }); // (a hung cupboard: an open shelf looked like something to stand on)
    for (let k = 0; k < n; k++) {
      const jx = x - 2.2 + k * (4.4 / (n - 1)), h = 1 + ((k * 7 + y * 3) % 3) * 0.22, c = [0xff9fb8, 0xffe08a, 0xa9e3c4, 0xb9cff6, 0xd9bdf5][(k + Math.round(y)) % 5];
      b.box(0.94, h, 0.14, 0xf3fbff, jx, y + 0.2, z, { round: 0.06 }); b.box(0.74, h * 0.62, 0.17, c, jx, y + 0.26, z, { round: 0.06 }); b.box(0.72, 0.2, 0.18, 0xe3a07c, jx, y + 0.2 + h, z, { round: 0.05 });
    }
  }
  // a rail with a whisk, a ladle, and a rolling pin
  b.box(5, 0.12, 0.2, 0xd8a47c, -8.4, 13.4, z, { round: 0.03 });
  b.box(0.16, 1.3, 0.14, 0xe7bd94, -10.2, 12, z); b.add(new THREE.TorusGeometry(0.34, 0.05, 6, 20), 0xc3d6ee, -10.2, 11.6, z + 0.06, { s: [1, 1.5, 1] }); b.add(new THREE.TorusGeometry(0.16, 0.05, 6, 20), 0xc3d6ee, -10.2, 11.6, z + 0.06, { s: [1, 3, 1] });
  b.box(0.14, 1.6, 0.14, 0xc3d6ee, -8.5, 11.7, z); disc(0.42, 0xb0c6e4, -8.5, 11.5, 0.1);
  b.box(0.62, 1.7, 0.2, 0xeec49b, -6.7, 11.2, z, { round: 0.1 }); b.box(0.2, 0.5, 0.16, 0xd8a47c, -6.7, 12.85, z); b.box(0.2, 0.4, 0.16, 0xd8a47c, -6.7, 10.85, z);
  // a tall cake on its stand, under the window
  b.box(0.5, 1.1, 0.1, W, 0, 0, z); b.box(4.2, 0.24, 0.16, rim, 0, 1.05, z, { round: 0.05 });
  for (const [w, y, c] of [[3.4, 1.3, 0xffe9bd], [2.6, 2.5, 0xffc9da], [1.7, 3.7, 0xd5f2e1]]) { b.box(w, 1.2, 0.16, c, 0, y, z, { round: 0.06 }); for (let k = 0; k < w * 2; k++) disc(0.2, 0xffffff, -w / 2 + 0.25 + k * 0.5, y + 1.12, 0.17); }
  disc(0.32, 0xff8fa8, 0, 5.25, 0.17); b.box(0.06, 0.5, 0.1, D, 0.1, 5.45, z);
  const m = toonMesh(b);
  m.castShadow = m.receiveShadow = false;
  return m;
}

export const Tower = {
  // ---------- rooms ----------

  buildRoom(i) {
    const R = ROOMS[i], g = new THREE.Group(), solids = [];
    const add = (x, y, w, h, color, oneWay = false, icing = true) => {
      solids.push({ x, y, w, h, oneWay });
      const depth = 2.6;
      const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, depth, 3, Math.min(0.22, h / 2.2)), toon(color));
      m.position.set(x + w / 2, y + h / 2, 0);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
      if (!icing) return;
      const ic = new THREE.Mesh(new RoundedBoxGeometry(w + 0.12, 0.2, depth + 0.12, 2, 0.08), toon(R.icing));
      ic.position.set(x + w / 2, y + h - 0.05, 0);
      ic.receiveShadow = true;
      g.add(ic);
      const n = Math.floor(w / 1.2);
      for (let k = 0; k < n; k++) { // icing drips, moss, or icicles
        const dr = R.ice ? new THREE.Mesh(sharedGeo('icicle', () => new THREE.ConeGeometry(0.1, 0.5, 7)), toon(0xeaf7ff)) : new THREE.Mesh(sharedGeo('drip2', () => new THREE.SphereGeometry(0.14, 10, 8)), toon(R.icing));
        dr.position.set(x + 0.6 + k * 1.2 + Math.sin(k * 3.1) * 0.2, y + h - (R.ice ? 0.36 : 0.2), depth / 2 + 0.02);
        if (R.ice) dr.rotation.z = Math.PI;
        else dr.scale.set(1, 1.5 + Math.sin(k * 7.3) * 0.5, 0.6);
        g.add(dr);
      }
    };
    let x = -14;
    for (const [a, b] of [...R.gaps, [14, 14]]) { if (a > x) add(x, -1.2, a - x, 1.2, R.floor); x = b; }
    add(-14.6, -1.2, 1.6, 17.4, R.side, false, false);
    add(13, -1.2, 1.6, 17.4, R.side, false, false);
    add(-14.6, 15, 29.2, 1, R.roof, false, false);
    for (const [x0, x1, top, c] of R.plats) add(x0, top - 0.5, x1 - x0, 0.5, c, true);
    g.add(mesh(new THREE.PlaneGeometry(31, 18), R.wall, 0, 7, -1.4));
    const rand = seeded(17 + i);
    for (let k = 0; k < (i ? 26 : 0); k++) {
      const d = mesh(sharedGeo('dot', () => new THREE.CircleGeometry(1, 24)), R.dots[k % R.dots.length], -14 + rand() * 28, rand() * 15, -1.38 + k * 0.001);
      d.scale.setScalar(0.4 + rand() * 1.2);
      g.add(d);
    }
    for (const [a, b] of R.gaps) for (const y of [-0.6, 14.6]) { // arrows hint at the way round
      const arrow = mesh(sharedGeo('arrow', () => new THREE.ConeGeometry(0.35, 0.6, 3)), COLORS.white, (a + b) / 2, y, 0.8);
      arrow.rotation.z = Math.PI;
      g.add(arrow);
    }
    this.decorate(g, i, rand);
    this.scene.add(g);
    return { g, solids, sky: skyTexture(...R.sky) };
  },

  /** What hangs on the back wall: a kitchen, trunks and leaves, crystals, or the moon and the stars. */
  decorate(g, i, rand) {
    const Z = -1.32, flat = (w, h) => new THREE.PlaneGeometry(w, h), disc = sharedGeo('dot', () => new THREE.CircleGeometry(1, 24));
    if (i === 0) g.add(kitchen());
    else if (i === 1) {
      for (const [x, w] of [[-10.5, 1.5], [0, 2.4], [10.5, 1.5]]) {
        g.add(mesh(flat(w, 16), 0xb58a63, x, 7, Z), mesh(flat(w * 0.25, 16), 0xa57a55, x - w * 0.2, 7, Z + 0.005));
        for (let k = 0; k < 9; k++) {
          const l = mesh(disc, [0x7ccf63, 0x63b956, 0x97dd78][k % 3], x + (rand() - 0.5) * 6, 12.4 + rand() * 2.4, Z + 0.01 + k * 0.002);
          l.scale.setScalar(0.9 + rand() * 0.9);
          g.add(l);
        }
      }
      for (const [x, y] of [[-6, 1.6], [6.2, 5.4], [-2.5, 8.6]]) { // round windows with the evening sun in them
        const f = mesh(disc, 0x8a5a3c, x, y, Z + 0.03), w = mesh(disc, 0xffe9a8, x, y, Z + 0.035);
        f.scale.setScalar(0.95); w.scale.setScalar(0.75);
        g.add(f, w, mesh(flat(1.5, 0.12), 0x8a5a3c, x, y, Z + 0.04), mesh(flat(0.12, 1.5), 0x8a5a3c, x, y, Z + 0.04));
      }
    } else if (i === 2) {
      const cry = sharedGeo('bubCrystal', () => new THREE.CircleGeometry(1, 6));
      for (let k = 0; k < 22; k++) {
        const c = mesh(cry, [0xb5dcfa, 0xa4cdf5, 0xffffff, 0xc9b8f7][k % 4], -13 + rand() * 26, k < 14 ? rand() * 2 : 12 + rand() * 3, Z + k * 0.003);
        c.scale.set(0.3 + rand() * 0.35, 1.2 + rand() * 1.8, 1);
        c.rotation.z = (rand() - 0.5) * 0.7;
        g.add(c);
      }
      for (const [x, y, s] of [[-7, 9, 1.1], [6, 5, 0.8], [1, 12.6, 0.7], [10, 10.6, 0.9], [-11, 4, 0.7]]) for (let k = 0; k < 3; k++) { // snowflakes
        const f = mesh(flat(s * 2, 0.13), 0xffffff, x, y, Z + 0.08);
        f.rotation.z = (k * Math.PI) / 3;
        g.add(f);
      }
    } else if (i === 3) {
      const moon = mesh(disc, 0xfff1c2, -7.5, 11, Z), bite = mesh(disc, 0x3a3a7e, -6.5, 11.5, Z + 0.01);
      moon.scale.setScalar(2.1); bite.scale.setScalar(1.8);
      g.add(moon, bite);
      this.twinkles = [];
      for (let k = 0; k < 26; k++) {
        const s = makeStar(k % 4 ? 0xfff6d8 : COLORS.gold);
        s.position.set(-12.5 + rand() * 25, 1 + rand() * 13.4, Z + 0.1);
        s.scale.setScalar(0.18 + rand() * 0.3);
        s.userData.s = s.scale.x;
        g.add(s);
        this.twinkles.push(s);
      }
      for (const [x, y] of [[7, 1.5], [-3.5, 2.2], [9.5, 12]]) { const c = makeCloud(rand, 0.8); c.position.set(x, y, Z - 0.1); c.scale.z = 0.12; g.add(c); }
    }
  },

  showRoom(i) {
    this.rooms ??= [];
    this.rooms[i] ??= this.buildRoom(i);
    this.rooms.forEach((r, k) => { if (r) r.g.visible = k === i; });
    this.room = i;
    this.solids = this.rooms[i].solids;
    this.scene.background = this.rooms[i].sky;
    this.phys = ROOMS[i].ice ? { ...this.basePhys, accel: 20, airAccel: 34 } : this.basePhys;
  },

  // ---------- the climb ----------

  setupTower(phys) {
    this.tower = true;
    this.basePhys = phys;
    this.maxHearts = 5 + this.players.length;
    this.hearts = this.maxHearts;
    this.nextHeart = 4000;
    this.floor = 0;
    this.treats = [];
    this.floods = [];
    this.bolts = [];
    this.met = new Set();
    this.showRoom(0);
  },

  /** Been higher up before in this visit? Then the players vote on where to start. */
  towerStart(go) {
    const best = this.game.bubbleFloor || 0;
    if (!best) { go(); return; }
    this.state = 'vote';
    this.picker = new VotePicker(this, {
      title: () => t('game.bubble'),
      vote: { question: () => t('bub.start'), def: best, options: [{ value: 0, label: () => t('bub.bottom') }, ...FLOORS.map((_, i) => i).filter((i) => i && i <= best && i % 2 === 0).map((i) => ({ value: i, label: () => t('bub.from', { n: i + 1 }) }))] },
      onDone: (v) => { this.picker = null; this.floor = this.startFloor = v; this.showRoom(FLOORS[v].room); this.state = 'intro'; go(); },
    });
    this.picker.render();
  },

  startFloorWave() {
    const F = FLOORS[this.floor];
    this.waveDone = false;
    this.waveTime = 0;
    this.angry = false;
    this.wave = this.floor + 1;
    this.magicT = 5;
    this.game.ui.banner(t('bub.floor', { n: this.floor + 1 }), F.king ? t('bub.king') : this.floor % 2 === 0 ? t(`bub.room.${F.room}`) : '', 1500);
    if (F.king) { this.spawnQueue = 0; this.makeKing(); this.later(1.8, () => this.game.ui.toast(t('bub.kingHow'), 3000)); return; }
    this.spawnList = [...F.foes, ...'wwwww'.slice(0, this.players.length - 1)];
    this.spawnQueue = this.spawnList.length;
    this.spawnTimer = 0.7;
    const fresh = [...new Set(F.foes)].filter((k) => k !== 'w' && !this.met.has(k));
    fresh.forEach((k, i) => { this.met.add(k); this.later(1.9 + i * 2.8, () => this.state === 'play' && this.game.ui.toast(t(`bub.new.${k}`), 2600)); });
  },

  floorDone() {
    overcame(this, `floor.${this.floor}`);
    this.dropCloud();
    if (this.floor === FLOORS.length - 1) { this.won = true; this.game.bubbleFloor = 0; this.later(3.4, () => this.end()); return; }
    this.game.ui.banner(t('bubble.cleared'), '', 1300);
    this.later(2.6, () => {
      if (this.state !== 'play') return;
      this.floor++;
      if (this.floor % 2 === 0) this.game.bubbleFloor = Math.max(this.game.bubbleFloor || 0, this.floor);
      if (FLOORS[this.floor].room === this.room) { this.startFloorWave(); return; }
      this.rideUp();
    });
  },

  /** Into bubbles and up through the roof to the next room. */
  rideUp() {
    this.game.audio.play('whoosh');
    this.ride = { t: 0, from: this.rooms[this.room], swapped: false };
    for (const b of this.bubbles) { b.dead = true; b.mesh.removeFromParent(); }
    this.bubbles = [];
    for (const f of this.fruits) { f.life = 0; f.mesh.removeFromParent(); }
    this.fruits = [];
    for (const list of [this.treats, this.floods, this.bolts]) { for (const o of list) o.mesh.removeFromParent(); list.length = 0; }
    const next = FLOORS[this.floor].room;
    this.rooms[next] ??= this.buildRoom(next);
    this.rooms[next].g.visible = true;
    this.rooms[next].g.position.y = 20;
    const spots = [-10, 10, -6.5, 6.5, -4, 4];
    this.ents.forEach((e, i) => {
      e.state = 'ride';
      e.rideFrom = { x: e.body.x, y: e.body.y };
      const x = spots[i % spots.length] * 0.9, floor = ROOMS[next].plats.filter(([a, b]) => x > a + 0.5 && x < b - 0.5).sort((p, q) => p[2] - q[2])[0];
      e.rideTo = { x, y: ROOMS[next].gaps.some(([a, b]) => x > a - 0.6 && x < b + 0.6) && floor ? floor[2] + 0.4 : 0.4 };
      e.bubble.visible = true;
    });
  },

  updateRide(dt) {
    const r = this.ride;
    r.t = Math.min(1, r.t + dt / 2.1);
    const k = r.t * r.t * (3 - 2 * r.t), next = FLOORS[this.floor].room;
    r.from.g.position.y = -20 * k;
    this.rooms[next].g.position.y = 20 * (1 - k);
    if (!r.swapped && r.t > 0.5) { r.swapped = true; this.scene.background = this.rooms[next].sky; }
    for (const e of this.ents) {
      const b = e.body;
      b.x = THREE.MathUtils.lerp(e.rideFrom.x, e.rideTo.x, k);
      b.y = THREE.MathUtils.lerp(e.rideFrom.y, e.rideTo.y, k) + Math.sin(k * Math.PI) * 3;
    }
    if (r.t < 1) return;
    r.from.g.position.y = 0;
    this.ride = null;
    this.showRoom(next);
    this.hearts = Math.max(this.hearts, Math.min(this.maxHearts, this.hearts + 3)); // a rest between the rooms
    for (const e of this.ents) { this.freePlayer(e); e.body.vx = 0; e.body.vy = 0; e.invuln = 2.5; }
    this.startFloorWave();
  },

  // ---------- grumbles ----------

  dressFoe(e, k) {
    e.kind = KIND[k];
    const m = e.mesh;
    const parts = new THREE.Group();
    if (k === 'h') {
      m.userData.body.material = toon(0x5fbf5a, { flat: true });
      for (const s of [-1, 1]) parts.add(mesh(sharedGeo('bubLeg', () => new THREE.SphereGeometry(0.17, 10, 8)), 0x3f9a4a, s * 0.4, 0.2, 0.05));
      e.jumpT = 1 + Math.random();
    } else if (k === 'f') {
      m.userData.body.material = toon(0xff9f43, { flat: true });
      e.wings = [-1, 1].map((s) => {
        const w = mesh(sharedGeo('bubWing', () => new THREE.SphereGeometry(0.34, 12, 8).scale(1, 0.25, 0.7)), 0xfff6e0, s * 0.55, 0.7, -0.05);
        parts.add(w);
        return w;
      });
      e.fx = (Math.random() < 0.5 ? -1 : 1) * 2.8;
      e.fy = -2.2;
      e.body.y = 11;
    } else if (k === 'c') {
      m.userData.body.material = toon(0xc0392b, { flat: true });
      for (const s of [-1, 1]) {
        const h = mesh(sharedGeo('bubHorn', () => new THREE.ConeGeometry(0.1, 0.38, 10)), 0xfff3dc, s * 0.27, 0.9, 0.12);
        h.rotation.set(0.5, 0, -s * 0.45);
        parts.add(h);
      }
      e.jumpT = 4 + Math.random() * 3;
    } else if (k === 'p') {
      e.pot = new THREE.Group();
      e.pot.add(mesh(sharedGeo('bubPot', () => new THREE.CylinderGeometry(0.46, 0.4, 0.42, 18)), 0x8b95a8, 0, 0.92, 0), mesh(sharedGeo('bubPotRim', () => new THREE.TorusGeometry(0.46, 0.05, 8, 22).rotateX(Math.PI / 2)), 0x6b7486, 0, 0.74, 0));
      for (const s of [-1, 1]) e.pot.add(mesh(sharedGeo('bubPotEar', () => new THREE.TorusGeometry(0.12, 0.04, 6, 12)), 0x6b7486, s * 0.55, 0.92, 0));
      parts.add(e.pot);
    }
    m.add(parts);
    markA11y(m, 'enemy');
  },

  /** True if the foe moved itself (flyers, and hoppers and chargers in the middle of their trick). */
  moveFoe(e, dt) {
    const b = e.body, late = this.angry ? 1.3 : 1;
    if (e.kind === 'fly') {
      b.x += e.fx * late * dt;
      b.y += e.fy * late * dt;
      if (b.x < LEFT + 0.6 || b.x > RIGHT - 0.6) { e.fx = -Math.sign(b.x) * Math.abs(e.fx); b.x = THREE.MathUtils.clamp(b.x, LEFT + 0.6, RIGHT - 0.6); }
      if (b.y < 0.5) { b.y = 0.5; e.fy = Math.abs(e.fy); }
      if (b.y > TOP - 1.4) { b.y = TOP - 1.4; e.fy = -Math.abs(e.fy); }
      e.dir = Math.sign(e.fx);
      e.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(this.time * 22) * 0.6; });
      return true;
    }
    b.vy = Math.max(-16, b.vy - 34 * dt);
    if (e.kind === 'hop') {
      e.jumpT -= dt * late;
      if (b.grounded) {
        b.vx = 0;
        if (e.jumpT <= 0) {
          const near = this.nearestPlayer(b);
          e.dir = near ? Math.sign(near.body.x - b.x) || 1 : e.dir;
          b.vy = near && near.body.y > b.y + 1.5 ? 17 : 12;
          b.vx = e.dir * 4.4;
          e.jumpT = 1.5 + Math.random() * 0.8;
          this.game.audio.play('boing');
        }
      }
      const crouch = b.grounded && e.jumpT < 0.45 * timingScale();
      e.mesh.scale.y = approach(e.mesh.scale.y, crouch ? 0.55 : b.grounded ? 1 : 1.2, dt * 5);
    } else if (e.kind === 'charge') {
      e.chargeT = (e.chargeT ?? 0) - dt;
      if (e.charge === 'wind') {
        b.vx = 0;
        e.mesh.position.x += (Math.random() - 0.5) * 0.08;
        if (e.chargeT <= 0) { e.charge = 'run'; e.chargeT = 1.6; this.game.audio.play('dash'); }
      } else if (e.charge === 'run') {
        b.vx = e.dir * 10;
        if (Math.random() < 0.5) this.puffs.burst(new THREE.Vector3(b.x - e.dir * 0.4, b.y + 0.15, 0.3), 0xffffff, { count: 1, size: 0.25, life: 0.35, gravity: 0 });
        if (e.chargeT <= 0 || b.wallHit) { e.charge = 'dizzy'; e.chargeT = 1.3; if (b.wallHit) { this.game.audio.play('bump'); e.dir = -b.wallHit; } }
      } else if (e.charge === 'dizzy') {
        b.vx = 0;
        if (e.chargeT <= 0) { e.charge = null; e.chargeT = 2; }
      } else {
        const p = b.grounded && e.chargeT <= 0 && this.ents.find((q) => q.state === 'play' && Math.abs(q.body.y - b.y) < 1 && Math.abs(q.body.x - b.x) < 9 && Math.sign(q.body.x - b.x) === e.dir);
        if (!p) { b.vy += 34 * dt; return false; } // walks on like the others (the usual walk adds the gravity)
        e.charge = 'wind';
        e.chargeT = 0.6 * timingScale();
        this.game.audio.play('beep');
      }
    } else { b.vy += 34 * dt; return false; }
    moveBody(b, dt, this.solids);
    if (b.wallHit && e.kind === 'hop') e.dir = -b.wallHit;
    this.wrap(b);
    return true;
  },

  nearestPlayer(o) {
    let best = null, bd = Infinity;
    for (const q of this.ents) if (q.state === 'play') { const d = Math.hypot(q.body.x - o.x, q.body.y - o.y); if (d < bd) { bd = d; best = q; } }
    return best;
  },

  /** A bubble met a pot: the pot flies off and the bubble is spent. True if that happened. */
  knockPot(e, bub) {
    if (!e.pot) return false;
    const p = e.pot;
    e.pot = null;
    p.removeFromParent();
    this.scene.add(p);
    p.position.set(e.body.x, e.body.y, 0.4);
    this.treats.push({ junk: true, mesh: p, t: 1.2, body: { x: e.body.x, y: e.body.y, w: 0.1, h: 0.1, vx: Math.sign(bub.vx) * 5, vy: 9 } });
    e.grace = 0.35;
    this.game.audio.play('thud');
    this.popBubble(bub, null);
    return true;
  },

  // ---------- hearts ----------

  loseHeart() {
    if (!this.tower || this.state !== 'play' || this.waveDone) return;
    this.hearts--;
    this.shake = 0.25;
    if (this.hearts === 1) this.game.ui.toast(t('bub.last'), 1600);
    if (this.hearts > 0) return;
    struggle(this, this.players[0], 'timing', `floor.${this.floor}`);
    this.dropCloud();
    this.end();
  },

  // ---------- treats and magic bubbles ----------

  chainDone(n, x, y, popper) {
    if (!this.tower || n < 2) return;
    this.game.ui.toast(t('bub.chainN', { n }), 1300);
    if (popper) this.addScore(popper, n * n * 50);
    const kinds = Object.keys(TREATS).filter((k) => !popper || !popper[k]);
    if (kinds.length && !this.treats.some((q) => !q.junk)) this.dropTreat(kinds[Math.floor(Math.random() * kinds.length)], x, y);
  },

  dropTreat(kind, x, y) {
    const g = new THREE.Group();
    const c = mesh(sharedGeo('bubTreat', () => new THREE.SphereGeometry(0.36, 18, 14)), TREATS[kind], 0, 0.4, 0);
    g.add(c);
    for (const s of [-1, 1]) { const w = mesh(sharedGeo('bubWrap', () => new THREE.ConeGeometry(0.24, 0.32, 10)), COLORS.white, s * 0.46, 0.4, 0); w.rotation.z = s * Math.PI / 2; g.add(w); }
    markA11y(g, 'item');
    this.scene.add(g);
    this.treats.push({ kind, mesh: g, t: 12, body: { x, y, w: 0.8, h: 0.8, vx: 0, vy: 8 } });
  },

  updateTreats(dt) {
    this.treats = this.treats.filter((q) => {
      const b = q.body;
      q.t -= dt;
      b.vy = Math.max(-14, b.vy - 30 * dt);
      if (q.junk) { b.x += b.vx * dt; b.y += b.vy * dt; q.mesh.rotation.z -= dt * 9; } else { moveBody(b, dt, this.solids); this.wrap(b); q.mesh.rotation.y += dt * 2; q.mesh.visible = q.t > 3 || blinkOn(q.t, 5); }
      q.mesh.position.set(b.x, b.y, q.junk ? 0.6 : 0);
      const e = !q.junk && this.ents.find((o) => o.state === 'play' && Math.hypot(o.body.x - b.x, o.body.y - b.y) < 1.1);
      if (e) {
        e[q.kind] = true;
        this.game.audio.play('star');
        this.game.ui.toast(t(`bub.treat.${q.kind}`, { name: e.p.name }), 1800);
        this.confetti.burst(new THREE.Vector3(b.x, b.y + 0.5, 0.4), TREATS[q.kind], { count: 18, speed: 5 });
      }
      if (e || q.t <= 0) { q.mesh.removeFromParent(); return false; }
      return true;
    });
  },

  dropPowers(ent) { ent.far = ent.quick = ent.shoes = false; },

  addMagic(kind = Object.keys(MAGIC)[Math.floor(Math.random() * 3)]) {
    const [a, b] = ROOMS[this.room].gaps[Math.floor(Math.random() * ROOMS[this.room].gaps.length)];
    const g = new THREE.Group(), color = MAGIC[kind];
    g.add(mesh(sharedGeo('bubble', () => new THREE.SphereGeometry(0.6, 22, 16)), color, 0, 0, 0, { transparent: true, opacity: 0.45 }));
    if (kind === 'bolt') { const z = mesh(sharedGeo('bubBolt', () => { const s = new THREE.Shape([[0.1, 0.4], [-0.22, -0.05], [-0.02, -0.05], [-0.1, -0.4], [0.22, 0.06], [0.02, 0.06]].map(([x, y]) => new THREE.Vector2(x, y))); return new THREE.ExtrudeGeometry(s, { depth: 0.1, bevelEnabled: false }); }), 0xffa600, 0, 0, 0.1); g.add(z); }
    if (kind === 'flood') { const d = mesh(sharedGeo('bubDrop', () => new THREE.SphereGeometry(0.24, 14, 12)), 0x1f8fe0, 0, 0, 0.1); d.scale.y = 1.35; g.add(d); }
    if (kind === 'burst') { const s = makeStar(0xffffff); s.scale.setScalar(0.55); s.position.z = 0.1; g.add(s); }
    markA11y(g, 'item');
    this.scene.add(g);
    this.bubbles.push({ mesh: g, owner: null, x: (a + b) / 2, y: 0.4, vx: 0, vy: 2, t: 0, state: 'float', trapped: null, seed: Math.random() * 6, squish: 0, magic: kind, life: 14 });
  },

  releaseMagic(bub, popper) {
    const kind = bub.magic;
    this.game.ui.toast(t(`bub.magic.${kind}`), 900);
    if (kind === 'bolt') {
      this.game.audio.play('zap');
      for (const d of [-1, 1]) {
        const m = new THREE.Group();
        for (let k = 0; k < 4; k++) { const s = mesh(sharedGeo('bubSpark', () => new THREE.BoxGeometry(0.62, 0.16, 0.16)), k % 2 ? 0xffffff : 0xffe14d, -d * k * 0.45, 0, 0.2); s.rotation.z = k % 2 ? 0.6 : -0.6; m.add(s); }
        this.scene.add(m);
        this.bolts.push({ mesh: m, x: bub.x, y: bub.y, vx: d * 20, vy: 0, r: 0.85, t: 1.5, owner: popper });
      }
    } else if (kind === 'burst') {
      this.game.audio.play('fanfare');
      for (let k = 0; k < 8; k++) {
        const m = makeStar(COLORS.gold), a = (k / 8) * Math.PI * 2;
        m.scale.setScalar(0.6);
        this.scene.add(m);
        this.bolts.push({ mesh: m, x: bub.x, y: bub.y, vx: Math.cos(a) * 11, vy: Math.sin(a) * 11, r: 0.7, t: 0.75, owner: popper, spin: true });
      }
    } else {
      this.game.audio.play('splat');
      for (let k = 0; k < 7; k++) {
        const m = mesh(sharedGeo('bubDrop', () => new THREE.SphereGeometry(0.24, 14, 12)), k % 3 ? 0x4cc9f0 : 0xbdeaff, bub.x, bub.y, 0.1);
        m.scale.setScalar(1.7 - k * 0.1);
        this.scene.add(m);
        this.floods.push({ mesh: m, wait: k * 0.07, t: 4.5, owner: popper, dir: popper ? popper.facing : 1, body: { x: bub.x, y: bub.y, w: 0.6, h: 0.6, vx: 0, vy: 0 } });
      }
    }
  },

  /** A grumble swept away by magic: straight to fruit. */
  sweep(e, owner) {
    if (e.state === 'gone') return;
    const bub = this.bubbles.find((b) => b.trapped === e);
    if (bub) { this.popBubble(bub, owner); return; }
    e.state = 'gone';
    e.mesh.removeFromParent();
    if (owner) this.addScore(owner, 80);
    this.game.audio.play('pop');
    this.confetti.burst(new THREE.Vector3(e.body.x, e.body.y + 0.5, 0.3), 0, { count: 14, speed: 6, colors: [0xff5d73, 0xffc93c, 0x3ddc97, 0x4cc9f0] });
    this.spawnFruit(e.body.x, e.body.y + 0.6);
  },

  updateMagic(dt) {
    if (this.state === 'play' && !this.waveDone && this.floor > 0) {
      this.magicT -= dt;
      if (this.magicT <= 0 && this.bubbles.filter((b) => b.magic).length < 2) { this.addMagic(); this.magicT = this.king ? 14 : 9; }
    }
    this.bolts = this.bolts.filter((b) => {
      b.t -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.mesh.position.set(b.x, b.y, 0.3);
      if (b.spin) b.mesh.rotation.z += dt * 12;
      for (const e of this.enemies) if (e.state !== 'gone' && Math.hypot(e.body.x - b.x, e.body.y + 0.45 - b.y) < b.r + 0.4) this.sweep(e, b.owner);
      if (this.king && !b.hitKing && this.touchesKing(b.x, b.y, b.r)) { b.hitKing = true; this.pumpKing(b.spin ? 1 : 3); }
      if (b.t > 0 && b.x > LEFT && b.x < RIGHT && b.y > -1 && b.y < TOP) return true;
      b.mesh.removeFromParent();
      return false;
    });
    this.floods = this.floods.filter((f) => {
      if ((f.wait -= dt) > 0) return true;
      const b = f.body;
      f.t -= dt;
      b.vy = Math.max(-16, b.vy - 34 * dt);
      b.vx = b.grounded ? f.dir * 8 : b.vx * (1 - 3 * dt);
      moveBody(b, dt, this.solids);
      if (b.wallHit) f.dir = -b.wallHit;
      f.mesh.position.set(b.x, b.y + 0.3, 0.1);
      f.mesh.scale.y = 1.2 + Math.sin(this.time * 14 + b.x) * 0.25;
      for (const e of this.enemies) if (e.state !== 'gone' && Math.hypot(e.body.x - b.x, e.body.y - b.y) < 1) this.sweep(e, f.owner);
      if (this.king && !f.hitKing && this.touchesKing(b.x, b.y, 0.4)) { f.hitKing = true; this.pumpKing(1); }
      if (f.t > 0 && b.y > -2.2) return true;
      this.puffs.burst(new THREE.Vector3(b.x, b.y + 0.4, 0.3), 0xbdeaff, { count: 4, size: 0.25, life: 0.4 });
      f.mesh.removeFromParent();
      return false;
    });
  },

  // ---------- too slow: anger, then the storm cloud ----------

  updateHurry(dt) {
    if (this.waveDone || FLOORS[this.floor].king) return;
    const slow = timingScale() * (1 + 0.1 * (this.players.length - 1));
    if (!this.angry && this.waveTime > 35 * slow) {
      this.angry = true;
      this.game.ui.toast(t('bub.hurry'), 2000);
      this.game.audio.play('go');
      for (const e of this.enemies) if (e.state === 'walk' && !e.angry) { e.angry = true; e.speed *= 1.3; }
    }
    if (!this.cloud && this.waveTime > 55 * slow) {
      const g = new THREE.Group(), c = makeCloud(seeded(4), 0.75);
      c.traverse((o) => { if (o.isMesh) o.material = toon(0x545a78); });
      g.add(c);
      for (const s of [-1, 1]) {
        g.add(mesh(sharedGeo('gEye', () => new THREE.SphereGeometry(0.1, 10, 8)), COLORS.white, s * 0.25, 0.1, 0.95));
        const brow = mesh(sharedGeo('gBrow', () => new THREE.BoxGeometry(0.16, 0.04, 0.04)), COLORS.ink, s * 0.25, 0.25, 1);
        brow.rotation.z = s * 0.4; brow.scale.setScalar(1.8);
        g.add(brow);
      }
      markA11y(g, 'enemy');
      this.scene.add(g);
      this.cloud = { g, x: 0, y: 14 };
      this.game.ui.toast(t('bub.cloud'), 2200);
      this.game.audio.play('thud');
    }
    const c = this.cloud;
    if (!c) return;
    const near = this.nearestPlayer(c);
    if (near) {
      const dx = near.body.x - c.x, dy = near.body.y + 0.5 - c.y, d = Math.hypot(dx, dy) || 1;
      c.x += (dx / d) * 2.1 * dt;
      c.y += (dy / d) * 2.1 * dt;
      if (d < 1 && near.invuln <= 0) this.bubblePlayer(near);
    }
    c.g.position.set(c.x, c.y + Math.sin(this.time * 3) * 0.1, 0.9);
    if (Math.random() < 0.3) this.puffs.burst(new THREE.Vector3(c.x + (Math.random() - 0.5) * 1.4, c.y - 0.5, 0.9), 0x8fb7e8, { count: 1, size: 0.14, life: 0.5, speed: 0.5, up: -2 });
  },

  dropCloud() {
    if (!this.cloud) return;
    this.puffs.burst(new THREE.Vector3(this.cloud.x, this.cloud.y, 0.9), 0x8a90ad, { count: 14, size: 0.5, life: 0.7, gravity: 0 });
    this.cloud.g.removeFromParent();
    this.cloud = null;
  },

  // ---------- the Grumble King ----------

  makeKing() {
    const m = makeGrumble(0x8e44ad);
    const crown = new THREE.Group();
    crown.add(mesh(sharedGeo('bubCrown', () => new THREE.CylinderGeometry(0.3, 0.27, 0.16, 16)), COLORS.gold, 0, 0.94, 0));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; crown.add(mesh(sharedGeo('bubCrownTip', () => new THREE.ConeGeometry(0.075, 0.2, 8)), COLORS.gold, Math.cos(a) * 0.24, 1.09, Math.sin(a) * 0.24)); }
    m.add(crown);
    markA11y(m, 'enemy');
    this.scene.add(m);
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(4, 15), new THREE.MeshBasicMaterial({ color: 0xff3b54, transparent: true, opacity: 0.22, depthWrite: false }));
    lane.position.set(0, 7.5, 1.35);
    lane.visible = false;
    this.scene.add(lane);
    const need = 7 + 3 * this.players.length;
    this.king = { mesh: m, lane, x: 0, y: 12, vx: 2.9, vy: -2.2, hp: 3, air: 0, need, mode: 'fly', t: 5, grace: 1.5, size: 3.2 };
  },

  kingR() { return 0.45 * this.king.size * (1 + 0.45 * (this.king.air / this.king.need)); },
  touchesKing(x, y, r) { return this.king && this.king.hp > 0 && Math.hypot(this.king.x - x, this.king.y - y) < this.kingR() + r; },

  pumpKing(n) {
    const k = this.king;
    if (k.grace > 0 || k.mode === 'full' || k.hp <= 0) return;
    k.air = Math.min(k.need, k.air + n);
    k.puff = 1;
    this.game.audio.play('trap');
    if (k.air < k.need) return;
    k.mode = 'full';
    k.t = 7 * timingScale();
    k.lane.visible = false;
    this.game.audio.play('go');
    this.game.ui.toast(t('bub.kingPop'), 2200);
  },

  popKing(popper) {
    const k = this.king;
    k.hp--;
    this.addScore(popper, 1000);
    this.shake = 0.5;
    this.game.audio.play('break');
    this.game.audio.play('fanfare');
    this.confetti.burst(new THREE.Vector3(k.x, k.y, 0.5), 0, { count: 60, speed: 11, colors: [0xff5d73, 0xffc93c, 0x3ddc97, 0x4cc9f0, 0x9b5de5] });
    for (let i = 0; i < 5; i++) this.spawnFruit(k.x + (Math.random() - 0.5) * 2, k.y);
    popper.body.vy = 12;
    if (k.hp <= 0) {
      k.mesh.removeFromParent();
      k.lane.removeFromParent();
      k.lane.geometry.dispose();
      k.lane.material.dispose();
      this.king = null;
      for (const e of [...this.enemies]) this.sweep(e, popper);
      return;
    }
    this.hearts = Math.min(this.maxHearts, this.hearts + 1);
    this.game.ui.banner(t('bub.kingLeft', { n: k.hp }), '', 1200);
    Object.assign(k, { air: 0, mode: 'fly', t: 4, grace: 2, vx: Math.sign(k.vx || 1) * (2.9 + (3 - k.hp) * 0.7), vy: -2.6 - (3 - k.hp) * 0.5, size: 3.2 - (3 - k.hp) * 0.4 });
    this.spawnList = [...['ww', 'hf'][2 - k.hp], ...'www'.slice(0, Math.floor((this.players.length - 1) / 2))];
    this.spawnQueue = this.spawnList.length;
    this.spawnTimer = 1;
  },

  updateKing(dt) {
    const k = this.king;
    if (!k) return;
    const r = this.kingR(), T = timingScale();
    k.grace -= dt;
    k.t -= dt;
    k.puff = Math.max(0, (k.puff || 0) - dt * 4);
    let shakeX = 0;
    if (this.state === 'play') {
      if (k.mode === 'fly') {
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        if (Math.abs(k.x) > 13 - r) { k.x = Math.sign(k.x) * (13 - r); k.vx = -Math.sign(k.x) * Math.abs(k.vx); this.game.audio.play('bump'); }
        if (k.y < r) { k.y = r; k.vy = Math.abs(k.vy); this.game.audio.play('bump'); }
        if (k.y > TOP - r) { k.y = TOP - r; k.vy = -Math.abs(k.vy); }
        if (k.t <= 0 && k.y > 8) { // over somebody's head, shaking, then down
          const near = this.nearestPlayer(k);
          k.tx = THREE.MathUtils.clamp(near ? near.body.x : 0, -13 + r, 13 - r);
          k.mode = 'aim';
          k.t = 1.5 * T;
          this.game.audio.play('beep');
        }
      } else if (k.mode === 'aim') {
        k.x += (k.tx - k.x) * Math.min(1, dt * 5);
        k.y += (12 - k.y) * Math.min(1, dt * 5);
        shakeX = k.t < 0.6 ? Math.sin(this.time * 50) * 0.12 : 0;
        k.lane.visible = blinkOn(k.t, 4);
        k.lane.position.x = k.tx;
        k.lane.scale.x = r / 2;
        if (k.t <= 0) { k.mode = 'slam'; k.lane.visible = false; this.game.audio.play('dash'); }
      } else if (k.mode === 'slam') {
        k.y -= 26 * dt;
        if (k.y <= r) {
          k.y = r;
          k.mode = 'dizzy';
          k.t = 2.4 - (3 - k.hp) * 0.4;
          this.shake = 0.5;
          this.game.audio.play('thud');
          for (const d of [-1, 1]) { // a wave runs along the floor: jump over it
            const m = mesh(sharedGeo('bubShock', () => new THREE.SphereGeometry(0.5, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2)), 0xffb3d9, k.x, 0, 0.2);
            markA11y(m, 'enemy');
            this.scene.add(m);
            (this.shocks ??= []).push({ mesh: m, x: k.x + d * r * 0.7, d });
          }
        }
      } else if (k.mode === 'dizzy') {
        if (k.t <= 0) { k.mode = 'fly'; k.t = 6.5 - (3 - k.hp); k.vy = 3; }
      } else if (k.mode === 'full') { // a balloon: he drifts up and waits to be popped
        k.y = approach(k.y, 8.6 + Math.sin(this.time * 1.4) * 1.2, dt * 2.2);
        k.x = approach(k.x, Math.sin(this.time * 0.6) * 6, dt * 2.4);
        if (k.t <= 0) { k.mode = 'fly'; k.t = 5; k.air = Math.floor(k.need * 0.5); this.game.audio.play('whoosh'); }
      }
      for (const e of this.ents) {
        if (e.state !== 'play' || !this.touchesKing(e.body.x, e.body.y + 0.55, 0.35)) continue;
        if (k.mode === 'full') { this.popKing(e); if (!this.king) return; break; }
        // while he is dizzy he hurts nobody: that is the time to get close
        if (e.invuln <= 0 && k.grace <= 0 && k.mode !== 'dizzy' && this.touchesKing(e.body.x, e.body.y + 0.55, 0.05)) this.bubblePlayer(e);
      }
    }
    const s = (r / 0.45) * (1 + Math.sin(k.puff * Math.PI) * 0.12), wob = k.mode === 'full' ? Math.sin(this.time * 9) * 0.05 : 0;
    k.mesh.scale.set(s * (1 + wob), s * (1 - wob), s * 0.62);
    k.mesh.position.set(k.x + shakeX, k.y - 0.45 * s, 0.1);
    k.mesh.rotation.y = k.mode === 'dizzy' ? this.time * 5 : Math.sign(k.vx) * 0.35;
    k.mesh.rotation.z = k.mode === 'full' ? Math.sin(this.time * 2) * 0.15 : 0;
  },

  updateShocks(dt) {
    if (!this.shocks) return;
    this.shocks = this.shocks.filter((w) => {
      w.x += w.d * 8.5 * dt;
      w.mesh.position.x = w.x;
      w.mesh.scale.y = 1.4 + Math.sin(this.time * 20) * 0.2;
      for (const e of this.ents) if (e.state === 'play' && e.invuln <= 0 && e.body.y < 0.6 && e.body.y > -0.5 && Math.abs(e.body.x - w.x) < 0.7) this.bubblePlayer(e);
      if (Math.abs(w.x) < 12.6) return true;
      w.mesh.removeFromParent();
      return false;
    });
  },

  // ---------- every frame, and the end ----------

  updateTower(dt) {
    if (this.shake > 0) {
      this.shake -= dt;
      const s = Math.max(0, this.shake) * shakeScale();
      this.camera.position.x = (Math.random() - 0.5) * s;
      this.camera.position.y = TOP / 2 - 0.6 + (Math.random() - 0.5) * s;
    }
    if (this.twinkles && this.room === 3) for (const s of this.twinkles) s.scale.setScalar(s.userData.s * (0.8 + 0.3 * Math.sin(this.time * 2 + s.position.x * 5)));
    if (this.ride) { this.updateRide(dt); return; }
    if (this.state === 'play' && this.teamScore >= this.nextHeart) {
      this.nextHeart += 4000;
      if (this.hearts < this.maxHearts + 2) { this.hearts++; this.game.ui.toast(t('bub.heart'), 1500); this.game.audio.play('emoteHeart'); }
    }
    this.updateMagic(dt);
    this.updateTreats(dt);
    this.updateHurry(dt);
    this.updateKing(dt);
    this.updateShocks(dt);
  },

  towerHud() {
    const k = this.king;
    const king = k ? `<div class="pill">${t('bub.king')} <b>${'●'.repeat(k.hp)}</b> <span style="display:inline-block;width:110px;height:12px;border-radius:6px;background:#e6def5;overflow:hidden;vertical-align:middle"><i style="display:block;height:100%;width:${Math.round((k.air / k.need) * 100)}%;background:#ff7eb6"></i></span></div>` : '';
    return `<div class="pill hud-title">${t('bub.hud', { n: this.floor + 1, m: FLOORS.length })}</div><div class="pill" style="color:#ff3b54"><b>${'♥'.repeat(Math.max(0, this.hearts))}</b></div><div class="pill">${t('team')} <b>${this.teamScore}</b></div>${king}`;
  },

  towerResult() {
    if (this.won) return { title: t('bub.win'), subtitle: t('bubble.sub', { n: this.teamScore }), stars: this.startFloor ? 3 : 5 };
    const from = this.floor - (this.floor % 2);
    return { title: t('bub.lose', { n: this.floor + 1, m: FLOORS.length }), subtitle: from ? t('bub.again', { n: from + 1 }) : t('bubble.sub', { n: this.teamScore }), stars: 1 + (this.startFloor ? 0 : FLOORS[this.floor].room) };
  },
};
