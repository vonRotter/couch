import * as THREE from 'three';
import { tFor } from '../../core/i18n.js';
import { toon } from '../../core/palette.js';
import { markA11y } from '../../core/outline.js';
import { dayIndex } from './calendar.js';
import { heightAt, cliffZ } from './map.js';
import { sph } from './models.js';
import { makePaintPot, wallFlowerGeo, FLOWER_MAT } from './models12.js';

// The painted cliff (from Starlite, worlds.js): the drab brown cliff behind Aunt Hazel's cottage gets a first splash of
// paint, and a paint pot. [B] at the pot: throw paint at the cliff, wherever you like (move the ring, [B] throws, [A]
// takes the next colour, [C] is done). It stays: the picture is yours. Each mission won in Starlite is one more colour
// (the last one is rainbow paint). The day after you painted, flowers in your colours grow along the top of the cliff.
// The paint is one see-through layer over the rock face's own triangles, with one small canvas as its texture.
// Save (S.from.wall): { s: [[u, v, colour, seed]] (u and v 0..999, the newest MAX_SPLATS), n (thrown since the flowers
// last grew), day, fl: [[u, colour]] }.

const X0 = -5.9, X1 = 2.9, Y0 = 0.2, Y1 = 4.7; // the part of the cliff it covers
const W = 512, H = 256;
const MAX_SPLATS = 90, MAX_FLOWERS = 14;
export const PAINTS = [['m1', 0xffd23f], ['m2', 0xff6fb5], ['m3', 0x4cc9f0], ['m4', 0x5fd068], ['m5', null]]; // (null: rainbow)
const FIRST = [[330, 560, 0, 11], [520, 430, 0, 5], [660, 640, 0, 23]]; // Captain Stella's own splash

const rnd = (seed) => { let a = (seed * 9301 + 49297) >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }; };
export const paintColor = (c, seed) => PAINTS[c]?.[1] ?? new THREE.Color().setHSL((seed * 0.137) % 1, 0.85, 0.62).getHex();
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;

export class CliffPaint {
  constructor(host, worlds) {
    this.host = host;
    this.worlds = worlds;
    this.pick = 0; // which of your colours
    this.fly = null;
  }

  get F() { return this.worlds.F; }
  /** Its save part (mended if needed). */
  get W() {
    const F = this.F;
    if (!F.wall || typeof F.wall !== 'object') F.wall = {};
    const w = F.wall;
    const ok = (q) => Array.isArray(q) && q.length >= 4 && q.every(Number.isFinite) && PAINTS[q[2]];
    if (!Array.isArray(w.s)) w.s = FIRST.map((q) => { const c = this.colors()[0] ?? 0; return [q[0], q[1], c, q[3]]; });
    else if (!w.s.every(ok)) w.s = w.s.filter(ok);
    if (!(w.n >= 0)) w.n = 0;
    if (!Array.isArray(w.fl)) w.fl = [];
    return w;
  }

  /** The colours you have (indexes into PAINTS). */
  colors() { return PAINTS.map((_, i) => i).filter((i) => this.worlds.has('starlite', PAINTS[i][0])); }
  get color() { const c = this.colors(); return c[this.pick % c.length] ?? 0; }

  build() {
    const host = this.host, at = this.worlds.at('starlite');
    if (!this.pot) {
      this.pot = makePaintPot();
      this.pot.position.set(at.x, heightAt(at.x, at.z), at.z);
      markA11y(this.pot, 'item');
      host.scene.add(this.pot);
      host.map.platform({ x: at.x, z: at.z, r: 0.34, top: heightAt(at.x, at.z) + 0.48 }); // (you can stand on its rim)
      this.makeLayer();
      this.flowers = new THREE.InstancedMesh(wallFlowerGeo(), FLOWER_MAT, MAX_FLOWERS);
      this.flowers.boundingSphere = new THREE.Sphere(new THREE.Vector3((X0 + X1) / 2, Y1, cliffZ((X0 + X1) / 2) - 1), 6); // (skipped when out of view)
      host.scene.add(this.flowers);
    }
    this.pick = this.colors().length - 1; // the newest colour first
    this.showColor();
    this.redraw();
    this.placeFlowers();
  }

