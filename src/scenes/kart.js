import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MiniGame } from '../core/minigame.js';
import { splitCells, placeHud } from '../core/splitscreen.js';
import { cellHint } from '../core/hints.js';
import { t } from '../core/i18n.js';
import { Character } from '../core/character.js';
import { COLORS, PLAYER_COLORS, toon, sharedGeo } from '../core/palette.js';
import { addLights } from '../core/world.js';
import { esc } from '../core/ui.js';
import { Tracks, HW, WALL, N } from './kart/tracks.js';
import { KartCup } from './kart/cup.js';
import { blinkOn } from '../core/assist.js';

const MAX_SPEED = 23;
const FINISH_WAIT = 15;
const ITEMS = {
  boost: { css: '#ffc93c' },
  banana: { css: '#ffe14d' },
  bubble: { css: '#4cc9f0' },
  shield: { css: '#3ddc97' },
  horn: { css: '#ff8c42' },
};
const ord = (i) => t(`ord.${i}`);

export class KartScene extends MiniGame {
  constructor(game, opts) {
    super(game, opts);
    this.lights = addLights(this.scene, { size: 100, dir: new THREE.Vector3(-0.5, 1, 0.35) });
    this.lights.sun.shadow.mapSize.set(4096, 4096);
    this.bananas = [];
    this.shots = [];
    this.laps = opts.laps || 3;
    this.choice = 'cup';
    this.list = [0, 1, 2];
    this.leg = 0;
    this.loadTrack(0);
    this.karts = this.players.map((p, i) => this.makeKart(p, i));
    this.addRivals();
    this.lineUp();
    this.overview = new THREE.PerspectiveCamera(50, 1, 1, 600);
    this.overview.position.set(0, 190, 60);
    this.overview.lookAt(0, 0, 10);

    game.audio.playMusic('platformer');
    const go = () => this.intro(t('game.kart'), t('kart.intro'));
    if (opts.track !== undefined) { this.setCup(opts.track); go(); } else this.voteTrack(go);
  }

  retryOptions() {
    return { key: this.key, laps: this.laps, track: this.choice };
  }

  onLanguage() {
    this.picker?.render();
  }

  // ---------- karts ----------

  makeKart(p, i, ch = new Character(p.color, { hat: p.hat, animal: p.animal })) {
    const group = new THREE.Group();
    const body = new THREE.Mesh(sharedGeo('kBody', () => new RoundedBoxGeometry(1.7, 0.55, 2.6, 3, 0.22)), toon(p.color));
    body.position.y = 0.55;
    body.castShadow = true;
    const nose = new THREE.Mesh(sharedGeo('kNose', () => new RoundedBoxGeometry(1.5, 0.35, 0.6, 2, 0.15)), toon(COLORS.white));
    nose.position.set(0, 0.5, 1.4);
    const seat = new THREE.Mesh(sharedGeo('kSeat', () => new RoundedBoxGeometry(0.9, 0.32, 0.25, 2, 0.1)), toon(COLORS.ink));
    seat.position.set(0, 0.95, -0.8);
    const spoiler = new THREE.Mesh(sharedGeo('kSpoiler', () => new RoundedBoxGeometry(1.8, 0.1, 0.4, 2, 0.04)), toon(p.color));
    spoiler.position.set(0, 0.98, -1.3);
    group.add(body, nose, seat, spoiler);
    const wheels = [];
    for (const [x, z] of [[-0.9, 0.85], [0.9, 0.85], [-0.9, -0.85], [0.9, -0.85]]) {
      const w = new THREE.Mesh(sharedGeo('kWheel', () => new THREE.CylinderGeometry(0.36, 0.36, 0.34, 14)), toon(COLORS.ink));
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.36, z);
      w.castShadow = true;
      const hub = new THREE.Mesh(sharedGeo('kHub', () => new THREE.CylinderGeometry(0.14, 0.14, 0.36, 8)), toon(COLORS.gold));
      w.add(hub);
      group.add(w);
      wheels.push(w);
    }
    ch.group.scale.setScalar(p.bot ? 1.05 : 0.66);
    ch.group.position.set(0, 0.72, -0.2);
    for (const x of [-0.45, 0.45]) { const pipe = new THREE.Mesh(sharedGeo('kPipe', () => new THREE.CylinderGeometry(0.13, 0.16, 0.7, 10).rotateX(Math.PI / 2 - 0.25)), toon(0xb8bccd)); pipe.position.set(x, 0.62, -1.5); group.add(pipe); }
    group.add(ch.group);
    const bubble = new THREE.Mesh(sharedGeo('kBubble', () => new THREE.SphereGeometry(1.8, 22, 16)), toon(0xbfe9ff, { transparent: true, opacity: 0.4 }));
    bubble.position.y = 1;
    bubble.visible = false;
    group.add(bubble);
    this.scene.add(group);

