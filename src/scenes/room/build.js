import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toon } from '../../core/palette.js';

// The living room is the real place, so it does not look like the games (toon): soft rounded things in warm lamp
// light. Everything solid is built with Build: many small parts with a colour each, baked into one mesh.

const SOFT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 });
SOFT.userData.shared = true;
const _c = new THREE.Color(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();

export class Build {
  constructor() { this.parts = []; }

  /** Any geometry in a colour. o: { r: [x, y, z] turned, s: scale (number or [x, y, z]) } */
  add(geo, color, x = 0, y = 0, z = 0, o = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    geo.dispose();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const s = o.s ?? 1;
    _q.setFromEuler(_e.set(...(o.r || [0, 0, 0])));
    g.applyMatrix4(_m.compose(new THREE.Vector3(x, y, z), _q, Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s)));
    _c.set(color);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([_c.r, _c.g, _c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    this.parts.push(g);
    return this;
  }

  /** A box with soft edges, standing on y. */
  box(w, h, d, color, x = 0, y = 0, z = 0, o = {}) {
    const r = Math.min(o.round ?? 0.06, w / 2.01, h / 2.01, d / 2.01);
    return this.add(r > 0.004 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, o);
  }
  /** A cylinder or cone, standing on y. */
  cyl(rt, rb, h, color, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 24), color, x, y + h / 2, z, o); }
  sph(r, color, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.SphereGeometry(r, o.seg ?? 20, Math.round((o.seg ?? 20) * 0.7)), color, x, y, z, o); }
  tor(r, tube, color, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.TorusGeometry(r, tube, 10, o.seg ?? 32, o.arc ?? Math.PI * 2), color, x, y, z, o); }
  ico(r, color, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.IcosahedronGeometry(r, o.d ?? 0), color, x, y, z, o); }
  /** A round shape turned from an outline [[radius, height], ...]. */
  turn(pts, color, x = 0, y = 0, z = 0, o = {}) { return this.add(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), o.seg ?? 28), color, x, y, z, o); }

  mesh(shadow = true) {
    const g = mergeGeometries(this.parts);
    for (const p of this.parts) p.dispose();
    this.parts = [];
    const m = new THREE.Mesh(g, SOFT);
    m.castShadow = shadow;
    m.receiveShadow = true;
    return m;
  }
}

/** Something that gives light of its own (a lamp shade, a tank, a screen). glow(k) turns it up and down. */
export function lit(geo, color, power = 1, x = 0, y = 0, z = 0) {
  const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: power, roughness: 0.6 });
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/** Glass: see-through, and drawn after what is inside. */
export function glass(geo, color = 0xdff4ff, opacity = 0.22, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, transparent: true, opacity, roughness: 0.08, metalness: 0.1, depthWrite: false }));
  m.position.set(x, y, z);
  m.renderOrder = 2;
  return m;
}

/** A flat picture drawn on a canvas. */
export function picture(w, h, draw, { px = 128, clear = false } = {}) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * px); c.height = Math.round(h * px);
  draw(c.getContext('2d'), c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, transparent: clear }));
}

let TOON = null;
/** What a Build holds as one mesh in the games' own look (toon). */
export const toonMesh = (b) => { TOON ||= Object.assign(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon(0xffffff).gradientMap }), { userData: { shared: true } }); const m = b.mesh(); m.material = TOON; return m; };
