import * as THREE from 'three';
import { MiniGame } from '../core/minigame.js';
import { splitCells, placeHud } from '../core/splitscreen.js';
import { cellHint } from '../core/hints.js';
import { t } from '../core/i18n.js';
import { Character } from '../core/character.js';
import { COLORS, PLAYER_COLORS, toon, basic, sharedGeo } from '../core/palette.js';
import { esc } from '../core/ui.js';
import { Courses, GATES, GATE_R, N } from './space/courses.js';
import { SpaceCup, EYE_R } from './space/cup.js';

// Star Dash: split-screen space race through ring gates.
// Flight feel borrowed from Tachyon-style arcade flight: turn rates ease in and out with a
// little inertia, velocity chases the nose, boost burns a recharging tank, and holding slide
// keeps your momentum while the nose swings freely.
const SPEED = 30;
const BOOST = 48;
const YAW_RATE = 1.7;
const PITCH_RATE = 1.3;
const MAX_PITCH = 1.1;
const TURN_RESPONSE = 6;
const GRIP = 2.6;
const FINISH_WAIT = 20;
const LOST_DIST = 55;
const ord = (i) => t(`ord.${i}`);
const _v = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

function makeRocket(p, pilot) {
  const g = new THREE.Group(); // orients with the ship
  const body = new THREE.Group(); // banks inside it
  g.add(body);
  const hull = new THREE.Mesh(sharedGeo('rkHull', () => new THREE.CapsuleGeometry(0.75, 1.6, 8, 16)), toon(p.color));
  hull.rotation.x = Math.PI / 2;
  const nose = new THREE.Mesh(sharedGeo('rkNose', () => new THREE.ConeGeometry(0.62, 1.1, 16)), toon(COLORS.white));
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 1.75;
  body.add(hull, nose);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI;
    const fin = new THREE.Mesh(sharedGeo('rkFin', () => new THREE.BoxGeometry(0.12, 0.9, 0.9)), toon(COLORS.white));
    fin.position.set(Math.sin(a) * 0.8, Math.cos(a) * 0.8, -1.1);
    fin.rotation.z = -a;
    body.add(fin);
  }
  // Glass dome with the player's bean inside.
  const dome = new THREE.Mesh(sharedGeo('rkDome', () => new THREE.SphereGeometry(0.6, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2)), toon(0xbfe9ff, { transparent: true, opacity: 0.45 }));
  dome.position.set(0, 0.55, 0.3);
  pilot.group.scale.setScalar(p.bot ? 0.75 : 0.42);
  pilot.group.position.set(0, 0.3, 0.3);
  body.add(pilot.group, dome);
  const flame = new THREE.Mesh(sharedGeo('rkFlame', () => new THREE.ConeGeometry(0.45, 1.6, 12)), basic(0xffc93c, { transparent: true, opacity: 0.85 }));
  flame.rotation.x = -Math.PI / 2;
  flame.position.z = -2.2;
  const core = new THREE.Mesh(sharedGeo('rkCore', () => new THREE.ConeGeometry(0.25, 1.0, 10)), basic(COLORS.white));
  core.rotation.x = -Math.PI / 2;
  core.position.z = -1.9;
  body.add(flame, core);
  const bubble = new THREE.Mesh(sharedGeo('rkBubble', () => new THREE.SphereGeometry(2.2, 20, 14)), toon(0xbfe9ff, { transparent: true, opacity: 0.35 }));
  bubble.visible = false;
  g.add(bubble);
  return { g, body, flame, core, pilot, bubble };
}

export class SpaceScene extends MiniGame {
  constructor(game, opts) {
    super(game, opts);
    this.holdButtons = ['a', 'b']; // hold to toggle ("Help me play", input.js): boost and slide
    const hemi = new THREE.HemisphereLight(0xe8e0ff, 0x6a4fb0, 1.6);
    const sun = new THREE.DirectionalLight(0xfff2dd, 2.0);
    sun.position.set(-60, 100, 40);
    this.scene.add(hemi, sun);

    this.shots = [];
    this.laps = opts.laps || 2;
    this.choice = 'cup';
    this.list = [0, 1, 2];
    this.leg = 0;
    this.loadTrack(0);
    this.ships = this.players.map((p, i) => this.makeShip(p, i));
    if (!this.campaign) this.addRivals();
    this.lineUp();
    this.overview = new THREE.PerspectiveCamera(55, 1, 1, 2000);
    this.overview.position.set(0, 330, 120);
    this.overview.lookAt(0, 0, 0);
    game.audio.playMusic('space');
    const go = () => this.intro(t('game.space'), t(this.campaign ? 'space.intro' : 'sc.intro'));
    if (this.campaign || opts.track !== undefined) { if (!this.campaign) this.setCup(opts.track); go(); } else this.voteTrack(go);
  }