    const shield = new THREE.Mesh(sharedGeo('kShield', () => new THREE.IcosahedronGeometry(2, 1)), new THREE.MeshBasicMaterial({ color: 0x7dffc8, wireframe: true, transparent: true, opacity: 0.75 }));
    shield.position.y = 0.9;
    shield.visible = false;
    group.add(shield);
    group.rotation.order = 'YXZ';
    const cam = p.bot ? null : new THREE.PerspectiveCamera(62, 1, 0.3, 600), hud = p.bot ? null : this.game.ui.label('kart-hud');
    hud?.style.setProperty('--c', p.css);
    return { p, group, body, wheels, ch, bubble, shield, cam, hud, hudCache: '', points: 0, places: [], camPos: new THREE.Vector3(), camLook: new THREE.Vector3() }; // (lineUp sets the rest)
  }

  snapCamera(k) {
    const f = new THREE.Vector3(Math.sin(k.heading), 0, Math.cos(k.heading));
    k.camPos.set(k.x, k.abs + 3.6, k.z).addScaledVector(f, -8);
    k.camLook.set(k.x, k.abs + 1, k.z).addScaledVector(f, 4);
  }

  nearest(k) {
    let best = k.idx, bestD = Infinity;
    for (let o = -40; o <= 40; o++) {
      const i = (k.idx + o + N) % N;
      const p = this.pts[i];
      const d = (p.x - k.x) ** 2 + (p.z - k.z) ** 2;
      if (d < bestD) { bestD = d; best = i; }
    }
    return { i: best, d: Math.sqrt(bestD) };
  }

  progress(k) {
    return k.lap * N + k.idx;
  }

  rollItem(k) {
    const behind = k.place / Math.max(1, this.karts.length - 1), r = Math.random(); // in front: peels and shields; at the back: speed
    const odds = [['boost', 0.1 + behind * 0.42], ['bubble', 0.1 + behind * 0.18], ['horn', 0.16], ['shield', 0.27 - behind * 0.12], ['banana', 1]];
    let sum = 0;
    return odds.find(([, p]) => r < (sum += p))[0];
  }

  /** A short word in this player's own window. */
  tell(k, key) { k.msg = key; k.msgT = this.time + 1.1; }

  /** Something hits a kart. A shield takes it, and nobody is hit twice in a row. */
  hit(k, how, sec) {
    if (k.immuneT > 0 || k.bubbleT > 0 || k.fallT > 0) return false;
    if (k.shieldT > 0) {
      k.shieldT = 0;
      k.immuneT = 1;
      this.game.audio.play('trap');
      if (!k.p.bot) this.tell(k, 'kc.blocked');
      return false;
    }
    if (how === 'bubble') k.bubbleT = sec; else k.spinT = sec;
    k.immuneT = sec + 1.4;
    k.drift = 0;
    k.boostT = 0;
    this.game.audio.play(how === 'bubble' ? 'trap' : 'dizzy');
    return true;
  }

  useItem(k) {
    const f = new THREE.Vector3(Math.sin(k.heading), 0, Math.cos(k.heading));
    if (k.item === 'boost') {
      k.boostT = 1.5;
      this.game.audio.play('whoosh');
    } else if (k.item === 'banana') {
      const mesh = new THREE.Group();
      const peel = new THREE.Mesh(sharedGeo('peel', () => new THREE.TorusGeometry(0.45, 0.16, 8, 14, Math.PI * 1.1)), toon(0xffe14d));
      peel.rotation.x = -Math.PI / 2;
      peel.position.y = 0.2;
      const tip = new THREE.Mesh(sharedGeo('peelTip', () => new THREE.SphereGeometry(0.12, 8, 6)), toon(0x8a6a44));
      tip.position.set(0.45, 0.25, 0);
      mesh.add(peel, tip);
      const x = k.x - f.x * 2.6, z = k.z - f.z * 2.6;
      const i = this.nearest({ x, z, idx: k.idx }).i, y = this.groundAt(i, x, z);
      mesh.position.set(x, y, z);
      this.scene.add(mesh);
      this.bananas.push({ mesh, x, z, y, owner: k, t: 0 });
      this.game.audio.play('select');
    } else if (k.item === 'bubble') {
      const mesh = new THREE.Mesh(sharedGeo('kShot', () => new THREE.SphereGeometry(0.75, 16, 12)), toon(0xbfe9ff, { transparent: true, opacity: 0.6 }));
      this.scene.add(mesh);
      this.shots.push({ mesh, x: k.x + f.x * 2.5, z: k.z + f.z * 2.5, idx: k.idx, owner: k, t: 0, heading: k.heading });
      this.game.audio.play('bubble');
    } else if (k.item === 'shield') {
      k.shieldT = 9;
      this.game.audio.play('go');
    } else if (k.item === 'horn') { // pushes everybody near away, and clears peels and bubbles
      this.game.audio.play('beep');
      this.confetti.burst(new THREE.Vector3(k.x, k.abs + 1.2, k.z), 0xff8c42, { count: 26, speed: 11, up: 2, size: 0.3 });
      for (const o of this.karts) if (o !== k && Math.hypot(o.x - k.x, o.z - k.z) < 9 && Math.abs(o.abs - k.abs) < 3) this.hit(o, 'spin', 0.7);
      this.bananas = this.bananas.filter((b) => { const near = Math.hypot(b.x - k.x, b.z - k.z) < 9; if (near) this.scene.remove(b.mesh); return !near; });
      for (const q of this.shots) if (q.owner !== k && Math.hypot(q.x - k.x, q.z - k.z) < 12) q.t = 99;
    }
    k.item = null;
  }

  updateKart(k, dt) {
    const inp = (k.p.bot ? this.state === 'play' && !k.finished && this.rivalInput(k, dt) : this.input(k.p)) || { x: 0, y: 0, a: false, b: false, aPressed: false, bPressed: false };
    const racing = this.state === 'play';
    k.boostT -= dt; k.spinT -= dt; k.bubbleT -= dt; k.immuneT -= dt; k.bumpCd -= dt; k.shieldT -= dt; k.padT -= dt;
    if (k.fallT > 0) { this.updateFall(k, dt); return; }
    if (k.rollT > 0) {
      k.rollT -= dt;
      if (k.rollT <= 0) { k.item = k.pendingItem; if (!k.p.bot) this.game.audio.play('coin'); }
    }

    let steer = racing && !k.finished ? inp.x : 0;
    if (k.finished) steer = this.autoSteer(k);
    const n = this.karts.length;
    const rubber = k.p.bot ? 0.9 + k.skill * 0.105 : 1 + (k.place / Math.max(1, n - 1)) * 0.05; // (whoever is behind gets a little; the rivals never do)
    let max = MAX_SPEED * rubber * (k.onTrack || !k.grounded ? 1 : 0.55) * (1 - THREE.MathUtils.clamp(k.slope, -0.3, 0.3) * 0.55);
    if (k.boostT > 0) max *= 1.5;
    if (k.finished) max *= 0.6;

    if (k.bubbleT > 0) {
      k.speed *= Math.max(0, 1 - 4 * dt);
      k.lift = THREE.MathUtils.lerp(k.lift, 1.6, Math.min(1, dt * 6));
      k.bubble.visible = true;
    } else if (k.spinT > 0) {
      k.speed *= Math.max(0, 1 - 2.5 * dt);
      k.heading += 11 * dt;
      k.bubble.visible = false;
    } else {
      k.bubble.visible = false;
      const braking = racing && inp.y < -0.6 && !k.finished;
      if (!racing && !k.finished) {
        k.speed = 0;
      } else if (braking) {
        k.speed = Math.max(-7, k.speed - 30 * dt);
      } else if (k.speed < max) {
        k.speed = Math.min(max, k.speed + (k.boostT > 0 ? 40 : 15) * dt);
      } else {
        k.speed = Math.max(max, k.speed - 20 * dt);
      }

      // Hop into a drift: hold A while steering; let go after a while for a mini boost.
      if (racing && !k.finished) {
        if (inp.aPressed && this.raceTime < 0.45 && !k.zoomed) { // right on "go"
          k.zoomed = true;
          k.speed = 14;
          k.boostT = 1;
          this.game.audio.play('whoosh');
          if (!k.p.bot) this.tell(k, 'kc.start');
        } else if (inp.aPressed && k.trickOk && !k.trick) { // in the air off a ramp
          k.trick = 0.01;
          k.tricked = true;
          this.game.audio.play('doubleJump');
        } else if (inp.aPressed && k.grounded) {
          k.vy = 5 + Math.max(0, k.vy);
          k.grounded = false;
          if (!k.p.bot) this.game.audio.play('jump');
          if (Math.abs(inp.x) > 0.3 && k.speed > 10) { k.drift = Math.sign(inp.x); k.driftT = 0; }
        }
        if (k.drift && (!inp.a || k.speed < 8)) {
          if (k.driftT > 0.8) {
            k.drifted = true;
            k.boostT = Math.max(k.boostT, k.driftT > 1.6 ? 1.2 : 0.7);
            if (!k.p.bot) this.game.audio.play('whoosh');
          }
          k.drift = 0;
        }
        if (k.drift) k.driftT += dt;
        k.turnT = Math.abs(inp.x) > 0.5 && k.speed > 10 ? (k.turnT || 0) + dt : 0;
        if (k.turnT > 0.5) k.bendT = this.time + 1.5;
        if (inp.bPressed && k.item) { k.used = true; this.useItem(k); }
      }
      const grip = THREE.MathUtils.clamp(Math.abs(k.speed) / 9, 0, 1) * Math.sign(k.speed || 1);
      const turn = k.drift ? (k.drift * 1.05 + steer * 0.75) * 1.9 : steer * 2.1;
      k.heading -= turn * grip * dt;
    }

    const fx = Math.sin(k.heading), fz = Math.cos(k.heading);
    k.x += fx * k.speed * dt;
    k.z += fz * k.speed * dt;

    // Stay near the track: soft walls, never stuck.
    const prevIdx = k.idx;
    const near = this.nearest(k);
    k.idx = near.i;
    k.onTrack = near.d < HW + 0.8;
    if (near.d > WALL && this.railAt(near.i)) {
      const p = this.pts[near.i];
      const dx = k.x - p.x, dz = k.z - p.z;
      const off = near.d; near.d = WALL;
      k.x = p.x + (dx / off) * WALL;
      k.z = p.z + (dz / off) * WALL;
      k.speed *= Math.max(0, 1 - 2 * dt);
      // Turn the kart back along the track so nobody stays pinned against the edge.
      const t = this.tan[near.i];
      const along = Math.atan2(t.x, t.z);
      let dh = along - k.heading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      if (Math.abs(dh) < Math.PI * 0.75) k.heading += dh * Math.min(1, dt * 3);
      if (k.bumpCd <= 0) { if (!k.p.bot) this.game.audio.play('bump'); k.bumpCd = 0.6; }
    }
    if (this.updateHeight(k, near.i, dt)) return;

    // Laps.
    if (prevIdx > N * 0.85 && k.idx < N * 0.15) {
      if (k.halfway) {
        k.halfway = false;
        k.lap++;
        if (k.lap > this.laps && !k.finished) this.finishKart(k);
        else if (k.lap === this.laps && !k.p.bot) this.game.ui.toast(t('kart.final', { name: k.p.name }));
      }
    }
    if (prevIdx < N * 0.15 && k.idx > N * 0.85 && !k.finished) {
      // Drove backwards over the line: undo that lap.
      k.lap = Math.max(0, k.lap - 1);
      k.halfway = true;
    }
    if (k.idx > N * 0.45 && k.idx < N * 0.6) k.halfway = true;

    // Visuals.
    if (k.bubbleT <= 0) k.lift *= Math.max(0, 1 - dt * 9);
    if (k.trick) k.trick += dt;
    const flip = k.trick ? Math.min(1, k.trick / 0.45) * Math.PI * 2 : 0;
    k.group.position.set(k.x, k.abs + k.lift, k.z);
    k.group.rotation.y = k.heading + flip;
    k.pitch = THREE.MathUtils.lerp(k.pitch, k.grounded ? -Math.atan(k.slope) : THREE.MathUtils.clamp(-k.vy * 0.03, -0.35, 0.35), Math.min(1, dt * 10));
    k.group.rotation.x = k.pitch;
    k.shield.visible = k.shieldT > 0 && (k.shieldT > 1.5 || blinkOn(this.time, 3));
    k.shield.rotation.y += dt * 1.5;
    k.steerVis = THREE.MathUtils.lerp(k.steerVis, steer + k.drift * 0.6, Math.min(1, dt * 8));
    k.group.rotation.z = k.steerVis * 0.08;
    k.wheels[0].rotation.y = k.wheels[1].rotation.y = -steer * 0.4;
    for (const w of k.wheels) w.rotation.x += (k.speed * dt) / 0.36;
    k.ch.update(dt, { moving: 0, grounded: true });
    k.ch.group.rotation.y = 0;
    if (k.drift && k.driftT > 0.8 && Math.random() < 0.6) {
      const col = k.driftT > 1.6 ? 0xff8c42 : 0x4cc9f0;
      for (const sd of [-1, 1]) {
        const wx = k.x - fx * 1 + Math.cos(k.heading) * sd * 0.9, wz = k.z - fz * 1 - Math.sin(k.heading) * sd * 0.9;
        this.confetti.burst(new THREE.Vector3(wx, k.abs + 0.3, wz), col, { count: 1, speed: 2, up: 2, size: 0.15, life: 0.3 });
      }
    }
    if (k.boostT > 0 && Math.random() < 0.7) {
      this.puffs.burst(new THREE.Vector3(k.x - fx * 1.6, k.abs + 0.6, k.z - fz * 1.6), 0xffffff, { count: 1, speed: 1, up: 0.5, size: 0.4, life: 0.4, gravity: 0 });
    }

    if (!k.cam) return;
    // Camera keeps its own heading so spins don't make anyone dizzy.
    if (k.spinT <= 0) {
      let d = k.heading - k.camH;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      k.camH += d * Math.min(1, dt * 5);
    }
    const cf = new THREE.Vector3(Math.sin(k.camH), 0, Math.cos(k.camH));
    const want = new THREE.Vector3(k.x, k.abs + 3.6, k.z).addScaledVector(cf, -8);
    k.camPos.lerp(want, Math.min(1, dt * 8));
    k.camLook.lerp(new THREE.Vector3(k.x, k.abs + 1.2, k.z).addScaledVector(cf, 4), Math.min(1, dt * 10));
    k.cam.position.copy(k.camPos);
    k.cam.lookAt(k.camLook);
    k.cam.fov = THREE.MathUtils.lerp(k.cam.fov, k.boostT > 0 ? 72 : 62, Math.min(1, dt * 4));
  }

  /** Up and down hills, off the ramps, and off the road. True if the kart fell. */
  updateHeight(k, i, dt) {
    const g = this.groundAt(i, k.x, k.z), falls = k.abs - g;
    if (k.grounded && falls < 0.7) { // stick to the road
      const vg = THREE.MathUtils.clamp((g - k.abs) / dt, -12, 9);
      k.slope = THREE.MathUtils.lerp(k.slope, THREE.MathUtils.clamp((vg / Math.max(4, k.speed)), -0.5, 0.5), Math.min(1, dt * 12));
      k.vy = k.speed > 3 ? THREE.MathUtils.lerp(k.vy, vg, Math.min(1, dt * 14)) : 0;
      k.abs = g;
      if (k.onTrack) k.safeIdx = i;
    } else {
      if (k.grounded) { // off a ramp
        k.grounded = false;
        k.trickOk = k.vy > 2.5;
        if (k.trickOk && !k.p.bot) this.game.audio.play('jump');
      }
      k.vy -= 22 * dt;
      k.abs += k.vy * dt;
      if (k.vy < 0 && k.abs <= g && g - k.abs < 2) {
        k.abs = g;
        k.grounded = true;
        k.vy = 0;
        if (k.trick) {
          k.boostT = Math.max(k.boostT, 0.9);
          this.confetti.burst(new THREE.Vector3(k.x, k.abs + 0.5, k.z), 0, { count: 18, speed: 6, colors: PLAYER_COLORS.map((c) => c.hex) });
          if (!k.p.bot) { this.game.audio.play('star'); this.tell(k, 'kc.trick'); }
        }
        k.trick = 0;
        k.trickOk = false;
      }
    }
    k.y = Math.max(0, k.abs - g);
    if (k.abs > this.pts[i].y - 9) return false;
    k.fallT = 1.7;
    k.drift = k.trick = 0;
    k.trickOk = false;
    if (!k.p.bot) { this.game.audio.play('bubble'); this.tell(k, 'kc.fell'); }
    return true;
  }

  /** Floats back to the road in a bubble, past the gap if that was the trouble. */
  updateFall(k, dt) {
    k.fallT -= dt;
    let i = k.safeIdx;
    const gap = this.track.gaps.find(([a, b]) => i / N > a - 0.02 && i / N < b);
    if (gap) i = Math.ceil(gap[1] * N) + 4;
    const p = this.pts[i], f = Math.min(1, dt * 5);
    k.x += (p.x - k.x) * f;
    k.z += (p.z - k.z) * f;
    k.abs += (p.y + Math.max(0, k.fallT - 0.2) * 3 - k.abs) * f;
    k.heading = k.camH = Math.atan2(this.tan[i].x, this.tan[i].z);
    k.idx = this.nearest(k).i;
    k.speed = k.vy = k.slope = k.pitch = 0;
    k.bubble.visible = k.fallT > 0;
    k.group.position.set(k.x, k.abs, k.z);
    k.group.rotation.set(0, k.heading, 0);
    if (k.fallT <= 0) { Object.assign(k, { idx: i, x: p.x, z: p.z, abs: p.y, grounded: true, immuneT: 1.5, speed: 8 }); }
    if (!k.cam) return;
    const c = new THREE.Vector3(Math.sin(k.camH), 0, Math.cos(k.camH));
    k.camPos.lerp(new THREE.Vector3(k.x, k.abs + 3.6, k.z).addScaledVector(c, -8), Math.min(1, dt * 5));
    k.camLook.lerp(new THREE.Vector3(k.x, k.abs + 1.2, k.z).addScaledVector(c, 4), Math.min(1, dt * 6));
    k.cam.position.copy(k.camPos);
    k.cam.lookAt(k.camLook);
  }

  autoSteer(k) {
    const t = this.pts[(k.idx + 14) % N];
    const want = Math.atan2(t.x - k.x, t.z - k.z);
    let d = want - k.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return THREE.MathUtils.clamp(-d * 2, -1, 1);
  }

  finishKart(k) {
    k.finished = true;
    k.finishTime = this.raceTime;
    this.finishOrder.push(k);
    k.drift = 0;
    this.game.audio.play(k.p.bot ? 'beep' : 'star');
    this.confetti.burst(new THREE.Vector3(k.x, k.abs + 2, k.z), 0, { count: 40, speed: 8, colors: PLAYER_COLORS.map((c) => c.hex) });
    if (this.finishOrder.length === 1) this.game.ui.toast(t('kart.winsRace', { name: k.p.name }), 2400);
    if (!k.p.bot && this.finishTimer === null) this.finishTimer = FINISH_WAIT; // (a rival over the line hurries nobody)
    if (this.karts.every((x) => x.finished || x.p.bot)) this.later(2, () => this.end());
  }

  updateObjects(dt) {
    for (const b of this.boxes) {
      b.mesh.rotation.y += dt * 1.5;
      b.mesh.rotation.x = Math.sin(this.time + b.phase) * 0.3;
      b.mesh.position.y = b.y + Math.sin(this.time * 2 + b.phase) * 0.15;
      b.mat.color.setHSL((this.time * 0.3 + b.phase) % 1, 0.8, 0.7);
      if (b.t > 0) {
        b.t -= dt;
        b.mesh.visible = b.t <= 0;
        if (b.t <= 0) b.mesh.scale.setScalar(0.1);
        continue;
      }
      b.mesh.scale.lerp(new THREE.Vector3(1, 1, 1), Math.min(1, dt * 5));
      for (const k of this.karts) {
        if (Math.hypot(k.x - b.x, k.z - b.z) < 1.8 && Math.abs(k.abs + 1 - b.y) < 2.5) {
          b.t = 3;
          b.mesh.visible = false;
          this.confetti.burst(new THREE.Vector3(b.x, b.y, b.z), 0, { count: 14, speed: 5, colors: PLAYER_COLORS.map((c) => c.hex) });
          if (!k.item && k.rollT <= 0) {
            k.pendingItem = this.rollItem(k);
            k.rollT = 0.7;
            if (!k.p.bot) this.game.audio.play('select');
          }
          break;
        }
      }
    }
    for (const bn of this.bananas) {
      bn.t += dt;
      for (const k of this.karts) {
        if ((k === bn.owner && bn.t < 0.6) || k.bubbleT > 0 || k.fallT > 0 || k.abs > bn.y + 0.8 || k.abs < bn.y - 2) continue;
        if (Math.hypot(k.x - bn.x, k.z - bn.z) < 1.4) {
          this.hit(k, 'spin', 0.9);
          bn.dead = true;
          this.scene.remove(bn.mesh);
          break;
        }
      }
    }
    this.bananas = this.bananas.filter((b) => !b.dead);
    for (const s of this.shots) {
      s.t += dt;
      // Follow the track and home in on the closest kart ahead.
      let target = this.pts[(s.idx + 10) % N];
      for (const k of this.karts) {
        if (k === s.owner || k.bubbleT > 0 || Math.abs(k.abs - this.pts[s.idx].y) > 4) continue;
        const dx = k.x - s.x, dz = k.z - s.z;
        const d = Math.hypot(dx, dz);
        if (d < 22 && dx * Math.sin(s.heading) + dz * Math.cos(s.heading) > 0) { target = { x: k.x, z: k.z }; break; }
      }
      const want = Math.atan2(target.x - s.x, target.z - s.z);
      let dh = want - s.heading;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      s.heading += THREE.MathUtils.clamp(dh, -4 * dt, 4 * dt);
      s.x += Math.sin(s.heading) * 34 * dt;
      s.z += Math.cos(s.heading) * 34 * dt;
      const near = this.nearest(s);
      s.idx = near.i;
      const sy = this.pts[s.idx].y;
      s.mesh.position.set(s.x, sy + 1, s.z);
      for (const k of this.karts) {
        if (k === s.owner || k.bubbleT > 0 || Math.abs(k.abs - sy) > 2.5) continue;
        if (Math.hypot(k.x - s.x, k.z - s.z) < 1.8) {
          this.hit(k, 'bubble', 1.3);
          s.t = 99;
          break;
        }
      }
      if (s.t > 4) {
        s.dead = true;
        this.scene.remove(s.mesh);
        this.puffs.burst(new THREE.Vector3(s.x, sy + 1, s.z), 0xffffff, { count: 8, size: 0.4 });
      }
    }
    this.shots = this.shots.filter((s) => !s.dead);

    // Boost pads, and what crosses the road.
    for (const k of this.karts) {
      if (k.fallT > 0) continue;
      if (k.padT <= 0 && k.y < 0.6 && this.pads.some((p) => Math.hypot(k.x - p.x, k.z - p.z) < 2.3 && Math.abs(k.abs - p.y) < 2)) { k.padT = 1; k.boostT = Math.max(k.boostT, 0.9); if (!k.p.bot) this.game.audio.play('zap'); }
      for (const c of this.crossers) {
        if (k.abs > c.y + 2.4 || k.abs < c.y - 2 || Math.hypot(k.x - c.x, k.z - c.z) > (c.kind === 'boulder' ? 2.6 : 2.1)) continue;
        if (c.kind !== 'sheep') this.hit(k, 'spin', 0.9);
        else if (k.bumpCd <= 0) { k.speed *= 0.35; k.boostT = 0; k.bumpCd = 0.7; if (!k.p.bot) this.game.audio.play('boing'); this.puffs.burst(new THREE.Vector3(c.x, c.y + 1.2, c.z), 0xffffff, { count: 8, size: 0.4 }); }
      }
    }

    // Karts bump each other.
    for (let i = 0; i < this.karts.length; i++) {
      for (let j = i + 1; j < this.karts.length; j++) {
        const a = this.karts[i], b = this.karts[j];
        const dx = b.x - a.x, dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.9 && d > 1e-3 && Math.abs(a.abs - b.abs) < 1.5 && a.fallT <= 0 && b.fallT <= 0) {
          const push = (1.9 - d) / 2;
          a.x -= (dx / d) * push; a.z -= (dz / d) * push;
          b.x += (dx / d) * push; b.z += (dz / d) * push;
          if (a.bumpCd <= 0) { if (!a.p.bot || !b.p.bot) this.game.audio.play('bump'); a.bumpCd = b.bumpCd = 0.4; }
        }
      }
    }
  }

  updatePlaces() {
    const order = [...this.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return this.progress(b) - this.progress(a);
    });
    order.forEach((k, i) => { k.place = i; });
  }

  render(renderer) {
    const H = window.innerHeight;
    const cells = splitCells(this.players.length);
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.setScissorTest(true);
    cells.forEach((cell, i) => {
      const k = i < this.players.length ? this.karts[i] : null; // (the players come first)
      const cam = k ? k.cam : this.overview;
      cam.aspect = cell.w / cell.h;
      cam.updateProjectionMatrix();
      renderer.setViewport(cell.x, H - cell.y - cell.h, cell.w, cell.h);
      renderer.setScissor(cell.x, H - cell.y - cell.h, cell.w, cell.h);
      renderer.render(this.scene, cam);
    });
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, window.innerWidth, H);
  }

  /** What somebody new to it can do right now: use what they picked up, a trick in the air, or a drift in the bend. */
  hintFor(k) {
    if (this.state !== 'play' || k.finished || (k.msg && this.time < k.msgT)) return null;
    if (k.trickOk && !k.trick && !k.tricked) return 'kc.h.trick';
    if (k.item && k.rollT <= 0 && !k.used) return 'kc.h.item';
    return !k.drifted && this.time < (k.bendT || 0) ? 'kc.h.drift' : null;
  }

  updateHud() {
    const cells = splitCells(this.players.length);
    this.karts.forEach((k, i) => {
      if (!k.hud) return;
      const lap = Math.min(this.laps, Math.max(1, k.lap));
      const item = k.rollT > 0 ? '<div class="kart-item rolling">?</div>' : k.item ? `<div class="kart-item" style="--ic:${ITEMS[k.item].css}">${t(`kart.item.${k.item}`)}</div>` : '<div class="kart-item empty"></div>';
      const status = k.finished ? `<div class="kart-done">${t('kart.finished', { ord: ord(this.finishOrder.indexOf(k)) })}</div>` : k.msg && this.time < k.msgT ? `<div class="kart-msg">${t(k.msg)}</div>` : '';
      const html = `<div class="kart-place">${ord(k.place)}</div><div class="kart-lap">${esc(k.p.name)} · ${t('kart.lap', { a: lap, b: this.laps })}</div>${item}${status}${cellHint(this, k, this.hintFor(k))}`;
      if (html !== k.hudCache) { k.hud.innerHTML = html; k.hudCache = html; }
      placeHud(k.hud, cells, i);
    });
  }

  end() {
    if (this.state === 'results') return;
    this.updatePlaces();
    const ranked = [...this.karts].sort((a, b) => a.place - b.place);
    if (this.raceOver(ranked)) return;
    for (const k of this.karts) if (k.hud) k.hud.style.display = 'none';
    this.finish(this.cupResult());
  }

  update(dt) {
    if (this.state === 'vote') this.picker?.update(dt);
    if (this.state === 'play') this.raceTime += dt;
    this.updateTrack(dt);
    for (const k of this.karts) this.updateKart(k, dt);
    this.updateMap();
    if (this.updateResults(dt)) return;
    this.updateObjects(dt);
    this.updatePlaces();
    this.updateHud();
    if (this.finishTimer !== null && this.state === 'play') {
      this.finishTimer -= dt;
      if (this.finishTimer <= 0) this.end();
    }
    const timer = this.finishTimer !== null && this.state === 'play' && this.karts.some((k) => !k.p.bot && !k.finished) ? `<div class="pill">${t('kart.closes')} <b>${Math.ceil(this.finishTimer)}</b></div>` : '';
    this.game.ui.setTop((this.list.length > 1 && this.state === 'play' ? `<div class="pill"><b>${t('kc.race', { n: Math.min(3, this.leg + 1) })}</b></div>` : '') + timer);
  }

  dispose() {
    super.dispose();
    this.game.renderer.shadowMap.autoUpdate = true;
  }
}

Object.assign(KartScene.prototype, Tracks, KartCup);
