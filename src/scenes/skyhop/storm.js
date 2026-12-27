import * as THREE from 'three';
import { COLORS, toon, basic, sharedGeo } from '../../core/palette.js';
import { markA11y } from '../../core/outline.js';
import { skyTexture } from '../../core/world.js';
import { t } from '../../core/i18n.js';

// Level 6: Stormhead. First he chases the beans from the left (touch him and you float back in a bubble, and he waits
// for you a little way behind). In his nest he turns into a fight: he hovers over you, shakes, slams down (jump over the two waves),
// and is dizzy for a moment: land on his head (a ground pound counts double). Now and then lightning strikes where a
// bright line shows first. Beaten, he becomes a small white cloud, the sky clears, and the gate opens.

const NEST = [140, 163], FLOOR = 2, HOVER = 9.6, HEAD_START = 12;
const blob = (r, mat, x, y, z) => { const m = new THREE.Mesh(sharedGeo('storm-puff', () => new THREE.SphereGeometry(1, 18, 12)), mat); m.scale.setScalar(r); m.position.set(x, y, z); return m; };

export class Storm {
  constructor(scene) {
    this.s = scene;
    this.x = -9;
    this.y = 7;
    this.state = 'wait';
    this.t = 0;
    this.waves = [];
    this.bolts = [];
    this.cycle = 0;
    this.hp = this.max = Math.min(8, 3 + scene.ents.length);
    const g = this.g = new THREE.Group();
    this.skin = toon(0x59607c).clone();
    const dark = toon(0x474d68).clone();
    this.mats = [this.skin, dark];
    g.add(blob(1.5, this.skin, 0, 1.4, 0), blob(1.1, dark, -1.5, 1.0, -0.2), blob(1.15, dark, 1.5, 1.05, -0.2), blob(0.95, this.skin, -0.8, 2.3, -0.1), blob(1.0, this.skin, 0.75, 2.35, -0.1), blob(0.7, dark, -2.3, 0.7, 0), blob(0.7, dark, 2.35, 0.75, 0));
    this.face = new THREE.Group();
    this.brows = [];
    for (const k of [-1, 1]) {
      const eye = blob(0.34, toon(0xffffff), k * 0.55, 1.6, 1.32), pup = blob(0.17, toon(COLORS.ink), k * 0.5, 1.55, 1.62);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.16, 0.12), toon(COLORS.ink));
      brow.position.set(k * 0.58, 2.02, 1.5);
      brow.rotation.z = k * 0.4;
      this.brows.push(brow);
      this.face.add(eye, pup, brow);
    }
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.08, 8, 16, Math.PI), toon(COLORS.ink));
    mouth.position.set(0, 0.72, 1.48);
    this.mouth = mouth;
    this.face.add(mouth);
    g.add(this.face);
    markA11y(g, 'enemy', [g.children[0]]);
    this.stars = new THREE.Group();
    for (let k = 0; k < 4; k++) { const st = blob(0.17, basic(0xffe27a), Math.cos(k * 1.57) * 1.5, 3.5, Math.sin(k * 1.57) * 1.5); this.stars.add(st); }
    this.stars.visible = false;
    g.add(this.stars);
    // the dark wall behind him while he chases
    this.veil = new THREE.Mesh(new THREE.PlaneGeometry(26, 34), new THREE.MeshBasicMaterial({ color: 0x23283f, transparent: true, opacity: 0.6, depthWrite: false }));
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.16), new THREE.MeshBasicMaterial({ color: 0xff5470, transparent: true, opacity: 0.8 }));
    this.shadow.visible = false;
    scene.scene.add(g, this.veil, this.shadow);
    this.draw(0);
  }

  get nest() { return this.state !== 'wait' && this.state !== 'chase'; }

  set(state, t) { this.state = state; this.t = t; }

  live() { return this.s.ents.filter((e) => e.state === 'play'); }

  update(dt) {
    const s = this.s, audio = s.game.audio;
    if (s.state === 'play' && !this.beaten) {
      const ents = this.live(), lead = s.leader();
      this.t -= dt;
      if (this.state === 'wait') { if (lead && lead.body.x > 9) { this.set('chase', 0); s.game.ui.banner(t('sky.storm'), '', 1600); audio.play('thud'); } } else if (this.state === 'chase') this.chase(dt, ents, lead);
      else this.fight(dt, ents, audio);
      this.moveWaves(dt, ents);
      this.moveBolts(dt, ents);
    }
    this.draw(dt);
  }

  chase(dt, ents, lead) {
    const s = this.s;
    // (everybody in a bubble: he waits, and whoever comes back gets a head start. Without this he gained on you with every
    // fall into a gap, passed the place where you come back, and then caught you there again and again)
    if (!lead) { this.away = true; this.y = 6 + Math.sin(s.time * 1.3) * 1.6; return; }
    if (this.away) { this.away = false; this.x = Math.min(this.x, lead.body.x - HEAD_START); }
    this.x += (4.4 + Math.min(1.2, lead.body.x / 120)) * dt;
    this.x = Math.max(this.x, lead.body.x - 15);
    this.y = 6 + Math.sin(s.time * 1.3) * 1.6;
    for (const e of ents) if (e.body.x < this.x + 1.2 && e.invuln <= 0) {
      s.bubbleUp(e);
      s.falls = (s.falls || 0) + 1;
      this.x -= 8;
      s.game.audio.play('zap');
      s.shake = 0.3;
    }
    if (Math.random() < dt * 0.5) { this.flash = 0.12; s.game.audio.play('thud'); }
    if (lead.body.x > NEST[0] + 6) {
      this.set('hover', 2.4);
      s.game.ui.banner(t('sky.nest'), t('sky.nestGoal'), 2800);
      s.game.audio.play('dizzy');
    }
  }

  fight(dt, ents, audio) {
    const s = this.s, hurt = 1 - this.hp / this.max;
    const near = ents.slice().sort((a, b) => Math.abs(a.body.x - this.x) - Math.abs(b.body.x - this.x))[0];
    const lim = (x) => THREE.MathUtils.clamp(x, NEST[0] + 3, NEST[1] - 3);
    if (this.state === 'hover') {
      if (near) this.x += THREE.MathUtils.clamp(lim(near.body.x) - this.x, -1, 1) * (5 + hurt * 3) * dt;
      this.y += (HOVER + Math.sin(s.time * 2) * 0.4 - this.y) * Math.min(1, dt * 4);
      if (this.t <= 0) {
        this.cycle++;
        if (this.cycle % 3 === 0) this.callBolts(ents);
        else { this.set('aim', 0.75 - hurt * 0.25); audio.play('whoosh'); }
      }
    } else if (this.state === 'aim') { this.y += dt * 1.5; if (this.t <= 0) this.set('slam', 9); } else if (this.state === 'slam') {
      this.y -= 30 * dt;
      if (this.y <= FLOOR) {
        this.y = FLOOR;
        this.set('dizzy', 2.5 - hurt * 0.7);
        s.shake = 0.45;
        audio.play('thud');
        for (const d of [-1, 1]) this.addWave(d);
      }
    } else if (this.state === 'dizzy') { if (this.t <= 0) this.set('hover', 1.7 - hurt * 0.7); } else if (this.state === 'hurt') { this.y += 9 * dt; if (this.t <= 0) this.set('hover', 1.4 - hurt * 0.6); }
    for (const e of ents) {
      const b = e.body;
      if (e.invuln > 0 || Math.abs(b.x - this.x) > 2.2 || b.y > this.y + 3.1 || b.y + b.h < this.y + 0.2) continue;
      if (this.state === 'dizzy' && b.vy < 0 && b.y > this.y + 1.7) this.hit(e, b.pound ? 2 : 1);
      else if (this.state === 'slam') s.knock(e, this.x); // (only the slam hurts: walking into him does not)
    }
  }

  hit(e, n) {
    const s = this.s;
    this.hp -= n;
    e.body.vy = 15; e.body.pound = 0; e.body.jumps = 0;
    e.invuln = 0.8;
    e.stomps++;
    s.game.audio.play('boing');
    s.confetti.burst(new THREE.Vector3(this.x, this.y + 3, 1), 0, { count: 26, speed: 7, colors: [0xffffff, 0xffe27a, 0x9fd0ff] });
    if (this.hp > 0) {
      this.set('hurt', 0.6);
      if (this.hp <= this.max / 2 && !this.called) { this.called = true; for (const x of [NEST[0] + 5, NEST[1] - 6]) s.addEnemy(x, 7, 'w'); }
      return;
    }
    this.beaten = true;
    this.set('done', 0);
    for (const b of this.bolts) s.scene.remove(b.m);
    for (const w of this.waves) s.scene.remove(w.m);
    this.bolts = []; this.waves = [];
    s.scene.background = skyTexture('#62c4ff', '#fff3d9');
    s.solids = s.solids.filter((q) => !q.gate);
    for (const m of s.gates) { s.puffs.burst(m.position, 0xffffff, { count: 4, size: 0.4 }); s.scene.remove(m); }
    s.game.audio.play('fanfare');
    s.game.ui.banner(t('sky.stormWon'), '', 2600);
  }

  addWave(d) {
    const m = new THREE.Group(), mat = toon(0xbfe4ff);
    for (let k = 0; k < 3; k++) m.add(blob(0.42 - k * 0.09, mat, -d * k * 0.45, 0.32 - k * 0.05, 0.3));
    this.s.scene.add(m);
    this.waves.push({ m, d, x: this.x + d * 2 });
  }

  moveWaves(dt, ents) {
    for (const w of this.waves) {
      w.x += w.d * 8.5 * dt;
      w.m.position.set(w.x, FLOOR, 0);
      w.m.scale.y = 1 + Math.sin(this.s.time * 20) * 0.15;
      for (const e of ents) if (e.invuln <= 0 && Math.abs(e.body.x - w.x) < 0.65 && e.body.y < FLOOR + 0.65) this.s.knock(e, w.x);
      if (w.x < NEST[0] - 1 || w.x > NEST[1] - 0.5) { w.done = true; this.s.scene.remove(w.m); }
    }
    this.waves = this.waves.filter((w) => !w.done);
  }

  callBolts(ents) {
    this.set('hover', 2.3);
    const xs = ents.slice(0, 2).map((e) => e.body.x);
    while (xs.length < 4) xs.push(NEST[0] + 2 + Math.random() * (NEST[1] - NEST[0] - 4));
    for (const x of xs) {
      const m = new THREE.Mesh(sharedGeo('storm-bolt', () => new THREE.BoxGeometry(1, 14, 0.2)), new THREE.MeshBasicMaterial({ color: 0xfff27a, transparent: true, opacity: 0.35 }));
      m.position.set(x, FLOOR + 7, 0.2);
      this.s.scene.add(m);
      this.bolts.push({ x, m, t: 0 });
    }
    this.s.game.audio.play('beep');
  }

  moveBolts(dt, ents) {
    for (const b of this.bolts) {
      b.t += dt;
      const on = b.t > 1;
      b.m.scale.x = on ? 0.9 + Math.sin(b.t * 90) * 0.25 : 0.07;
      b.m.material.opacity = on ? 0.95 : 0.35 + Math.sin(b.t * 25) * 0.25;
      if (on && !b.on) { b.on = true; this.flash = 0.1; this.s.game.audio.play('zap'); }
      if (on) for (const e of ents) if (e.invuln <= 0 && Math.abs(e.body.x - b.x) < 0.75) this.s.knock(e, b.x);
      if (b.t > 1.3) { b.done = true; this.s.scene.remove(b.m); }
    }
    this.bolts = this.bolts.filter((b) => !b.done);
  }

  draw(dt) {
    const s = this.s, T = s.time, g = this.g, chase = this.state === 'chase' || this.state === 'wait';
    let k = chase ? 1.75 : 1.12;
    if (this.beaten) {
      k = 0.5;
      const e = s.leader() || s.ents[0];
      this.x += (e.body.x - 2 - this.x) * Math.min(1, dt * 1.5);
      this.y += (e.body.y + 3.4 + Math.sin(T * 2) * 0.3 - this.y) * Math.min(1, dt * 1.5);
      for (const m of this.mats) m.color.lerp(_white, Math.min(1, dt * 3));
      this.mouth.rotation.z = Math.PI;
      this.brows.forEach((b, i) => { b.rotation.z = (i ? 1 : -1) * -0.25; });
    }
    this.k = (this.k ?? k) + (k - (this.k ?? k)) * Math.min(1, dt * 4);
    const sq = this.state === 'dizzy' ? 0.86 + Math.sin(T * 6) * 0.03 : this.state === 'slam' ? 1.18 : 1;
    g.scale.set(this.k * (2 - sq), this.k * sq, this.k);
    g.position.set(this.x - (chase ? 2.5 : 0) + (this.state === 'aim' ? Math.sin(T * 60) * 0.14 : 0), this.y, chase ? -0.6 : 0);
    g.rotation.y = chase ? 0.45 : 0;
    this.stars.visible = this.state === 'dizzy';
    this.stars.rotation.y = T * 4;
    this.flash = Math.max(0, (this.flash || 0) - dt);
    if (!this.beaten) this.skin.color.setHex(this.flash > 0 ? 0xffffff : this.state === 'aim' ? 0x8a5a78 : 0x59607c);
    this.veil.visible = chase;
    this.veil.position.set(this.x - 14, 8, 2.2);
    this.shadow.visible = this.state === 'aim' || this.state === 'slam';
    this.shadow.position.set(this.x, FLOOR + 0.1, 1.62);
  }
}
const _white = new THREE.Color(0xffffff);