  retryOptions() {
    return { key: this.key, laps: this.laps, ...(this.campaign ? {} : { track: this.choice }) };
  }

  onLanguage() {
    this.picker?.render();
  }

  makeShip(p, i, pilot = new Character(p.color, { hat: p.hat, animal: p.animal })) {
    const rk = makeRocket(p, pilot);
    this.scene.add(rk.g);
    const s = { p, ...rk, cam: null, hud: null, hudCache: '', points: 0, places: [], pos: new THREE.Vector3(), vel: new THREE.Vector3(), camPos: new THREE.Vector3(), camLook: new THREE.Vector3() }; // (lineUp sets the rest)
    if (p.bot) return s;
    const cam = new THREE.PerspectiveCamera(66, 1, 0.3, 2500);
    cam.layers.enable(1 + i);
    // Guide arrow toward the next gate; only this player's camera sees it.
    const arrow = new THREE.Group();
    const shaft = new THREE.Mesh(sharedGeo('arShaft', () => new THREE.CylinderGeometry(0.12, 0.12, 1.2, 8)), basic(p.color));
    shaft.rotation.x = Math.PI / 2;
    const head = new THREE.Mesh(sharedGeo('arHead', () => new THREE.ConeGeometry(0.35, 0.7, 10)), basic(p.color));
    head.rotation.x = Math.PI / 2;
    head.position.z = 0.9;
    arrow.add(shaft, head);
    arrow.traverse((o) => o.layers.set(1 + i));
    this.scene.add(arrow);
    Object.assign(s, { cam, arrow, hud: this.game.ui.label('kart-hud') });
    s.hud.style.setProperty('--c', p.css);
    return s;
  }

  /** Everybody behind the first ring. */
  lineUp() {
    this.gridOrder().forEach((s, i) => {
      const row = Math.floor(i / 3), idx = (N - 25 - row * 12) % N, tan = this.tan[idx];
      this.beside(idx, ((i % 3) - 1) * 4, row ? 2 : 0, s.pos);
      s.vel.set(0, 0, 0);
      Object.assign(s, {
        yaw: Math.atan2(tan.x, tan.z), pitch: Math.asin(THREE.MathUtils.clamp(tan.y, -1, 1)), yawRate: 0, pitchRate: 0, bank: 0, energy: 1, boostLocked: false, boosting: false, sliding: false,
        next: 0, gatesPassed: 0, lap: 0, finished: false, finishTime: 0, place: i, idx, lostT: 0, bubbleT: 0, bumpCd: 0, flash: 0, stunT: 0, safeT: 0, shotCd: 0, streamT: 0, slingT: 0, eyeT: 0, ai: null, hudCache: '',
      });
      s.bubble.visible = false;
      if (s.cam) this.snapCamera(s);
    });
    for (const q of this.shots) this.scene.remove(q.m);
    this.shots = [];
    this.finishOrder = [];
    this.finishTimer = null;
    this.raceTime = 0;
    if (!this.campaign) this.drawMap();
  }

  forward(s, out = new THREE.Vector3()) {
    return out.set(Math.sin(s.yaw) * Math.cos(s.pitch), Math.sin(s.pitch), Math.cos(s.yaw) * Math.cos(s.pitch));
  }

  snapCamera(s) {
    const f = this.forward(s);
    s.camPos.copy(s.pos).addScaledVector(f, -10).addScaledVector(UP, 3.2);
    s.camLook.copy(s.pos).addScaledVector(f, 12);
    s.cam.position.copy(s.camPos);
    s.cam.lookAt(s.camLook);
  }

