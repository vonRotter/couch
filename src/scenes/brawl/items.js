import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { markA11y } from '../../core/outline.js';

// Things that float down on a balloon: the squeaky hammer (three huge swings), the confetti bomb (throw it), and a heart
// (you bounce less far again). Walk into one to take it; [B] uses it.

export const KINDS = ['hammer', 'bomb', 'heart'];

const heartGeo = () => sharedGeo('brHeart', () => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.42);
  s.bezierCurveTo(-0.75, 0.1, -0.45, 0.58, 0, 0.24);
  s.bezierCurveTo(0.45, 0.58, 0.75, 0.1, 0, -0.42);
  return new THREE.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 2 }).translate(0, 0, -0.1);
});

export function makeItem(kind) {
  const g = new THREE.Group();
  const add = (geo, color, x, y, z, opts) => { const m = new THREE.Mesh(geo, toon(color, opts)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  if (kind === 'hammer') {
    add(sharedGeo('brHandle', () => new THREE.CylinderGeometry(0.08, 0.08, 1.1, 8)), 0xffd166, 0, -0.1, 0);
    const head = add(sharedGeo('brHead', () => new THREE.CylinderGeometry(0.36, 0.36, 0.85, 16)), 0xff5d73, 0, 0.55, 0);
    head.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) add(sharedGeo('brHeadEnd', () => new THREE.CylinderGeometry(0.42, 0.42, 0.16, 16)), COLORS.white, s * 0.45, 0.55, 0).rotation.z = Math.PI / 2;
  } else if (kind === 'bomb') {
    add(sharedGeo('brBomb', () => new THREE.SphereGeometry(0.42, 18, 14)), 0x3a3350, 0, 0, 0);
    add(sharedGeo('brBand', () => new THREE.TorusGeometry(0.42, 0.06, 8, 24)), 0xff7eb6, 0, 0, 0);
    add(sharedGeo('brCap', () => new THREE.CylinderGeometry(0.13, 0.15, 0.16, 10)), 0x9a94b2, 0, 0.44, 0);
    g.userData.spark = add(sharedGeo('brSpark', () => new THREE.IcosahedronGeometry(0.12, 0)), COLORS.gold, 0, 0.62, 0, { emissive: 0x995500 });
  } else add(heartGeo(), 0xff3b6b, 0, 0, 0, { emissive: 0x440011 });
  return g;
}

function makeBalloon(color) {
  const g = new THREE.Group();
  const b = new THREE.Mesh(sharedGeo('brBalloon', () => new THREE.SphereGeometry(0.55, 16, 12)), toon(color));
  b.scale.y = 1.15;
  b.position.y = 1.9;
  const str = new THREE.Mesh(sharedGeo('brString', () => new THREE.CylinderGeometry(0.02, 0.02, 0.9, 5)), toon(COLORS.ink));
  str.position.y = 0.9;
  const box = new THREE.Mesh(sharedGeo('brKnot', () => new RoundedBoxGeometry(0.2, 0.14, 0.2, 1, 0.04)), toon(color));
  box.position.y = 1.28;
  g.add(b, str, box);
  return g;
}

export class Items {
  constructor(scene) {
    this.s = scene;
    this.list = [];
    this.thrown = [];
    this.wait = 9;
    this.last = null;
  }

  drop(kind = null, x = null) {
    const s = this.s;
    const tops = s.solids.filter((o) => !o.cloud && !o.dy);
    const on = tops[Math.floor(Math.random() * tops.length)];
    if (!kind) do kind = KINDS[Math.floor(Math.random() * KINDS.length)]; while (kind === this.last);
    this.last = kind;
    const mesh = makeItem(kind), balloon = makeBalloon([0xff5d73, 0x4cc9f0, 0xffd166][KINDS.indexOf(kind)]);
    markA11y(mesh, 'item');
    const g = new THREE.Group();
    g.add(mesh, balloon);
    s.scene.add(g);
    const it = { kind, g, mesh, balloon, x: x ?? on.x + 1 + Math.random() * Math.max(0.1, on.w - 2), y: 14, landed: false, t: 14 };
    this.list.push(it);
    return it;
  }

  remove(it) {
    it.g.removeFromParent();
    this.list = this.list.filter((o) => o !== it);
  }

  take(e, it) {
    const s = this.s;
    this.remove(it);
    s.game.audio.play('star');
    s.confetti.burst(new THREE.Vector3(it.x, it.y, 0.5), 0, { count: 14, speed: 4, colors: [COLORS.gold, COLORS.white] });
    if (it.kind === 'heart') { e.damage = Math.max(0, e.damage - 50); s.pop(e, '♥'); return; }
    this.lose(e);
    e.item = it.kind;
    e.uses = it.kind === 'hammer' ? 3 : 1;
    e.itemMesh = makeItem(it.kind);
    s.scene.add(e.itemMesh);
  }

  lose(e) {
    e.itemMesh?.removeFromParent();
    e.itemMesh = null;
    e.item = null;
  }

  /** [B] with a bomb in hand: a high arc in the direction you face. */
  throwBomb(e) {
    const s = this.s, mesh = e.itemMesh;
    e.itemMesh = null;
    e.item = null;
    this.thrown.push({ mesh, by: e, x: e.body.x + e.facing * 0.7, y: e.body.y + 1.1, vx: e.facing * 11 + e.body.vx * 0.4, vy: 8, t: 2.2 });
    s.game.audio.play('whoosh');
  }

  explode(b) {
    const s = this.s, at = new THREE.Vector3(b.x, b.y, 0.4);
    b.mesh.removeFromParent();
    this.thrown = this.thrown.filter((o) => o !== b);
    s.game.audio.play('break');
    s.game.audio.play('thud');
    s.shake = 0.4;
    s.confetti.burst(at, 0, { count: 70, speed: 12, up: 3, colors: [0xff5d73, COLORS.gold, 0x4cc9f0, 0x3ddc97, 0xff7eb6, COLORS.white] });
    s.puffs.burst(at, 0xffffff, { count: 14, size: 0.8, life: 0.5, gravity: 0 });
    for (const e of s.ents) {
      if (e.state !== 'play' || e.invuln > 0 || e.safe > 0 || (e !== b.by && !s.foes(b.by, e))) continue;
      const dx = e.body.x - b.x, dy = e.body.y + 0.6 - b.y, d = Math.hypot(dx, dy);
      if (d < 2.9) s.hit(e, b.by, e === b.by ? 8 : 18, (Math.sign(dx) || 1) * 0.8, 0.8, 9, 0.12);
    }
  }

  clear() {
    for (const it of [...this.list]) this.remove(it);
    for (const b of this.thrown) b.mesh.removeFromParent();
    this.thrown = [];
    this.wait = 9;
  }

  update(dt, playing) {
    const s = this.s;
    if (playing) {
      this.wait -= dt;
      if (this.wait <= 0 && this.list.length < 2) { this.drop(); this.wait = 10 + Math.random() * 6; }
    }
    for (const it of [...this.list]) {
      const floor = Math.max(-99, ...s.solids.filter((o) => !o.cloud && it.x > o.x && it.x < o.x + o.w && o.y + o.h <= it.y + 0.3).map((o) => o.y + o.h));
      if (!it.landed) {
        it.y -= 3 * dt;
        if (it.y <= floor + 0.6) { it.y = floor + 0.6; it.landed = true; it.balloon.visible = false; s.game.audio.play('pop'); }
        if (it.y < -11) { this.remove(it); continue; }
      } else it.t -= dt;
      it.g.position.set(it.x + (it.landed ? 0 : Math.sin(s.time * 2) * 0.2), it.y + (it.landed ? Math.sin(s.time * 3) * 0.08 : 0), 0.3);
      it.mesh.rotation.y = Math.sin(s.time * 1.6) * 0.6;
      it.g.visible = it.t > 3 || Math.sin(it.t * 9) > -0.4;
      if (it.t <= 0) { this.remove(it); continue; }
      if (!playing) continue;
      const e = s.ents.find((o) => o.state === 'play' && Math.abs(o.body.x - it.x) < 0.95 && Math.abs(o.body.y + 0.6 - it.y) < 1.1);
      if (e) this.take(e, it);
    }
    for (const b of [...this.thrown]) {
      b.t -= dt;
      b.vy -= 24 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.mesh.position.set(b.x, b.y, 0.4);
      b.mesh.rotation.z -= b.vx * dt * 0.6;
      const wall = s.solids.some((o) => b.x > o.x && b.x < o.x + o.w && b.y > o.y && b.y < o.y + o.h + 0.35 && (!o.oneWay || b.vy < 0));
      const foe = s.ents.some((o) => o.state === 'play' && s.foes(b.by, o) && o.invuln <= 0 && Math.hypot(o.body.x - b.x, o.body.y + 0.6 - b.y) < 1);
      if (wall || foe || b.t <= 0) this.explode(b);
      else if (b.y < -12) { b.mesh.removeFromParent(); this.thrown = this.thrown.filter((o) => o !== b); }
    }
  }
}
