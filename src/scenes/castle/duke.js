import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { t } from '../../core/i18n.js';
import { makeDuke, makePillow, makeTargetRing, mesh, GOLD } from './props.js';
import { EMPTY, ROWS } from './tilemap.js';

// The Grumble Duke's last stand (level 7): he rolls out in the Grumpwagon, a wooden castle on wheels, and holds the
// road to his keep. It winds up (the wheels spin, dust flies) and charges at the nearest bean. Swords bounce off it,
// but it cannot stop: a wall of bean blocks in its way (or the keep's own gatehouse) makes it crash, its door flies
// open and for a few seconds it can be hit. One block is enough at first; when a third of its strength is gone it
// takes a wall two high, and at the end it charges twice in a row. Between charges he lobs pillows (with rings where
// they land) and calls two knights. When it falls apart, the gate to the keep opens.

const W = 3.4, H = 3.6;
const G = 16;

function makeWagon() {
  const g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const wood = toon(0xb5794a), dark = toon(0x7d4f38), iron = toon(0x8f8aa8), purple = toon(0x6a4fd0);
  const box = (key, w, h, d) => sharedGeo(`duke-${key}`, () => new THREE.BoxGeometry(w, h, d));
  body.add(mesh(box('body', 3.0, 2.0, 1.9), wood, 0, 1.65, 0));
  for (const x of [-1.05, 0, 1.05]) body.add(mesh(box('plank', 0.12, 2.02, 1.96), dark, x, 1.65, 0));
  body.add(mesh(box('rim', 3.3, 0.3, 2.1), purple, 0, 2.72, 0));
  for (const x of [-1.35, -0.45, 0.45, 1.35]) body.add(mesh(box('merlon', 0.5, 0.45, 2.1), purple, x, 3.05, 0));
  // a grumpy face on the side, and the ram in front
  for (const s of [-1, 1]) {
    body.add(mesh(sharedGeo('duke-eye', () => new THREE.SphereGeometry(0.27, 14, 10)), basic(0xfff3b0), s * 0.62, 2.1, 0.96));
    body.add(mesh(sharedGeo('duke-pupil', () => new THREE.SphereGeometry(0.12, 10, 8)), toon(COLORS.ink), s * 0.55, 2.06, 1.2));
    const brow = mesh(box('brow', 0.7, 0.14, 0.12), dark, s * 0.62, 2.42, 1.08);
    brow.rotation.z = s * 0.4;
    body.add(brow);
  }
  const ram = new THREE.Group();
  const log = mesh(sharedGeo('duke-ram', () => new THREE.CylinderGeometry(0.3, 0.3, 1.6, 12)), dark, 1.7, 1.15, 0.2);
  log.rotation.z = Math.PI / 2;
  ram.add(log, mesh(sharedGeo('duke-head', () => new THREE.SphereGeometry(0.46, 14, 10)), iron, 2.45, 1.15, 0.2));
  body.add(ram);
  // the door: open while it is dizzy, and that is where to hit
  const door = new THREE.Group();
  door.position.set(-0.42, 1.2, 1.0);
  const panel = mesh(box('door', 0.84, 1.1, 0.1), purple, 0.42, 0, 0.02);
  door.add(panel, mesh(sharedGeo('duke-knob', () => new THREE.SphereGeometry(0.07, 8, 6)), toon(GOLD), 0.72, 0, 0.1));
  body.add(door);
  const inside = mesh(box('inside', 0.8, 1.05, 0.04), basic(0xffe08a), 0, 1.2, 0.98);
  body.add(inside);
  const wheels = [];
  for (const x of [-1.05, 1.05]) for (const z of [-0.95, 1.0]) {
    const w = new THREE.Group();
    w.position.set(x, 0.55, z);
    const tyre = mesh(sharedGeo('duke-wheel', () => new THREE.CylinderGeometry(0.55, 0.55, 0.22, 18)), dark, 0, 0, 0);
    tyre.rotation.x = Math.PI / 2;
    w.add(tyre);
    for (let k = 0; k < 2; k++) { const sp = mesh(box('spoke', 0.9, 0.12, 0.26), iron, 0, 0, 0); sp.rotation.z = k * Math.PI / 2; w.add(sp); }
    g.add(w);
    wheels.push(w);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { g, body, ram, door, inside, wheels };
}

export class Duke {
  /** @param x0 left end of the arena @param x1 its right end (the gatehouse wall) */
  constructor(scene, { x, y, x0, x1, gate }) {
    this.scene = scene;
    this.x0 = x0; this.x1 = x1; this.y = y; this.x = x;
    this.gate = gate;
    const n = Math.max(1, scene.players.length);
    this.max = this.hp = 13 + n * 4;
    this.state = 'wait';
    this.t = 0;
    this.dir = -1;
    this.v = 0;
    this.shake = 0;
    this.open = 0;
    this.pillows = [];
    this.beaten = false;
    this.lured = 0; // charges in a row without a crash
    const M = makeWagon();
    this.m = M;
    M.g.position.set(x, y, -0.15);
    scene.scene.add(M.g);
    this.duke = makeDuke(1.6);
    this.duke.group.position.set(0, 2.75, 0);
    M.body.add(this.duke.group);
    this.stars = new THREE.Group();
    for (let k = 0; k < 4; k++) { const s = mesh(sharedGeo('duke-star', () => new THREE.OctahedronGeometry(0.2)), basic(0xffe14d), Math.cos(k * 1.57) * 1.2, 0, Math.sin(k * 1.57) * 1.2); this.stars.add(s); }
    this.stars.visible = false;
    scene.scene.add(this.stars);
    this.setFace();
  }

  /** 1, 2 or 3: how angry he is. */
  get phase() { return this.hp > this.max * 0.67 ? 1 : this.hp > this.max * 0.34 ? 2 : 3; }
  get need() { return this.phase === 1 ? 1 : 2; } // blocks high a wall must be to stop it
  get awake() { return this.state !== 'wait' && !this.beaten; }
  get box() { return { x0: this.x - W / 2, x1: this.x + W / 2, y0: this.y, y1: this.y + H }; }

  setFace() { this.m.g.scale.x = this.dir; this.duke.group.scale.x = Math.abs(this.duke.group.scale.x); }

  say(key) { this.scene.game.ui.toast(`${t('kc.speaker.duke')}: ${t(key)}`, 2600); }

  /** A bean's sword, hammer or arrow. Returns true when it touched the wagon. */
  hit(power, by) {
    if (this.beaten || this.state === 'wait') return false;
    const S = this.scene;
    if (this.state !== 'dizzy') {
      if (S.time - (this.clankAt || -9) > 0.5) { this.clankAt = S.time; S.floater(t('castle.blocked'), new THREE.Vector3(this.x, this.y + H + 0.6, 0.6), '#ffffff', 0.7); }
      S.game.audio.play('bump');
      return true;
    }
    const was = this.phase;
    this.hp = Math.max(0, this.hp - power);
    this.shake = 0.3;
    if (by && by.kind !== 'trooper') by.duke = (by.duke || 0) + 1;
    S.game.audio.play('boing');
    S.puffs.burst(new THREE.Vector3(this.x, this.y + 1.4, 1.2), 0xffe08a, { count: 7, size: 0.35, life: 0.4, speed: 4 });
    if (this.hp <= 0) { this.fall(); return true; }
    if (this.phase !== was) { // enough for now: he pulls the door shut and gets angrier
      this.t = Math.max(this.t, this.dizzyFor - 0.35);
      this.say(this.phase === 2 ? 'kc.duke.p2' : 'kc.duke.p3');
      S.shake = 0.3;
    }
    return true;
  }

  fall() {
    const S = this.scene;
    this.beaten = true;
    this.state = 'beaten';
    this.t = 0;
    this.stars.visible = false;
    for (const p of this.pillows) { S.scene.remove(p.mesh); S.scene.remove(p.ring); }
    this.pillows = [];
    S.shake = 0.6;
    S.game.audio.play('fanfare');
    S.confetti.burst(new THREE.Vector3(this.x, this.y + 2, 0.8), 0, { count: 90, speed: 11, up: 6, colors: [0xb5794a, 0x6a4fd0, GOLD, COLORS.white], life: 1.8 });
    S.puffs.burst(new THREE.Vector3(this.x, this.y + 1.5, 0.8), 0xd9b48a, { count: 30, size: 0.6, speed: 6, life: 1 });
    this.m.body.visible = false;
    for (const w of this.m.wheels) w.userData.v = [(Math.random() - 0.5) * 9, 5 + Math.random() * 4];
    S.scene.attach(this.duke.group);
    this.duke.group.position.set(this.x, this.y + 2.6, 0.2);
    this.duke.group.scale.setScalar(1.6);
    this.duke.setHappy(true);
    const g = this.gate;
    if (g && !g.open) { g.open = true; for (let r = g.r0; r <= g.r1; r++) S.map.set(g.c, r, EMPTY, -1); }
    S.later(0.8, () => this.say('kc.duke.beaten'));
  }

  update(dt, playing) {
    const S = this.scene, M = this.m;
    this.shake = Math.max(0, this.shake - dt);
    this.updatePillows(dt);
    if (this.beaten) {
      this.t += dt;
      const k = Math.min(1, this.t / 0.5);
      this.duke.group.position.y = this.y + 2.6 * (1 - k * k) + Math.abs(Math.sin(S.time * 3)) * 0.12;
      for (const w of M.wheels) { const v = w.userData.v; if (w.position.y > 0.2 || v[1] > 0) { w.position.x += v[0] * dt; w.position.y = Math.max(0.2, w.position.y + v[1] * dt); v[1] -= 20 * dt; w.rotation.z -= v[0] * dt; } else w.rotation.x += (Math.PI / 2 - w.rotation.x) * Math.min(1, dt * 6); }
      return;
    }
    const foes = S.grumbles.targets().filter((o) => o.body.x > this.x0 - 1 && o.body.x < this.x1 + 1 && o.body.y < this.y + 7);
    const heroes = foes.filter((o) => o.kind === 'hero');
    if (playing) this.think(dt, heroes, foes);
    // pose
    const spin = this.state === 'windup' ? 14 : Math.abs(this.v) / 0.55;
    for (const w of M.wheels) w.rotation.z -= spin * dt;
    const rumble = this.state === 'windup' ? 0.07 : this.state === 'charge' ? 0.04 : 0;
    M.g.position.set(this.x + Math.sin(S.time * 60) * (rumble + this.shake * 0.25), this.y, -0.15);
    M.body.position.y = Math.abs(Math.sin(S.time * (this.state === 'charge' ? 22 : 3))) * (this.state === 'charge' ? 0.12 : 0.04);
    M.body.rotation.z = this.state === 'dizzy' ? Math.sin(S.time * 5) * 0.05 : this.state === 'windup' ? -0.09 : this.state === 'charge' ? 0.07 : 0;
    this.open += ((this.state === 'dizzy' ? 1 : 0) - this.open) * Math.min(1, dt * 12);
    M.door.rotation.y = -2.1 * this.open;
    M.inside.visible = this.open > 0.1;
    this.duke.pivot.rotation.z = this.state === 'dizzy' ? Math.sin(S.time * 9) * 0.3 : Math.sin(S.time * 4) * 0.06;
    this.duke.pivot.position.y = this.state === 'lob' ? Math.abs(Math.sin(S.time * 8)) * 0.2 : 0;
    this.stars.visible = this.state === 'dizzy';
    this.stars.position.set(this.x, this.y + H + 1.1, 0);
    this.stars.rotation.y += dt * 4;
    this.setFace();
  }

  go(state) { this.state = state; this.t = 0; }

  think(dt, heroes, foes) {
    const S = this.scene;
    this.t += dt;
    const near = heroes.slice().sort((a, b) => Math.abs(a.body.x - this.x) - Math.abs(b.body.x - this.x))[0];
    if (this.state === 'wait') {
      if (near && near.body.x > this.x0 + 2) { this.go('hello'); this.say('kc.duke.hello'); S.shake = 0.4; S.game.audio.play('dizzy'); }
    } else if (this.state === 'hello') {
      if (this.t > 1.8) this.windup(near);
    } else if (this.state === 'windup') {
      if (Math.random() < dt * 20) S.puffs.burst(new THREE.Vector3(this.x - this.dir * 1.6, this.y + 0.2, 0.7), 0xe8d0a8, { count: 2, size: 0.35, speed: 2 });
      if (this.t > (this.phase === 3 ? 0.75 : 1.05)) { this.go('charge'); S.game.audio.play('dash'); this.struck = new Set(); }
    } else if (this.state === 'charge') this.charge(dt, foes);
    else if (this.state === 'skid') {
      this.v *= Math.max(0, 1 - dt * 5);
      this.move(this.v * dt);
      if (this.t > 0.7) {
        this.v = 0;
        this.lured++;
        if (this.phase === 3 && !this.twice) { this.twice = true; this.windup(near); } else { this.twice = false; if (this.lured === 2) S.game.ui.toast(t(this.need > 1 ? 'kc.duke.tip2' : 'kc.duke.tip'), 3200); this.go('lob'); this.shots = this.phase + 1; }
      }
    } else if (this.state === 'dizzy') {
      this.help(dt);
      if (this.t > this.dizzyFor) { this.go('lob'); this.shots = this.phase + 1; if (this.phase > 1) this.call(); }
    } else if (this.state === 'lob') {
      if (this.shots > 0 && this.t > 0.55) { this.t = 0; this.shots--; this.lob(foes); }
      if (this.shots <= 0 && this.t > 1.3) this.windup(near);
    }
  }

  windup(near) {
    if (near) this.dir = Math.sign(near.body.x - this.x) || this.dir;
    // nowhere to go that way: the other one
    if (this.dir > 0 && this.x > this.x1 - W / 2 - 3) this.dir = -1;
    if (this.dir < 0 && this.x < this.x0 + W / 2 + 3) this.dir = 1;
    this.go('windup');
    this.scene.game.audio.play('beep');
  }

  move(dx) { this.x = Math.min(this.x1 - W / 2, Math.max(this.x0 + W / 2, this.x + dx)); }

  /** Bean pieces stacked in one column, from the ground up. */
  wall(c) {
    let n = 0;
    for (let r = Math.floor(this.y); r < Math.floor(this.y) + 4 && r < ROWS; r++) { if (this.scene.map.at(c, r) !== EMPTY && this.scene.map.ownerAt(c, r) === 0) n++; else break; }
    return n;
  }

  charge(dt, foes) {
    const S = this.scene;
    const top = [10.5, 12, 13.5][this.phase - 1];
    this.v += (this.dir * top - this.v) * Math.min(1, dt * 4);
    const nose = this.x + this.dir * (W / 2 + 0.8);
    const c0 = Math.floor(nose);
    const c1 = Math.floor(nose + this.v * dt);
    for (const c of new Set([c0, c1])) {
      const n = this.wall(c);
      if (!n) continue;
      for (let r = Math.floor(this.y); r < Math.floor(this.y) + 4; r++) if (S.map.at(c, r) !== EMPTY && S.map.ownerAt(c, r) === 0) S.breakTile(c, r);
      if (n >= this.need) { this.crash(3.6 + (n > this.need ? 0.6 : 0)); return; }
      this.v *= 0.6;
      S.floater(t('kc.duke.more'), new THREE.Vector3(c + 0.5, this.y + 2.6, 0.7), '#ffd23f', 1.1);
    }
    this.move(this.v * dt);
    for (const o of foes) {
      if (this.struck.has(o) || Math.abs(o.body.x - this.x) > W / 2 + 0.7 || o.body.y > this.y + H - 0.6) continue;
      this.struck.add(o);
      const away = Math.sign(o.body.x - this.x) || this.dir;
      if (o.kind === 'hero') { S.hitHero(o, null, { dir: away, big: false }); o.body.vy = Math.max(o.body.vy, 11); } else S.troopers.knock(o, away, 9, 0.9);
    }
    if (this.dir > 0 && this.x >= this.x1 - W / 2 - 0.05) this.crash(2.4); // his own gatehouse stops him too
    else if (this.dir < 0 && this.x <= this.x0 + W / 2 + 0.05) this.go('skid');
    else if (this.t > 2.4) this.go('skid');
  }

  crash(time) {
    const S = this.scene;
    this.v = 0;
    this.lured = 0;
    this.twice = false;
    this.dizzyFor = time;
    this.go('dizzy');
    this.shake = 0.5;
    S.shake = 0.5;
    S.game.audio.play('splat');
    S.game.audio.play('dizzy');
    S.floater(t('kc.duke.now'), new THREE.Vector3(this.x, this.y + H + 1.9, 0.7), '#ffd23f', 1.6);
    S.puffs.burst(new THREE.Vector3(this.x + this.dir * 2.2, this.y + 1, 0.8), 0xe8d0a8, { count: 22, size: 0.5, speed: 6 });
  }

  /** Troopers close by join in while it is dizzy. */
  help(dt) {
    this.helpT = (this.helpT || 0) - dt;
    if (this.helpT > 0) return;
    this.helpT = 0.6;
    const S = this.scene;
    for (const tr of S.troopers.list) {
      if (!S.troopers.active(tr) || tr.state === 'dizzy' || Math.abs(tr.body.x - this.x) > W / 2 + 2 || Math.abs(tr.body.y - this.y) > 2) continue;
      tr.swingT = 0.2;
      this.hit(0.35, tr);
      if (this.beaten) return;
    }
  }

  call() {
    const S = this.scene;
    const alive = S.grumbles.list.filter((g) => g.dukes && g.state === 'play').length;
    if (alive >= 2) return;
    for (const s of [-1, 1]) {
      const g = S.grumbles.add('knight', Math.floor(Math.min(this.x1 - 2, Math.max(this.x0 + 2, this.x + s * 2.2))), Math.floor(this.y));
      if (g) { g.dukes = true; g.sally = true; }
    }
    this.say('kc.duke.call');
  }

  lob(foes) {
    const S = this.scene;
    const pool = foes.filter((o) => Math.abs(o.body.x - this.x) > 2);
    const o = pool[Math.floor(Math.random() * pool.length)];
    const tx = Math.min(this.x1 - 0.5, Math.max(this.x0, o ? o.body.x + o.body.vx * 0.8 + (Math.random() - 0.5) * 2 : this.x0 + Math.random() * (this.x1 - this.x0)));
    let ty = S.map.landing(Math.floor(tx), Math.min(S.map.rows - 1, Math.floor((o ? o.body.y : this.y) + 3)));
    if (ty < 0) ty = this.y;
    const sx = this.x, sy = this.y + H + 1, T = 1.35, vx = (tx - sx) / T, vy = (ty - sy + 0.5 * G * T * T) / T;
    const m = makePillow(), ring = makeTargetRing();
    ring.position.set(tx, ty + 0.06, 0.3);
    S.scene.add(m, ring);
    this.pillows.push({ x: sx, y: sy, vx, vy, mesh: m, ring, tx, ty, t: 0 });
    S.game.audio.play('whoosh');
  }

  updatePillows(dt) {
    const S = this.scene;
    for (const p of this.pillows) {
      p.t += dt;
      p.vy -= G * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.mesh.position.set(p.x, p.y, 0.4);
      p.mesh.rotation.z += dt * 7;
      p.ring.scale.setScalar(1 + Math.sin(S.time * 14) * 0.15);
      if ((p.vy < 0 && p.y <= p.ty + 0.2) || p.t > 4) S.siege.poof(p);
    }
    this.pillows = this.pillows.filter((p) => !p.done);
  }
}