  nearest(s) {
    let best = s.idx, bestD = Infinity;
    for (let o = -60; o <= 60; o++) {
      const i = (s.idx + o + N) % N;
      const d = this.pts[i].distanceToSquared(s.pos);
      if (d < bestD) { bestD = d; best = i; }
    }
    return { i: best, d: Math.sqrt(bestD) };
  }

  progress(s) {
    const g = this.gates[s.next % GATES];
    return s.gatesPassed * 10000 - g.pos.distanceTo(s.pos);
  }

  // ---------- flight ----------

  updateShip(s, dt) {
    const racing = this.state === 'play' && !s.finished;
    const d = (s.p.bot ? racing && this.rivalInput(s, dt) : this.input(s.p)) || { x: 0, y: 0, a: false, b: false };
    let sx = racing ? d.x : 0, sy = racing ? d.y : 0;
    if (s.stunT > 0) sx = sy = 0;
    const wantBoost = racing && d.a && s.stunT <= 0;
    const slide = racing && d.b;
    if (wantBoost) s.boosted = (s.boosted || 0) + dt;
    if (slide) s.slid = (s.slid || 0) + dt;
    s.turnT = Math.abs(sx) > 0.5 ? (s.turnT || 0) + dt : 0;
    if (s.turnT > 0.4) s.bendT = this.time + 1.5;
    s.bumpCd -= dt; s.flash -= dt; s.stunT -= dt; s.safeT -= dt; s.shotCd -= dt; s.eyeT -= dt;
    if (this.extra && racing && s.bubbleT <= 0 && (s.p.bot ? d.c : d.cPressed)) this.fire(s);

    if (s.bubbleT > 0) {
      // Floating back to the last gate in a bubble.
      s.bubbleT -= dt;
      s.bubble.visible = true;
      s.pos.lerp(s.rescueTo, Math.min(1, dt * 3));
      s.vel.set(0, 0, 0);
      if (s.bubbleT <= 0) {
        s.bubble.visible = false;
        const f = this.forward(s);
        s.vel.copy(f).multiplyScalar(SPEED * 0.6);
        if (!s.p.bot) this.game.audio.play('pop');
      }
      sx = sy = 0;
    }

    // Turn rates ease toward the stick with a short lag, so the ship feels weighty but responsive.
    const k = 1 - Math.exp(-TURN_RESPONSE * dt);
    const turnMul = slide ? 1.3 : 1;
    s.yawRate += (-sx * YAW_RATE * turnMul - s.yawRate) * k;
    s.pitchRate += (sy * PITCH_RATE * turnMul - s.pitchRate) * k;
    s.yaw += s.yawRate * dt;
    s.pitch += s.pitchRate * dt;
    // Soft pitch limit, and a gentle pull back toward level when the stick is centered.
    if (Math.abs(s.pitch) > MAX_PITCH) { s.pitch = Math.sign(s.pitch) * MAX_PITCH; s.pitchRate = 0; }
    if (Math.abs(sy) < 0.1) s.pitch *= Math.max(0, 1 - dt * 0.25);

    // Boost tank: drains while boosting, refills otherwise; empty locks boost until 30 %.
    if (s.energy <= 0.01) s.boostLocked = true;
    else if (s.boostLocked && s.energy >= 0.3) s.boostLocked = false;
    s.boosting = wantBoost && !s.boostLocked && s.bubbleT <= 0;
    s.energy = THREE.MathUtils.clamp(s.energy + (s.boosting ? -0.32 : 0.14) * dt, 0, 1);
    s.sliding = slide;

    // Players behind get a little extra top speed (rivals do not); streams and the black hole give more.
    const catchUp = (s.p.bot ? 0.85 + s.skill * 0.15 : 1 + Math.min(0.12, s.place * (this.campaign ? 0.03 : 0.01))) * (this.extra && racing ? this.courseForces(s, dt) : 1) * (s.eyeT > 0 ? 1.3 : 1) * (s.stunT > 0 ? 0.5 : 1);
    const f = this.forward(s, _v);
    if (s.bubbleT <= 0) {
      if (slide) {
        // Slide: keep the momentum, just a touch of drag, while the nose swings freely.
        s.vel.multiplyScalar(Math.max(0, 1 - dt * 0.12));
        if (s.boosting) s.vel.addScaledVector(f, BOOST * 0.6 * dt);
      } else {
        const target = (s.boosting ? BOOST : SPEED) * catchUp;
        const want = f.clone().multiplyScalar(this.state === 'play' || s.finished ? target : 0);
        s.vel.lerp(want, Math.min(1, dt * GRIP));
      }
      const sp = s.vel.length();
      if (sp > BOOST * catchUp) s.vel.multiplyScalar((BOOST * catchUp) / sp);
    }
    const prev = s.pos.clone();
    s.pos.addScaledVector(s.vel, dt);

    // Asteroids bounce you off gently.
    for (const r of this.rocks) {
      if (r.dead > 0) continue;
      const dd = s.pos.distanceTo(r.pos);
      const min = r.r + 1.1;
      if (dd < min) {
        const n = s.pos.clone().sub(r.pos).normalize();
        s.pos.copy(r.pos).addScaledVector(n, min);
        const vn = s.vel.dot(n);
        if (vn < 0) s.vel.addScaledVector(n, -1.6 * vn);
        s.vel.multiplyScalar(0.7);
        if (s.bumpCd <= 0) {
          s.bumpCd = 0.4;
          if (!s.p.bot) this.game.audio.play('bump');
          this.puffs.burst(s.pos.clone().addScaledVector(n, -1), 0xd8d0ff, { count: 10, size: 0.6, life: 0.5 });
        }
      }
    }

    // Gates: crossing the next gate's plane near the ring counts. Through the ring gives a boost top-up.
    if (racing && s.bubbleT <= 0) {
      const g = this.gates[s.next % GATES];
      const before = prev.clone().sub(g.pos).dot(g.tan);
      const after = s.pos.clone().sub(g.pos).dot(g.tan);
      if (before < 0 && after >= 0) {
        const dist = s.pos.distanceTo(g.pos);
        if (dist < GATE_R * 2.2) this.passGate(s, g, dist < GATE_R + 0.6, this.extra && dist < EYE_R);
      }
    }

    // Wandered off? Float back to the last gate.
    const near = this.nearest(s);
    s.idx = near.i;
    if (racing && s.bubbleT <= 0) {
      s.lostT = near.d > LOST_DIST ? s.lostT + dt : 0;
      if (s.lostT > 1.5) this.rescue(s);
    }

    // Visuals.
    s.bank += (THREE.MathUtils.clamp(s.yawRate * 0.55, -0.8, 0.8) * (slide ? 1.4 : 1) - s.bank) * Math.min(1, dt * 6);
    s.g.position.copy(s.pos);
    s.g.rotation.set(-s.pitch, s.yaw, 0, 'YXZ');
    s.body.rotation.z = -s.bank + (s.stunT > 0 ? this.time * 14 : 0);
    const fl = (s.boosting ? 1.9 : 1) * (0.85 + Math.random() * 0.3) * (s.sliding ? 0.5 : 1);
    s.flame.scale.set(1, fl, 1);
    s.flame.position.z = -1.8 - 0.8 * fl;
    s.flame.material = basic(s.boosting ? 0x7dffcf : 0xffc93c, { transparent: true, opacity: 0.85 });
    s.pilot.update(dt, {});

    if (!s.cam) return;
    // Arrow to the next gate, floating above the ship.
    const tg = this.gates[s.next % GATES].pos;
    s.arrow.position.copy(s.pos).addScaledVector(UP, 2.4);
    s.arrow.lookAt(tg);
    s.arrow.visible = !s.finished;

    // Chase camera: behind and a little above, smoothed.
    const camF = this.forward(s);
    const back = s.sliding ? s.vel.clone().normalize().lerp(camF, 0.5).normalize() : camF;
    const wantPos = s.pos.clone().addScaledVector(back, -10 - (s.boosting ? 2 : 0)).addScaledVector(UP, 3.2);
    const wantLook = s.pos.clone().addScaledVector(camF, 12);
    s.camPos.lerp(wantPos, Math.min(1, dt * (this.extra ? 9 : 5)));
    s.camLook.lerp(wantLook, Math.min(1, dt * 8));
    s.cam.position.copy(s.camPos);
    s.cam.lookAt(s.camLook);
    s.cam.fov += ((s.boosting || s.streamT > 0 || s.eyeT > 0 ? 76 : 66) - s.cam.fov) * Math.min(1, dt * 4);
  }