  /** The see-through layer: the rock face's own triangles again (map.js buildCliffFace), with the picture on them. */
  makeLayer() {
    const src = this.host.map.cliffFace.geometry, p = src.attributes.position, n = src.attributes.normal;
    const pos = [], nor = [], uv = [];
    this.tris = [];
    for (let i = 0; i < p.count; i += 3) {
      const q = [i, i + 1, i + 2], v = q.map((k) => new THREE.Vector3().fromBufferAttribute(p, k));
      if (v.every((k) => k.x < X0) || v.every((k) => k.x > X1)) continue;
      this.tris.push(v);
      q.forEach((k, j) => { pos.push(v[j].x, v[j].y, v[j].z); nor.push(n.getX(k), n.getY(k), n.getZ(k)); uv.push((v[j].x - X0) / (X1 - X0), (v[j].y - Y0) / (Y1 - Y0)); });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.cv = document.createElement('canvas');
    this.cv.width = W; this.cv.height = H;
    this.tex = new THREE.CanvasTexture(this.cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.MeshToonMaterial({ map: this.tex, transparent: true, side: THREE.DoubleSide, gradientMap: toon(0xffffff).gradientMap, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    m.userData = { noCut: true };
    this.layer = new THREE.Mesh(g, m);
    this.layer.receiveShadow = true;
    this.host.scene.add(this.layer);
  }

  redraw() {
    const c = this.cv.getContext('2d');
    c.clearRect(0, 0, W, H);
    for (const q of this.W.s) this.splat(c, q);
    this.tex.needsUpdate = true;
  }

  /** One splash: a blob with round arms, drops around it, and a few drips running down. */
  splat(c, [u, v, col, seed]) {
    const r = rnd(seed), x = (u / 999) * W, y = H - (v / 999) * H, R = 24 + r() * 12, hex = paintColor(col, seed);
    c.save();
    // never over the edge of the picture (its outermost pixels repeat past it)
    c.beginPath(); c.rect(3, 3, W - 6, H - 6); c.clip();
    c.fillStyle = css(hex);
    const dot = (px, py, pr) => { c.beginPath(); c.arc(px, py, pr, 0, Math.PI * 2); c.fill(); };
    dot(x, y, R * 0.8);
    const arms = 7 + Math.floor(r() * 4);
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2 + r() * 0.5, d = R * (0.75 + r() * 0.5), pr = R * (0.2 + r() * 0.2);
      dot(x + Math.cos(a) * d * 0.6, y + Math.sin(a) * d * 0.6, pr * 1.5);
      dot(x + Math.cos(a) * d, y + Math.sin(a) * d, pr);
      if (r() < 0.5) dot(x + Math.cos(a) * d * 1.45, y + Math.sin(a) * d * 1.45, pr * 0.45);
    }
    for (let i = 0; i < 3; i++) { const dx = x + (r() - 0.5) * R * 1.3, len = R * (0.7 + r() * 1.2), w = 3 + r() * 3; c.fillRect(dx - w / 2, y, w, len); dot(dx, y + len, w * 0.85); }
    // a wet shine
    c.globalAlpha = 0.4; c.fillStyle = '#ffffff';
    c.beginPath(); c.ellipse(x - R * 0.28, y - R * 0.34, R * 0.26, R * 0.13, -0.5, 0, Math.PI * 2); c.fill();
    c.restore();
  }

  /** The point on the cliff at (u, v) (0 to 1). */
  point(u, v) {
    const x = X0 + u * (X1 - X0), y = Y0 + v * (Y1 - Y0);
    let z = cliffZ(x) + 0.4;
    for (const [a, b, c] of this.tris) {
      const d = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y);
      if (Math.abs(d) < 1e-6) continue;
      const i = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / d, j = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / d;
      if (i >= -0.001 && j >= -0.001 && i + j <= 1.001) { z = a.z * i + b.z * j + c.z * (1 - i - j); break; }
    }
    return new THREE.Vector3(x, y, z);
  }

  /** The day after you painted, flowers in your colours grow along the top. */
  newDay(at) {
    const w = this.W, di = dayIndex(at);
    if (!w.n || w.day === undefined || di <= w.day) return;
    const mine = w.s.slice(-Math.min(w.n, 12));
    for (let i = 0; i < Math.min(4, Math.ceil(w.n / 2)) && w.fl.length < MAX_FLOWERS; i++) { const q = mine[(i * 3) % mine.length]; w.fl.push([(q[0] + i * 137) % 1000, q[2], q[3]]); }
    w.n = 0;
    this.placeFlowers();
    this.host.markDirty();
  }

  placeFlowers() {
    if (!this.flowers) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), c = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
    const list = this.W.fl.filter((f) => Array.isArray(f) && Number.isFinite(f[0]) && PAINTS[f[1]]).slice(0, MAX_FLOWERS);
    list.forEach(([u, col, seed = 1], i) => {
      const x = X0 + 0.4 + (u / 999) * (X1 - X0 - 0.8), z = cliffZ(x) - 0.85 - (i % 3) * 0.28, k = 1.25 + (i % 4) * 0.15;
      m.compose(new THREE.Vector3(x, heightAt(x, z) - 0.03, z), q.setFromAxisAngle(up, (i * 1.7) % 1 - 0.5), s.set(k, k, k));
      this.flowers.setMatrixAt(i, m);
      this.flowers.setColorAt(i, c.set(paintColor(col, seed + i)));
    });
    this.flowers.count = list.length;
    this.flowers.instanceMatrix.needsUpdate = true;
    if (this.flowers.instanceColor) this.flowers.instanceColor.needsUpdate = true;
  }

  /** The view of the whole picture, from over Aunt Hazel's roof (back: a little further away). */
  view(back = 0) {
    const x = (X0 + X1) / 2, z = cliffZ(x);
    return { pos: new THREE.Vector3(x, 6.4 + back * 0.4, z + 6.6 + back), look: new THREE.Vector3(x, 2.35, z), fov: 52 };
  }

  // ---------- painting ----------

  interactions(P, out, nm) {
    const at = this.worlds.at('starlite');
    if (Math.hypot(P.x - at.x, P.z - at.z) > 1.5) return false;
    out.b = { text: nm('pw.h.paint'), fn: () => this.start() };
    return true;
  }

  start() {
    const host = this.host, P = host.player;
    host.mode = 'paint';
    host.hud.setCinema(true);
    this.cur = { u: 0.5, v: 0.55, t: 0, cool: 0.2 };
    this.next = 1 + Math.floor(Math.random() * 9999);
    if (P) { P.fx = 0; P.fz = -1; P.moving = 0; P.ch.face(0, -1); }
    if (!this.ring) {
      this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true }));
      this.ring.renderOrder = 5;
      host.scene.add(this.ring);
      this.blob = new THREE.Mesh(sph(0.17, 10, 8), new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toon(0xffffff).gradientMap }));
      host.scene.add(this.blob);
    }
    this.showColor();
  }

  showColor() {
    const hex = paintColor(this.color, this.next || 3);
    this.pot?.userData.paint.color.setHex(hex);
    this.ring?.material.color.setHex(hex);
  }

  updateMode(inp, dt) {
    const host = this.host, C = this.cur, P = host.player;
    if (!C || !P) { this.stop(); return; }
    C.t += dt; C.cool -= dt;
    C.u = THREE.MathUtils.clamp(C.u + (inp.x || 0) * dt * 0.42, 0.08, 0.92);
    C.v = THREE.MathUtils.clamp(C.v + (inp.y || 0) * dt * 0.75, 0.26, 0.86);
    const at = this.point(C.u, C.v);
    this.ring.visible = true;
    this.ring.position.set(at.x, at.y, at.z + 0.25);
    this.ring.scale.setScalar(1 + Math.sin(C.t * 5) * 0.06);
    host.camView = this.view();
    host.hud.setPrompt(tFor(P.p, 'pw.keys'));
    if (C.t > 0.25 && inp.aPressed && this.colors().length > 1) { this.pick++; this.showColor(); host.game.audio.play('select'); }
    if (C.t > 0.25 && inp.bPressed && C.cool <= 0 && !this.fly) this.throwAt(at);
    if (C.t > 0.25 && inp.cPressed) this.stop();
  }

  throwAt(at) {
    const P = this.host.player, C = this.cur;
    C.cool = 0.3;
    this.fly = { t: 0, from: new THREE.Vector3(P.x, (P.y || 0) + 1.3, P.z), to: at, u: C.u, v: C.v, col: this.color, seed: this.next };
    this.blob.material.color.setHex(paintColor(this.color, this.next));
    this.next = 1 + Math.floor(Math.random() * 9999);
    this.showColor(); // (rainbow paint: the next splash has its own colour)
    P.ch.squash?.(1.2);
    this.host.game.audio.play('whoosh');
  }

  land() {
    const host = this.host, w = this.W, f = this.fly;
    this.fly = null;
    const q = [Math.round(f.u * 999), Math.round(f.v * 999), f.col, f.seed];
    w.s.push(q);
    if (w.s.length > MAX_SPLATS) { w.s = w.s.slice(-MAX_SPLATS); this.redraw(); }
    else { this.splat(this.cv.getContext('2d'), q); this.tex.needsUpdate = true; }
    w.n++;
    w.day = dayIndex();
    host.puffs.burst(f.to.clone().add(new THREE.Vector3(0, 0, 0.3)), paintColor(f.col, f.seed), { count: 12, speed: 3.5, up: 2, size: 0.2, life: 0.6 });
    host.game.audio.play('splat');
    host.markDirty();
  }

  stop() {
    const host = this.host;
    this.cur = null;
    if (this.fly) this.land();
    if (this.ring) this.ring.visible = false;
    host.camView = null;
    host.hud.setCinema(false);
    host.hud.setPrompt('');
    if (host.mode === 'paint') host.mode = 'walk';
    host.snapCamera?.();
  }

  update(dt) {
    if (!this.blob) return;
    this.blob.visible = !!this.fly;
    const f = this.fly;
    if (!f) return;
    f.t += dt / 0.38;
    if (f.t >= 1) { this.land(); this.blob.visible = false; return; }
    this.blob.position.lerpVectors(f.from, f.to, f.t);
    this.blob.position.y += Math.sin(f.t * Math.PI) * 1.1;
  }

  dispose() { this.tex?.dispose(); }
}

