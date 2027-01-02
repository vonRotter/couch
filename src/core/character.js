import * as THREE from 'three';
import { COLORS, toon, sharedGeo } from './palette.js';
import { markA11y } from './outline.js';
import { coatOf, BIG_EYES } from './animals.js';

const BODY_R = 0.42;
const BODY_LEN = 0.36;
export const CHAR_HEIGHT = BODY_LEN + BODY_R * 2;

const sphere = (r, w = 16, h = 12) => sharedGeo(`sph${r}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h));

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/** Builds a hat by index (see HATS in roster.js). */
export function makeHat(index) {
  const g = new THREE.Group();
  switch (index) {
    case 1: { // party cone
      const cone = mesh(sharedGeo('hatCone', () => new THREE.ConeGeometry(0.2, 0.5, 18)), toon(COLORS.candyPink), 0, 0.22, 0);
      const pom = mesh(sphere(0.08), toon(COLORS.candyYellow), 0, 0.5, 0);
      const band = mesh(sharedGeo('hatBand', () => new THREE.TorusGeometry(0.15, 0.035, 8, 18)), toon(COLORS.candyBlue), 0, 0.12, 0);
      band.rotation.x = Math.PI / 2;
      g.add(cone, pom, band);
      g.rotation.z = -0.25;
      g.position.x = 0.06;
      break;
    }
    case 2: { // flower
      const center = mesh(sphere(0.08), toon(COLORS.candyYellow), 0, 0, 0);
      g.add(center);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const p = mesh(sphere(0.075), toon(COLORS.white), Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.02);
        p.scale.set(1, 1, 0.5);
        g.add(p);
      }
      g.position.set(0.2, -0.02, 0.18);
      g.rotation.set(-0.3, 0.5, 0);
      break;
    }
    case 3: { // bunny ears
      for (const s of [-1, 1]) {
        const ear = mesh(sphere(0.1), toon(COLORS.white), s * 0.14, 0.24, 0);
        ear.scale.set(0.8, 2.6, 0.5);
        ear.rotation.z = -s * 0.2;
        const inner = mesh(sphere(0.06), toon(COLORS.candyPink), s * 0.14, 0.24, 0.035);
        inner.scale.set(0.7, 2.6, 0.4);
        inner.rotation.z = -s * 0.2;
        g.add(ear, inner);
      }
      break;
    }
    case 4: { // propeller cap
      const cap = mesh(sharedGeo('capDome', () => new THREE.SphereGeometry(0.3, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)), toon(COLORS.candyBlue), 0, -0.08, 0);
      const stem = mesh(sharedGeo('propStem', () => new THREE.CylinderGeometry(0.025, 0.025, 0.14, 8)), toon(COLORS.ink), 0, 0.27, 0);
      const prop = new THREE.Group();
      prop.position.y = 0.34;
      for (const s of [-1, 1]) {
        const blade = mesh(sharedGeo('propBlade', () => new THREE.BoxGeometry(0.26, 0.02, 0.08)), toon(s > 0 ? COLORS.candyYellow : 0xff5d73), s * 0.13, 0, 0);
        prop.add(blade);
      }
      g.userData.spin = prop;
      g.add(cap, stem, prop);
      break;
    }
    case 5: { // top hat
      const brim = mesh(sharedGeo('brim', () => new THREE.CylinderGeometry(0.3, 0.3, 0.04, 20)), toon(COLORS.ink), 0, 0.0, 0);
      const top = mesh(sharedGeo('tophat', () => new THREE.CylinderGeometry(0.19, 0.2, 0.38, 20)), toon(COLORS.ink), 0, 0.2, 0);
      const band = mesh(sharedGeo('tophatBand', () => new THREE.CylinderGeometry(0.205, 0.205, 0.07, 20)), toon(0xff5d73), 0, 0.06, 0);
      g.add(brim, top, band);
      g.rotation.z = 0.12;
      break;
    }
    case 6: { // crown
      const ring = mesh(sharedGeo('crownRing', () => new THREE.CylinderGeometry(0.22, 0.2, 0.14, 16)), toon(COLORS.gold), 0, 0.05, 0);
      g.add(ring);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = mesh(sharedGeo('crownSpike', () => new THREE.ConeGeometry(0.06, 0.14, 8)), toon(COLORS.gold), Math.cos(a) * 0.2, 0.18, Math.sin(a) * 0.2);
        const gem = mesh(sphere(0.035, 8, 6), toon(i % 2 ? 0x4cc9f0 : 0xff5d73), Math.cos(a) * 0.215, 0.05, Math.sin(a) * 0.215);
        g.add(spike, gem);
      }
      break;
    }
    case 7: { // woolly hat
      const wool = mesh(sharedGeo('woolDome', () => new THREE.SphereGeometry(0.46, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)), toon(0xe8524f), 0, -0.2, 0);
      wool.scale.y = 0.95;
      const rim = mesh(sharedGeo('woolRim', () => new THREE.TorusGeometry(0.43, 0.06, 10, 28)), toon(COLORS.white), 0, -0.18, 0);
      rim.rotation.x = Math.PI / 2;
      g.add(wool, rim, mesh(sphere(0.1), toon(COLORS.white), 0, 0.28, 0));
      break;
    }
    case 8: { // cap
      const dome = mesh(sharedGeo('woolDome', () => new THREE.SphereGeometry(0.46, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2)), toon(0x3f8f5f), 0, -0.2, 0);
      dome.scale.y = 0.84;
      const peak = mesh(sharedGeo('capPeak', () => new THREE.CylinderGeometry(0.33, 0.33, 0.035, 24)), toon(0x2f6f49), 0, -0.17, 0.35);
      peak.rotation.x = 0.12;
      const badge = mesh(sphere(0.09), toon(COLORS.candyYellow), 0, 0.0, 0.405);
      badge.scale.z = 0.3;
      badge.rotation.x = -0.45;
      g.add(dome, peak, badge, mesh(sphere(0.04, 10, 8), toon(0x2f6f49), 0, 0.19, 0));
      break;
    }
    case 9: { // bow
      for (const s of [-1, 1]) {
        const loop = mesh(sharedGeo('bowLoop', () => new THREE.ConeGeometry(0.15, 0.26, 16)), toon(COLORS.candyPink), s * 0.13, 0, 0);
        loop.rotation.z = s * Math.PI / 2;
        loop.scale.z = 0.5;
        g.add(loop);
      }
      g.add(mesh(sphere(0.07), toon(0xff5d73), 0, 0, 0.01));
      g.position.set(0.12, 0.05, 0.14);
      g.rotation.set(-0.25, 0.2, -0.22);
      break;
    }
    case 10: { // cat ears
      for (const s of [-1, 1]) {
        const ear = mesh(sharedGeo('catEar', () => new THREE.ConeGeometry(0.16, 0.34, 4)), toon(COLORS.ink), s * 0.24, 0.07, 0);
        const inner = mesh(sharedGeo('catEarIn', () => new THREE.ConeGeometry(0.1, 0.23, 4)), toon(COLORS.candyPink), s * 0.24, 0.055, 0.065);
        for (const m of [ear, inner]) { m.rotation.z = -s * 0.35; m.scale.z = 0.6; }
        g.add(ear, inner);
      }
      break;
    }
    case 11: { // pirate hat
      const side = sharedGeo('pirateSide', () => {
        const s = new THREE.Shape();
        s.moveTo(-0.52, -0.1); s.quadraticCurveTo(-0.3, 0.02, -0.24, 0.2); s.quadraticCurveTo(0, 0.46, 0.24, 0.2); s.quadraticCurveTo(0.3, 0.02, 0.52, -0.1); s.quadraticCurveTo(0, -0.2, -0.52, -0.1);
        return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 14 });
      });
      const front = mesh(side, toon(COLORS.ink), 0, 0, 0.17), back = mesh(side, toon(COLORS.ink), 0, 0, -0.22), crown = mesh(sphere(0.3), toon(COLORS.ink), 0, -0.02, 0);
      front.rotation.x = -0.2; back.rotation.x = 0.2;
      crown.scale.set(1.1, 0.8, 0.9);
      const skull = mesh(sphere(0.095), toon(COLORS.white), 0, 0.13, 0.225), jaw = mesh(sphere(0.055), toon(COLORS.white), 0, 0.05, 0.245);
      skull.scale.z = jaw.scale.z = 0.4;
      g.add(front, back, crown, skull, jaw);
      for (const s of [-1, 1]) g.add(mesh(sphere(0.022, 8, 6), toon(COLORS.ink), s * 0.037, 0.13, 0.262));
      break;
    }
    case 12: { // wizard hat
      const brim = mesh(sharedGeo('wizBrim', () => new THREE.CylinderGeometry(0.5, 0.52, 0.035, 28)), toon(0x4b3fa0), 0, -0.05, 0);
      const cone = mesh(sharedGeo('wizCone', () => new THREE.ConeGeometry(0.33, 0.5, 24)), toon(0x4b3fa0), 0, 0.19, 0);
      const tip = mesh(sharedGeo('wizTip', () => new THREE.ConeGeometry(0.15, 0.36, 18)), toon(0x4b3fa0), 0.07, 0.42, -0.02);
      tip.rotation.z = -0.5;
      const band = mesh(sharedGeo('wizBand', () => new THREE.CylinderGeometry(0.295, 0.33, 0.07, 24)), toon(COLORS.gold), 0, 0.005, 0);
      g.add(brim, cone, tip, band);
      for (const [a, y] of [[0.3, 0.16], [-0.5, 0.25], [2.4, 0.18], [3.9, 0.24]]) { const r = 0.3 - y * 0.62; g.add(mesh(sphere(0.03, 8, 6), toon(COLORS.candyYellow), Math.sin(a) * r, y, Math.cos(a) * r)); }
      break;
    }
    case 13: { // headphones
      const band = mesh(sharedGeo('phoneBand', () => new THREE.TorusGeometry(0.45, 0.035, 10, 28, Math.PI)), toon(COLORS.ink), 0, -0.34, 0);
      g.add(band);
      for (const s of [-1, 1]) {
        const cup = mesh(sharedGeo('phoneCup', () => new THREE.CylinderGeometry(0.13, 0.13, 0.1, 20)), toon(COLORS.candyBlue), s * 0.46, -0.38, 0);
        const pad = mesh(sharedGeo('phonePad', () => new THREE.CylinderGeometry(0.08, 0.08, 0.12, 18)), toon(COLORS.white), s * 0.46, -0.38, 0);
        cup.rotation.z = pad.rotation.z = Math.PI / 2;
        g.add(cup, pad);
      }
      break;
    }
    case 14: { // flower crown
      const ring = mesh(sharedGeo('wreath', () => new THREE.TorusGeometry(0.35, 0.035, 8, 26)), toon(0x4f9a5a), 0, -0.06, 0);
      ring.rotation.x = Math.PI / 2;
      g.add(ring);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2, x = Math.sin(a) * 0.36, z = Math.cos(a) * 0.36;
        const petals = mesh(sphere(0.085, 12, 8), toon([COLORS.white, COLORS.candyPink, COLORS.candyYellow][i % 3]), x, -0.03, z);
        petals.scale.y = 0.7;
        g.add(petals, mesh(sphere(0.035, 8, 6), toon(i % 3 === 2 ? 0xff8c42 : COLORS.candyYellow), x * 1.16, 0.005, z * 1.16));
      }
      break;
    }
    default:
      break;
  }
  return g;
}

const cone = (r, h, n = 14) => sharedGeo(`cone${r}|${h}|${n}`, () => new THREE.ConeGeometry(r, h, n));

/** An animal's head on the little round body: ears, muzzle, and what else makes it that animal. Returns where its eyes go. */
function animalHead(g, kind, fur, pale, dark) {
  const at = (geo, c, x, y, z, s = 1, r = null) => { const m = mesh(geo, toon(c), x, y, z); if (Array.isArray(s)) m.scale.set(...s); else m.scale.setScalar(s); if (r) m.rotation.set(...r); g.add(m); return m; };
  const nose = (c, y, z, w = 1) => at(sphere(0.05), c, 0, y, z, [1.25 * w, 0.85 * w, 0.8 * w]);
  const both = (fn) => { for (const s of [-1, 1]) fn(s); };
  const ink = COLORS.ink;
  if (kind === 'fox') {
    both((s) => { at(cone(0.15, 0.34), fur, s * 0.24, 1.2, -0.03, [1, 1, 0.55], [0, 0, -s * 0.3]); at(cone(0.085, 0.2), dark, s * 0.24, 1.18, 0.04, [1, 1, 0.4], [0, 0, -s * 0.3]); at(sphere(0.17), pale, s * 0.16, 0.7, 0.285, [1, 0.72, 0.7], [0.1, s * 0.4, s * 0.35]); });
    at(sphere(0.13), pale, 0, 0.71, 0.38, [0.9, 0.72, 1.1]); nose(ink, 0.76, 0.515);
    at(sphere(0.15), fur, 0.06, 0.32, -0.46, [0.9, 1.7, 0.9], [-0.7, 0, -0.3]); at(sphere(0.1), pale, 0.12, 0.54, -0.62, [0.9, 1.25, 0.9], [-0.7, 0, -0.3]);
  }
  if (kind === 'bear' || kind === 'panda') {
    const ear = kind === 'panda' ? dark : fur;
    both((s) => { at(sphere(0.13), ear, s * 0.29, 1.11, -0.02, [1, 1, 0.6]); if (kind === 'bear') at(sphere(0.075), pale, s * 0.29, 1.11, 0.05, [1, 1, 0.4]); else at(sphere(0.105), dark, s * 0.17, 0.85, 0.345, [0.9, 1.15, 0.5], [0, s * 0.35, -s * 0.5]); });
    at(sphere(0.15), pale, 0, 0.71, 0.34, [1.1, 0.82, 0.8]); nose(ink, 0.765, 0.455);
  }
  if (kind === 'rabbit') {
    both((s) => { at(sphere(0.1), fur, s * 0.15, 1.38, -0.03, [0.9, 2.9, 0.6], [0, 0, -s * 0.13]); at(sphere(0.06), dark, s * 0.152, 1.38, 0.022, [0.75, 3.3, 0.4], [0, 0, -s * 0.13]); at(sphere(0.085), pale, s * 0.062, 0.7, 0.385, [1, 0.85, 0.7]); });
    nose(dark, 0.755, 0.44, 0.8); at(sphere(0.12), pale, 0, 0.3, -0.42);
  }
  if (kind === 'cat') {
    both((s) => {
      at(cone(0.15, 0.28, 4), fur, s * 0.24, 1.18, -0.01, [1, 1, 0.55], [0, 0, -s * 0.3]); at(cone(0.09, 0.17, 4), 0xf3b3b0, s * 0.24, 1.165, 0.05, [1, 1, 0.4], [0, 0, -s * 0.3]);
      at(sphere(0.085), pale, s * 0.06, 0.7, 0.385, [1, 0.8, 0.7]);
      for (const k of [-1, 1]) at(sharedGeo('whisker', () => new THREE.CapsuleGeometry(0.008, 0.18, 3, 6)), COLORS.white, s * 0.27, 0.71 + k * 0.032, 0.345, 1, [0, -s * 0.5, Math.PI / 2 + s * k * 0.14]);
    });
    nose(0xe58a92, 0.755, 0.435, 0.75);
    for (const x of [-0.1, 0, 0.1]) at(sphere(0.03), dark, x, 1.07 - Math.abs(x) * 0.3, 0.285, [0.7, 2.2, 1], [-0.72, 0, 0]);
    at(sharedGeo('catTail', () => new THREE.TorusGeometry(0.2, 0.05, 8, 18, 3.6)), fur, 0.18, 0.42, -0.46, 1, [0, 0.5, -1.2]);
  }
  if (kind === 'frog') {
    at(sphere(0.36), pale, 0, 0.63, 0.115, [1.04, 0.5, 0.95]);
    at(sharedGeo('frogMouth', () => new THREE.TorusGeometry(0.4, 0.016, 6, 24, 1.9)), dark, 0, 0.74, 0.03, 1, [Math.PI / 2 + 0.06, 0, Math.PI / 2 - 0.95]);
    both((s) => { at(sphere(0.135), fur, s * 0.2, 1.1, 0.13); at(sphere(0.1), COLORS.white, s * 0.2, 1.12, 0.195); });
    return { y: 1.175, z: 0.285, x: 0.213 };
  }
  if (kind === 'dog') {
    both((s) => { at(sphere(0.12), dark, s * 0.4, 0.86, 0.0, [0.55, 1.9, 1], [0, 0, s * 0.22]); });
    at(sphere(0.11), dark, 0.17, 0.87, 0.325, [1.05, 1.25, 0.5], [0, 0.4, 0]);
    at(sphere(0.16), pale, 0, 0.7, 0.35, [1.05, 0.85, 0.95]); nose(ink, 0.775, 0.49, 1.15);
    at(sphere(0.07), fur, 0, 0.42, -0.5, [0.8, 2.3, 0.8], [-0.6, 0, 0]);
  }
  if (kind === 'penguin') {
    both((s) => at(sphere(0.19), pale, s * 0.135, 0.8, 0.27, [1, 1.3, 0.75]));
    at(sphere(0.2), pale, 0, 0.68, 0.27, [1.1, 0.7, 0.75]);
    at(cone(0.085, 0.2), dark, 0, 0.75, 0.48, [1.15, 1, 0.7], [Math.PI / 2, 0, 0]);
    both((s) => at(cone(0.03, 0.16, 8), fur, s * 0.035, 1.26, -0.02, 1, [0, 0, -s * 0.35]));
  }
  if (kind === 'mouse') {
    both((s) => { at(sphere(0.2), fur, s * 0.34, 1.13, -0.04, [1, 1, 0.35]); at(sphere(0.14), dark, s * 0.34, 1.13, 0.005, [1, 1, 0.35]); });
    at(sphere(0.13), pale, 0, 0.71, 0.36, [1, 0.8, 1.15]); nose(dark, 0.745, 0.505, 0.9);
    at(sharedGeo('mouseTail', () => new THREE.TorusGeometry(0.22, 0.026, 8, 18, 3.3)), dark, 0.2, 0.3, -0.45, 1, [0, 0.5, -1.5]);
  }
  if (kind === 'dragon') {
    both((s) => { at(cone(0.06, 0.24, 10), pale, s * 0.2, 1.22, -0.02, 1, [-0.25, 0, -s * 0.3]); at(cone(0.13, 0.26, 4), dark, s * 0.44, 0.92, -0.05, [0.9, 1, 0.3], [0, 0, -s * 1.1]); at(sphere(0.022), darken(fur, 0.55), s * 0.065, 0.79, 0.49); });
    at(sphere(0.17), fur, 0, 0.72, 0.34, [1.15, 0.72, 0.95]); at(sphere(0.15), pale, 0, 0.655, 0.35, [1.15, 0.5, 0.95]);
    for (const [y, z, k] of [[1.16, -0.2, 1], [0.98, -0.36, 1.1], [0.74, -0.44, 1.1], [0.5, -0.45, 1]]) at(cone(0.08, 0.17, 4), dark, 0, y, z, [0.45 * k, k, k], [-1.1 - (1.1 - y) * 0.9, 0, 0]);
  }
  // the monsters: f puts a thing on the face at x, y (z: how far out of it)
  const f = (geo, c, x, y, z = 0, s = 1, r = null) => at(geo, c, x, y, Math.sqrt(Math.max(0.01, 0.18 - x * x - (y - 0.737) ** 2)) + z, s, r);
  const grin = (r, y, w = 2.2, z = 0.008) => f(sharedGeo(`grin${r}|${w}`, () => new THREE.TorusGeometry(r, 0.016, 6, 20, w)), ink, 0, y, z, 1, [0.25, 0, Math.PI + (Math.PI - w) / 2]);
  const fang = (x, y, up = false, z = 0.014) => f(cone(0.03, 0.075, 8), COLORS.white, x, y, z, 1, [up ? 0 : Math.PI, 0, 0]);
  if (kind === 'cyclops') {
    both((s) => at(cone(0.075, 0.24, 12), pale, s * 0.24, 1.17, -0.02, 1, [0, 0, -s * 0.5]));
    grin(0.1, 0.665); fang(0.055, 0.6);
    for (const [x, y, z, r] of [[0.3, 0.98, -0.2, 0.06], [-0.2, 1.0, -0.28, 0.07], [0.05, 0.88, -0.41, 0.06]]) at(sphere(0.06), dark, x, y, z, r / 0.06);
  }
  if (kind === 'bleep') {
    both((s) => { at(sharedGeo('feeler', () => new THREE.CapsuleGeometry(0.018, 0.22, 4, 8)), dark, s * 0.14, 1.24, -0.02, 1, [0, 0, -s * 0.35]); at(sphere(0.065), pale, s * 0.19, 1.38, -0.02); at(sphere(0.055), dark, s * 0.38, 0.9, 0.12); at(sphere(0.055), dark, s * 0.4, 0.76, 0.09, 0.7); });
    grin(0.07, 0.68);
  }
  if (kind === 'yeti') {
    both((s) => at(sphere(0.12), fur, s * 0.37, 0.93, -0.03, [0.7, 1.2, 0.5], [0, 0, -s * 0.5]));
    at(sphere(0.3), pale, 0, 0.77, 0.19, [1.05, 1, 0.84]);
    for (const [a, h] of [[-0.6, 0.2], [-0.2, 0.27], [0.2, 0.3], [0.6, 0.2]]) at(cone(0.085, 0.3, 8), fur, a * 0.34, 1.16 + h * 0.2, 0.03, [1, h / 0.3, 1], [0.15, 0, -a]);
    both((s) => { at(cone(0.06, 0.16, 8), fur, s * 0.36, 0.66, 0.16, 1, [0, 0, s * 2.5]); f(sphere(0.035), dark, s * 0.14, 0.91, 0.045, [2, 0.7, 0.8], [0, 0, s * 0.15]); });
    f(sphere(0.045), dark, 0, 0.785, 0.04, [1.3, 0.85, 0.8]); grin(0.065, 0.74, 2.2, 0.058); both((s) => fang(s * 0.038, 0.655, false, 0.036));
  }
  if (kind === 'triclops') {
    both((s) => at(cone(0.13, 0.28, 4), dark, s * 0.45, 0.88, -0.06, [0.9, 1, 0.3], [0, 0, -s * 1.2]));
    f(sphere(0.12), 0x7a2f38, 0, 0.62, -0.03, [1.5, 0.55, 0.5]); for (const x of [-0.1, 0, 0.1]) f(cone(0.034, 0.07, 8), COLORS.white, x, 0.645, 0.03, 1, [Math.PI, 0, 0]);
    for (const [x, h] of [[-0.09, 0.14], [0, 0.2], [0.09, 0.14]]) at(cone(0.05, 0.2, 8), dark, x, 1.18, -0.06, [1, h / 0.2, 1], [-0.1, 0, -x * 3]);
  }
  if (kind === 'troll') {
    both((s) => { at(cone(0.1, 0.36, 10), fur, s * 0.49, 0.86, -0.03, [1, 1, 0.5], [0, 0, -s * 1.75]); f(sphere(0.035), dark, s * 0.15, 0.925, 0.03, [2.1, 0.8, 0.8], [0, 0, -s * 0.18]); });
    f(sphere(0.095), darken(fur, 0.88), 0, 0.745, 0.05, [1.15, 0.95, 1]);
    grin(0.11, 0.66, 1.7); both((s) => fang(s * 0.075, 0.61, true));
    for (const [x, z, r] of [[0, 0, -0.1], [-0.13, -0.02, 0.35], [0.13, -0.02, -0.5], [0.05, -0.16, -0.2], [-0.07, -0.16, 0.2]]) at(cone(0.09, 0.3, 8), dark, x, 1.18, z, 1, [z * 1.5, 0, r]);
    at(sharedGeo('trollTail', () => new THREE.TorusGeometry(0.2, 0.03, 8, 18, 3)), fur, 0.2, 0.34, -0.43, 1, [0, 0.5, -1.4]); at(sphere(0.075), dark, 0.32, 0.5, -0.56, [0.8, 1.2, 0.8]);
  }
  return { y: 0.89, z: 0.4, x: 0.175 };
}

/**
 * The buddy in every game: an animal (animals.js) in a jumper of the player's colour. group sits at the feet; front
 * faces +z. animal: { kind, coat } (animalOf()); without one it is one of the plain bean people who live in the games.
 */
export class Character {
  constructor(color, { hat = 0, animal = null } = {}) {
    this.color = color;
    this.group = new THREE.Group();
    this.pivot = new THREE.Group();
    this.group.add(this.pivot);
    const kind = animal?.kind, own = animal && coatOf(animal), fur = own?.fur ?? color;

    const bodyGeo = sharedGeo('beanBody', () => new THREE.CapsuleGeometry(BODY_R, BODY_LEN, 8, 18));
    this.body = mesh(bodyGeo, toon(color), 0, CHAR_HEIGHT / 2, 0);
    this.body.castShadow = true;
    this.pivot.add(this.body);
    markA11y(this.group, 'player', [this.body]); // "Strong outlines" (core/outline.js)

    let look = { y: 0.83, z: 0.375, x: 0.15 };
    if (own) {
      // the head: the top of the round body, in fur, over the jumper's collar
      const head = mesh(sharedGeo('animalHead', () => new THREE.SphereGeometry(0.452, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.64)), toon(fur), 0, 0.765, 0);
      head.castShadow = true;
      const collar = mesh(sharedGeo('collar', () => new THREE.TorusGeometry(0.405, 0.06, 10, 28)), toon(darken(color, 0.86)), 0, 0.585, 0);
      collar.rotation.x = Math.PI / 2;
      this.pivot.add(head, collar);
      const face = new THREE.Group(); // (drawn for a head of the body's own width; this one is a little bigger)
      face.scale.setScalar(1.065);
      face.position.y = 0.795 - 0.765 * 1.065;
      this.pivot.add(face);
      look = animalHead(face, kind, fur, own.pale, own.dark);
    } else {
      const belly = mesh(sphere(0.3), toon(0xffffff, { transparent: true, opacity: 0.35 }), 0, 0.42, 0.2);
      belly.scale.set(1, 0.9, 0.7);
      this.pivot.add(belly);
    }

    this.eyes = new THREE.Group();
    const big = this.bigEyes = BIG_EYES[kind]; // (a monster has its own kind: see core/animals.js)
    for (const s of big ? [] : [-1, 1]) {
      const eye = mesh(sphere(0.068), toon(COLORS.ink), s * look.x, 0, 0);
      eye.scale.set(0.9, 1.25, 0.6);
      const shine = mesh(sphere(0.022, 8, 6), toon(COLORS.white), s * look.x + 0.02, 0.03, 0.035);
      this.eyes.add(eye, shine);
    }
    if (big) { // (on the round head: radius 0.452, middle at 0.765)
      look = { y: 0.765 + big[0][1] * 0.452, z: 0.4 };
      for (const [x, y, r] of big) {
        const X = x * 0.452, Y = 0.765 + y * 0.452 - look.y, R = r * 0.452, Z = 0.452 * Math.sqrt(1 - x * x - y * y) - look.z - R * 0.12;
        const white = mesh(sphere(0.1, 18, 12), toon(COLORS.white), X, Y, Z), pupil = mesh(sphere(0.068), toon(COLORS.ink), X * 0.94, Y, Z + R * 0.36), shine = mesh(sphere(0.022, 8, 6), toon(COLORS.white), X * 0.94 + R * 0.2, Y + R * 0.26, Z + R * 0.68);
        white.scale.set(R / 0.1, R / 0.1, R / 0.18); pupil.scale.set(R / 0.125, R / 0.118, R / 0.2); shine.scale.setScalar(R / 0.12);
        this.eyes.add(white, pupil, shine);
      }
    }
    this.eyes.position.set(0, look.y, look.z);
    this.pivot.add(this.eyes);

    this.feet = [];
    for (const s of [-1, 1]) {
      const foot = mesh(sphere(0.13), toon(kind === 'penguin' ? own.dark : own ? (kind === 'panda' || kind === 'fox' ? own.dark : fur) : darken(color, 0.65)), s * 0.18, 0.07, 0.04);
      foot.scale.set(1, 0.6, 1.35);
      foot.castShadow = true;
      this.group.add(foot);
      this.feet.push(foot);
    }

    this.hatSlot = new THREE.Group();
    this.hatSlot.position.y = CHAR_HEIGHT - 0.06;
    this.pivot.add(this.hatSlot);
    this.setHat(hat);

    this.walk = 0;
    this.sq = 1;
    this.sqVel = 0;
    this.blink = 2 + Math.random() * 3;
    this.yaw = 0;
    this.targetYaw = 0;
    this.spin = 0;
  }

  setHat(index) {
    this.hatSlot.clear();
    this.hat = makeHat(index);
    this.hatSlot.add(this.hat);
  }

  /** Kick the squash spring: <1 squashes, >1 stretches. */
  squash(amount) {
    this.sq = amount;
    this.sqVel = 0;
  }

  /** Face a direction on the ground plane. */
  face(dx, dz) {
    if (Math.abs(dx) + Math.abs(dz) < 0.01) return;
    this.targetYaw = Math.atan2(dx, dz);
  }

  /** For side-view games: -1 left, +1 right, turned partly toward the camera. */
  faceSide(dir) {
    this.targetYaw = dir >= 0 ? 0.9 : -0.9;
  }

  update(dt, { moving = 0, grounded = true, vy = 0 } = {}) {
    this.walk += dt * (6 + 10 * moving);
    const bob = grounded ? Math.abs(Math.sin(this.walk)) * 0.07 * moving : 0;
    this.pivot.position.y = bob;
    const swing = grounded ? Math.sin(this.walk) * 0.16 * moving : 0.05;
    this.feet[0].position.z = 0.04 + swing;
    this.feet[1].position.z = 0.04 - swing;
    this.feet[0].position.y = 0.07 + Math.max(0, -swing) * 0.4;
    this.feet[1].position.y = 0.07 + Math.max(0, swing) * 0.4;

    const stretch = grounded ? 1 : 1 + THREE.MathUtils.clamp(vy * 0.012, -0.12, 0.18);
    const acc = (stretch - this.sq) * 320 - this.sqVel * 16;
    this.sqVel += acc * dt;
    this.sq += this.sqVel * dt;
    const s = THREE.MathUtils.clamp(this.sq, 0.5, 1.6);
    const w = 1 / Math.sqrt(s);
    this.pivot.scale.set(w, s, w);

    let d = this.targetYaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.yaw += d * Math.min(1, dt * 14);
    this.group.rotation.y = this.yaw + this.spin;

    this.blink -= dt;
    const closed = this.blink < 0;
    this.eyes.scale.y = closed ? 0.12 : 1;
    if (this.blink < -0.12) this.blink = 2 + Math.random() * 3.5;

    if (this.hat.userData.spin) this.hat.userData.spin.rotation.y += dt * (8 + moving * 18);
  }
}

export function darken(hex, f) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return c.getHex();
}