  passGate(s, g, clean, eye) {
    s.gatesPassed++;
    s.next = (s.next + 1) % GATES;
    if (eye) { // right through the middle: a full tank and a push
      s.energy = 1;
      s.eyeT = 0.8;
      if (!s.p.bot) { this.tell(s, 'sc.bull'); this.game.audio.play('star'); }
    }
    if (clean) {
      s.energy = Math.min(1, s.energy + 0.25);
      if (!s.p.bot) this.game.audio.play('coin');
      this.confetti.burst(g.pos.clone(), 0, { count: 16, speed: 6, colors: [s.p.color, COLORS.gold], life: 0.8 });
    } else if (!s.p.bot) {
      this.game.audio.play('select');
    }
    if (g.i === 0 && s.gatesPassed > 1) {
      s.lap++;
      if (s.lap >= this.laps) this.finishShip(s);
      else if (!s.p.bot) this.game.audio.play('star');
    }
  }

  finishShip(s) {
    s.finished = true;
    s.finishTime = this.raceTime;
    this.finishOrder.push(s);
    this.game.audio.play(s.p.bot ? 'beep' : 'fanfare');
    this.confetti.burst(s.pos.clone(), 0, { count: 60, speed: 9, colors: PLAYER_COLORS.map((c) => c.hex) });
    if (this.finishTimer === null && !s.p.bot) this.finishTimer = FINISH_WAIT;
  }

  rescue(s) {
    s.lostT = 0;
    const last = this.gates[(s.next - 1 + GATES) % GATES];
    const nxt = this.gates[s.next % GATES];
    s.rescueTo = last.pos.clone();
    s.bubbleT = 1.4;
    const dir = nxt.pos.clone().sub(last.pos).normalize();
    s.yaw = Math.atan2(dir.x, dir.z);
    s.pitch = THREE.MathUtils.clamp(Math.asin(dir.y), -MAX_PITCH, MAX_PITCH);
    s.yawRate = s.pitchRate = 0;
    if (!s.p.bot) this.game.audio.play('trap');
  }

  separate() {
    for (let i = 0; i < this.ships.length; i++) {
      for (let j = i + 1; j < this.ships.length; j++) {
        const a = this.ships[i], b = this.ships[j];
        const dd = a.pos.distanceTo(b.pos);
        if (dd < 2.6 && dd > 1e-3) {
          const n = b.pos.clone().sub(a.pos).normalize();
          const push = (2.6 - dd) / 2;
          a.pos.addScaledVector(n, -push);
          b.pos.addScaledVector(n, push);
          if (a.bumpCd <= 0) { if (!a.p.bot || !b.p.bot) this.game.audio.play('bump'); a.bumpCd = b.bumpCd = 0.4; }
        }
      }
    }
  }

  updatePlaces() {
    const order = [...this.ships].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return this.progress(b) - this.progress(a);
    });
    order.forEach((s, i) => { s.place = i; });
  }

  // ---------- split screen ----------

  render(renderer) {
    const H = window.innerHeight;
    const cells = splitCells(this.players.length);
    renderer.setScissorTest(true);
    cells.forEach((cell, i) => {
      const s = i < this.players.length ? this.ships[i] : null; // (the players come first)
      const cam = s ? s.cam : this.overview;
      cam.aspect = cell.w / cell.h;
      cam.updateProjectionMatrix();
      renderer.setViewport(cell.x, H - cell.y - cell.h, cell.w, cell.h);
      renderer.setScissor(cell.x, H - cell.y - cell.h, cell.w, cell.h);
      renderer.render(this.scene, cam);
    });
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, window.innerWidth, H);
  }

  /** What somebody new to it has not done yet: boost, slide in a bend, and a star shot when there is somebody in front. */
  hintFor(s) {
    if (this.state !== 'play' || s.finished || s.stunT > 0 || s.bubbleT > 0 || (s.msg && this.time < s.msgT)) return null;
    if (!(s.boosted > 0.8)) return 'sc.h.boost';
    if (!(s.slid > 0.4)) return this.time < (s.bendT || 0) ? 'sc.h.slide' : null;
    if (!this.extra || s.shot) return null;
    const f = this.forward(s).clone();
    return this.ships.some((o) => o !== s && !o.finished && o.pos.distanceTo(s.pos) < 80 && o.pos.clone().sub(s.pos).normalize().dot(f) > 0.94) ? 'sc.h.shot' : null;
  }

  updateHud() {
    const cells = splitCells(this.players.length);
    this.ships.forEach((s, i) => {
      if (!s.hud) return;
      const lap = Math.min(this.laps, s.lap + 1);
      const tank = `<div class="space-tank ${s.boostLocked ? 'locked' : ''} ${s.flash > 0 ? 'flash' : ''}"><span style="width:${Math.round(s.energy * 100)}%"></span></div>`;
      const status = s.finished ? `<div class="kart-done">${t('kart.finished', { ord: ord(this.finishOrder.indexOf(s)) })}</div>` : s.msg && this.time < s.msgT ? `<div class="kart-msg">${t(s.msg)}</div>` : '';
      const gate = `<div class="space-gate">${t('space.gate', { a: s.next + 1, b: GATES })}</div>`;
      const html = `<div class="kart-place">${ord(s.place)}</div><div class="kart-lap">${esc(s.p.name)} · ${t('kart.lap', { a: lap, b: this.laps })}</div>${s.finished ? '' : gate}${tank}${status}${cellHint(this, s, this.hintFor(s))}`;
      if (html !== s.hudCache) { s.hud.innerHTML = html; s.hudCache = html; }
      placeHud(s.hud, cells, i);
    });
  }

  /** Story campaign: rings flown through by the whole team, and who finished. */
  campaignStats() {
    return { rings: this.ships.reduce((s, x) => s + x.gatesPassed, 0), finished: this.finishOrder.length, players: this.ships.length, laps: this.laps };
  }

  end() {
    if (this.state === 'results') return;
    this.updatePlaces();
    const ranked = [...this.ships].sort((a, b) => a.place - b.place);
    if (!this.campaign && this.raceOver(ranked)) return;
    for (const s of this.ships) if (s.hud) s.hud.style.display = 'none';
    if (!this.campaign) { this.finish(this.cupResult()); return; }
    this.finish({
      title: this.ships.length === 1 ? t('space.solo') : t('kart.winsRace', { name: ranked[0].p.name }),
      subtitle: t('space.sub', { n: this.laps, g: GATES }),
      rows: ranked.map((s, i) => ({
        css: s.p.css, name: s.p.name, value: ord(i),
        detail: s.finished ? `${s.finishTime.toFixed(1)} s` : t('space.gates', { n: s.gatesPassed }), crown: i === 0,
      })),
      stars: 2,
    });
  }

  update(dt) {
    if (this.state === 'vote') this.picker?.update(dt);
    if (this.state === 'play') this.raceTime += dt;
    this.updateCourse(dt);
    for (const s of this.ships) this.updateShip(s, dt);
    this.separate();
    if (this.extra) this.updateShots(dt);
    this.updateMap();
    for (const g of this.gates) {
      const isNext = this.ships.some((s) => !s.p.bot && !s.finished && s.next % GATES === g.i);
      g.ring.scale.setScalar(isNext ? 1 + Math.sin(this.time * 5) * 0.04 : 1);
    }
    if (this.updateResults(dt)) return;
    this.updatePlaces();
    this.updateHud();
    if (!this.campaign && this.finishTimer === null) this.game.ui.setTop(this.list.length > 1 && this.state === 'play' ? `<div class="pill"><b>${t('kc.race', { n: Math.min(3, this.leg + 1) })}</b></div>` : '');
    if (this.finishTimer !== null && this.state === 'play') {
      this.finishTimer -= dt;
      const left = this.ships.filter((s) => !s.finished && !s.p.bot).length;
      if (left === 0 || this.finishTimer <= 0) { this.end(); return; }
      this.game.ui.setTop(left ? `<div class="pill">${t('kart.closes')} <b>${Math.ceil(this.finishTimer)}</b></div>` : '');
    }
  }
}

Object.assign(SpaceScene.prototype, Courses, SpaceCup);
