import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { MiniGame } from '../core/minigame.js';
import { Character } from '../core/character.js';
import { makeGrumble } from '../core/critters.js';
import { COLORS, toon, sharedGeo } from '../core/palette.js';
import { addLights } from '../core/world.js';
import { t } from '../core/i18n.js';
import { TeamPicker, TEAM_COLORS, TEAM_CSS, helpersNeeded } from '../core/teams.js';
import { voteLength } from '../core/vote.js';
import { Cup } from './ball/cup.js';

// Ice Hockey: slidey skating, a puck that sticks to your stick, two teams.
const HX = 14, HZ = 8; // rink half size
const CR = 3.8; // corner radius
const GX = HX - 2.6; // goal line
const GW = 1.9, GD = 1.3, GH = 1.5; // goal half width, depth, height
const PR = 0.5; // player radius
const PUCK_R = 0.3;
const WALL_T = 0.1;
const MAX_SPEED = 8.5;
const ACCEL = 22;
const DASH = 15;
const MATCH_TIME = 150;

const clamp = THREE.MathUtils.clamp;

/** Rounded-rectangle shape centered on the origin. */
function roundedRect(hx, hz, r) {
  const s = new THREE.Shape();
  s.moveTo(-hx + r, -hz);
  s.lineTo(hx - r, -hz);
  s.absarc(hx - r, -hz + r, r, -Math.PI / 2, 0);
  s.lineTo(hx, hz - r);
  s.absarc(hx - r, hz - r, r, 0, Math.PI / 2);
  s.lineTo(-hx + r, hz);
  s.absarc(-hx + r, hz - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-hx, -hz + r);
  s.absarc(-hx + r, -hz + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

/** Keeps a circle inside the rink; bounces its velocity off the boards. */
function boards(o, r, bounce) {
  const ix = HX - CR, iz = HZ - CR;
  const qx = clamp(o.x, -ix, ix), qz = clamp(o.z, -iz, iz);
  const dx = o.x - qx, dz = o.z - qz;
  const d = Math.hypot(dx, dz);
  const lim = CR - r;
  if (d <= lim || d < 1e-6) return false;
  const nx = dx / d, nz = dz / d;
  o.x = qx + nx * lim;
  o.z = qz + nz * lim;
  const vn = o.vx * nx + o.vz * nz;
  if (vn > 0) { o.vx -= (1 + bounce) * vn * nx; o.vz -= (1 + bounce) * vn * nz; }
  return vn > 4;
}

/** Circle against a thin wall segment. Returns the impact speed. */
function segment(o, r, ax, az, bx, bz, bounce) {
  const ex = bx - ax, ez = bz - az;
  const k = clamp(((o.x - ax) * ex + (o.z - az) * ez) / (ex * ex + ez * ez), 0, 1);
  const cx = ax + ex * k, cz = az + ez * k;
  const dx = o.x - cx, dz = o.z - cz;
  const d = Math.hypot(dx, dz);
  if (d >= r + WALL_T || d < 1e-6) return 0;
  const nx = dx / d, nz = dz / d;
  o.x = cx + nx * (r + WALL_T);
  o.z = cz + nz * (r + WALL_T);
  const vn = o.vx * nx + o.vz * nz;
  if (vn < 0) { o.vx -= (1 + bounce) * vn * nx; o.vz -= (1 + bounce) * vn * nz; }
  return -vn;
}

function goalWalls(side) {
  const a = side * GX, b = side * (GX + GD);
  return [[a, -GW, b, -GW], [a, GW, b, GW], [b, -GW, b, GW]];
}

export class HockeyScene extends MiniGame {
  constructor(game, opts) {
    super(game, opts);
    this.holdButtons = ['b']; // hold to toggle ("Help me play", input.js): charging a shot: tap to charge, tap again to shoot
    this.camera.fov = 40;
    this.lights = addLights(this.scene, { size: 26, dir: new THREE.Vector3(-0.3, 1, 0.45) });
    this.usePlace(opts.place || 'village');

    this.score = [0, 0];
    this.timeLeft = MATCH_TIME;
    this.overtime = false;
    this.frozen = 0;
    this.shotId = 0;

    this.puck = { x: 0, z: 0, vx: 0, vz: 0, carrier: null, lastTouch: null };
    const puckMesh = new THREE.Mesh(sharedGeo('hkPuck', () => new THREE.CylinderGeometry(PUCK_R, PUCK_R, 0.16, 20)), toon(COLORS.ink));
    puckMesh.castShadow = true;
    this.puckMesh = puckMesh;
    this.scene.add(puckMesh);
    this.puckRing = new THREE.Mesh(sharedGeo('hkPuckRing', () => new THREE.RingGeometry(0.42, 0.55, 24)), toon(COLORS.gold, { transparent: true, opacity: 0.8 }));
    this.puckRing.rotation.x = -Math.PI / 2;
    this.scene.add(this.puckRing);

    this.ents = this.players.map((p, i) => this.makeSkater(p, i % 2));
    this.frame();
    game.audio.playMusic('paint');
    this.state = 'teams';
    const teams = () => { this.picker = new TeamPicker(this, {
      title: () => t('game.hockey'),
      ents: this.ents,
      setTeam: (e, team) => this.setTeam(e, team),
      onChange: () => this.faceoff(),
      onDone: () => {
        this.picker = null;
        this.setupCup((team, role, slot, skill) => this.makeSkater(null, team, slot, role, skill));
        this.faceoff();
        this.choosePlace(opts, () => t('game.hockey'), 'hockey.goalText');
      },
    }); };
    // Story campaign (opts.coop): every player on one team against helper bots, no team picker.
    const coop = () => {
      for (const e of this.ents) this.setTeam(e, 0);
      helpersNeeded(this.ents).forEach((need, team) => {
        for (let i = 0; i < need; i++) this.ents.push(this.makeSkater(null, team, i));
      });
      this.faceoff();
      this.intro(t('game.hockey'), t('hockey.goalText'));
    };
    voteLength(this, opts, () => t('game.hockey'), opts.coop ? coop : teams);
    this.faceoff();
  }

  retryOptions() {
    return { key: this.key, length: this.matchTime, ...(this.cup ? {} : { place: this.placeId }) };
  }

  get field() { return { kind: 'hockey', hx: HX, hz: HZ, goalX: GX, goalW: GW, goalH: GH, goalD: GD, r: PUCK_R, pr: PR, shape: (out) => roundedRect(HX + out, HZ + out, CR + out) }; }
  get theBall() { return this.puck; }
  resetPlay() { this.faceoff(); }
  onStart() { this.cupStart(); }

  makeSkater(p, team, slot = 0, role = 'keeper', skill = 0.3) {
    const ch = p ? new Character(p.color, { hat: p.hat, animal: p.animal }) : { group: new THREE.Group(), update() {}, face() {}, squash() {}, yaw: 0 };
    if (!p) {
      const critter = makeGrumble(TEAM_COLORS[team]);
      critter.scale.setScalar(1.25);
      ch.group.add(critter);
    }
    ch.group.scale.setScalar(1.25);
    this.scene.add(ch.group);

    // A stick, held on the right and resting on the ice in front.
    const stick = new THREE.Group();
    const shaft = new THREE.Mesh(sharedGeo('hkShaft', () => new RoundedBoxGeometry(0.1, 1.5, 0.1, 2, 0.03)), toon(0xc98b5a));
    shaft.position.set(0, 0.75, 0);
    const blade = new THREE.Mesh(sharedGeo('hkBlade', () => new RoundedBoxGeometry(0.5, 0.12, 0.14, 2, 0.04)), toon(TEAM_COLORS[team]));
    blade.position.set(-0.18, 0.06, 0);
    stick.add(shaft, blade);
    stick.position.set(0.32, 0, 0.72);
    stick.rotation.x = -0.55; // shaft leans back toward the hands
    stick.castShadow = true;
    ch.group.add(stick);

    const ring = new THREE.Mesh(sharedGeo('teamRing', () => new THREE.RingGeometry(0.55, 0.78, 24)), toon(TEAM_COLORS[team]));
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    return {
      p, bot: !p, ch, ring, stick, blade, team, slot, role: p ? null : role, skill, super: false,
      x: 0, z: 0, vx: 0, vz: 0, dirX: team ? -1 : 1, dirZ: 0,
      charge: -1, dashT: 0, dashCd: 0, grabCd: 0, wobble: 0, hold: 0, safeT: 0,
      goals: 0, shots: 0, steals: 0, passes: 0, dive: 0, seenShot: -1, willSave: true,
      get name() { return p ? p.name : role === 'keeper' ? t('hockey.goalie') : t('cup.mate'); },
      css: p ? p.css : TEAM_CSS[team],
    };
  }

  setTeam(e, team) {
    e.team = team;
    e.ring.material = toon(TEAM_COLORS[team]);
    e.blade.material = toon(TEAM_COLORS[team]);
  }

  onLanguage() {
    this.picker?.render();
  }

  // ---------- rink ----------

  frame() {
    const tilt = THREE.MathUtils.degToRad(48);
    const d = this.fitDistance(HX * 2 + 3, HZ * 2 * Math.sin(tilt) + 7);
    this.camBase = new THREE.Vector3(0, Math.sin(tilt) * d, Math.cos(tilt) * d + 1);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(0, 0, 1);
    this.confettiOrigin = new THREE.Vector3(0, 4, 0);
  }

  resize(w, h) {
    super.resize(w, h);
    this.frame();
  }

  faceoff() {
    for (const team of [0, 1]) {
      const side = team ? 1 : -1;
      const skaters = this.ents.filter((e) => e.team === team && !e.bot);
      skaters.forEach((e, k) => {
        const n = skaters.length;
        e.x = side * (2.5 + (k % 2) * 3);
        e.z = n === 1 ? 0 : -4.5 + (k * 9) / (n - 1);
      });
      this.ents.filter((e) => e.team === team && e.bot).forEach((e) => {
        if (e.role === 'striker') { e.x = side * 5; e.z = e.slot ? 4 : -4; return; }
        e.x = side * (GX - 1.2 - e.slot * 2.6);
        e.z = e.slot ? 2 : 0;
      });
      for (const e of this.ents.filter((m) => m.team === team)) {
        e.vx = e.vz = 0;
        e.dirX = -side; e.dirZ = 0;
        e.charge = -1; e.dashT = 0; e.wobble = 0; e.hold = 0;
        e.ch.face(e.dirX, 0);
        e.ch.yaw = e.ch.targetYaw ?? 0;
        if (e.bot) e.ch.group.rotation.y = Math.atan2(e.dirX, e.dirZ);
        e.ch.group.position.set(e.x, 0, e.z);
        e.ring.position.set(e.x, 0.03, e.z);
      }
    }
    Object.assign(this.puck, { x: 0, z: 0, vx: 0, vz: 0, carrier: null, lastTouch: null });
    this.place?.reset();
  }

  // ---------- puck ----------

  bladePos(e) {
    return { x: e.x + e.dirX, z: e.z + e.dirZ };
  }

  grab(e) {
    const pk = this.puck;
    if (pk.carrier === e) return;
    const prev = pk.carrier;
    pk.carrier = e;
    pk.lastTouch = e;
    e.hold = 0;
    e.safeT = 0.5;
    if (prev && prev.team !== e.team) {
      e.steals++;
      prev.grabCd = 0.6;
      prev.wobble = 0.6;
      this.game.audio.play('pop');
      this.puffs.burst(new THREE.Vector3(pk.x, 0.3, pk.z), 0xffffff, { count: 8, size: 0.3, life: 0.4 });
    } else {
      this.game.audio.play('select');
    }
  }

  shoot(e, power) {
    const pk = this.puck;
    if (pk.carrier !== e) return;
    let ax = e.dirX, az = e.dirZ;
    // Aim assist: nudge shots that point roughly at the other goal.
    const side = e.team ? -1 : 1;
    const gx = side * (GX + 0.4) - e.x, gz = clamp(e.z * 0.3, -GW + 0.6, GW - 0.6) - e.z;
    const gl = Math.hypot(gx, gz) || 1;
    const dot = (ax * gx + az * gz) / gl;
    if (dot > 0.8) {
      ax = ax * 0.5 + (gx / gl) * 0.5; az = az * 0.5 + (gz / gl) * 0.5;
      const l = Math.hypot(ax, az);
      ax /= l; az /= l;
    }
    // A tap towards somebody on your own side is a pass: it goes to where they are on their way.
    const to = e.p && power < 0.3 ? this.mateAhead(e, 0.86) : null;
    if (to) {
      const px = to.x + to.vx * 0.35 - e.x, pz = to.z + to.vz * 0.35 - e.z, pl = Math.hypot(px, pz) || 1;
      ax = px / pl; az = pz / pl;
      e.passes++;
      power = clamp(pl / 22, 0.1, 0.45);
    }
    const sup = !to && this.useSuper(e);
    if (sup) this.superShot = this.shotId + 1;
    const speed = ((e.bot ? 13 : 12) + power * 16) * (sup ? 1.5 : 1);
    pk.carrier = null;
    pk.vx = ax * speed + e.vx * 0.3;
    pk.vz = az * speed + e.vz * 0.3;
    pk.lastTouch = e;
    e.grabCd = 0.35;
    e.shots++;
    this.shotId++;
    e.ch.squash(1.25);
    this.game.audio.play(power > 0.6 ? 'whoosh' : 'dash');
    this.puffs.burst(new THREE.Vector3(pk.x, 0.2, pk.z), 0xdff4ff, { count: 6 + Math.round(power * 8), size: 0.3, life: 0.4 });
  }

  /** Whoever of your own stands best in the way you look, or null. */
  mateAhead(e, min) {
    let best = null, top = min;
    for (const m of this.ents) {
      const dx = m.x - e.x, dz = m.z - e.z, d = Math.hypot(dx, dz);
      if (m === e || m.team !== e.team || m.role === 'keeper' || m.dive > 0 || d < 2 || d > 16) continue;
      const k = (dx * e.dirX + dz * e.dirZ) / d;
      if (k > top) { top = k; best = m; }
    }
    return best;
  }

  updatePuck(dt) {
    const pk = this.puck;
    if (pk.under > 0) { this.puckMesh.visible = this.puckRing.visible = false; return; } // (under the ice: twists.js)
    this.puckMesh.visible = true;
    if (pk.carrier) {
      const e = pk.carrier;
      const b = this.bladePos(e);
      const k = Math.min(1, dt * 20);
      pk.x += (b.x - pk.x) * k;
      pk.z += (b.z - pk.z) * k;
      pk.vx = e.vx; pk.vz = e.vz;
      const o = { x: pk.x, z: pk.z, vx: 0, vz: 0 };
      boards(o, PUCK_R, 0);
      for (const side of [-1, 1]) for (const w of goalWalls(side)) segment(o, PUCK_R, ...w, 0);
      pk.x = o.x; pk.z = o.z;
      // Never carry the puck into your own net.
      const own = e.team ? 1 : -1;
      if (Math.abs(pk.z) < GW + PUCK_R && own * pk.x > GX - PUCK_R && own * pk.x < GX + GD) pk.x = own * (GX - PUCK_R);
    } else {
      const steps = 4, h = dt / steps;
      for (let i = 0; i < steps; i++) {
        pk.x += pk.vx * h;
        pk.z += pk.vz * h;
        if (boards(pk, PUCK_R, 0.8)) this.game.audio.play('bump');
        for (const side of [-1, 1]) {
          for (const w of goalWalls(side)) if (segment(pk, PUCK_R, ...w, 0.5) > 4) this.game.audio.play('bump');
        }
      }
      const f = Math.max(0, 1 - 0.35 * dt);
      pk.vx *= f; pk.vz *= f;
      const sp = Math.hypot(pk.vx, pk.vz);
      if (sp < 0.15) { pk.vx = pk.vz = 0; }

      // Skaters pick up a loose puck with their stick.
      if (this.state === 'play' && this.frozen <= 0) {
        let best = null, bestD = Infinity;
        for (const e of this.ents) {
          if (e.grabCd > 0 || e.wobble > 0 || e.dive > 0) continue;
          const b = this.bladePos(e);
          const d = Math.min(Math.hypot(pk.x - b.x, pk.z - b.z), Math.hypot(pk.x - e.x, pk.z - e.z) - 0.1);
          let reach = e.bot ? 1.0 : 0.85;
          if (e.bot && sp > 9) {
            if (e.seenShot !== this.shotId) { e.seenShot = this.shotId; e.willSave = this.superShot !== this.shotId && Math.random() < (e.role === 'striker' ? 0.25 : this.campaign ? 0.5 : 0.62 + e.skill * 0.28); }
            if (!e.willSave) continue;
            reach = 1.25;
          }
          if (d < reach && d < bestD) { best = e; bestD = d; }
        }
        if (best) this.grab(best);
      }
    }

    // Goal: the puck slides over the line between the posts.
    if (this.state === 'play' && this.frozen <= 0 && Math.abs(pk.z) < GW) {
      if (pk.x < -GX - PUCK_R * 0.8 && pk.x > -GX - GD) this.goal(1);
      else if (pk.x > GX + PUCK_R * 0.8 && pk.x < GX + GD) this.goal(0);
    }

    this.puckMesh.position.set(pk.x, 0.08, pk.z);
    this.puckRing.position.set(pk.x, 0.02, pk.z);
    this.puckRing.visible = !pk.carrier;
    this.puckRing.scale.setScalar(1 + Math.sin(this.time * 6) * 0.12);
  }

  // ---------- skaters ----------

  updateSkater(e, dt) {
    e.ch.group.visible = e.ring.visible = !(e.dive > 0);
    if (e.dive > 0) return; // (through the ice: twists.js)
    const playing = this.state === 'play' && this.frozen <= 0;
    const pk = this.puck;
    let ix = 0, iz = 0, aPressed = false, bDown = false;
    if (e.bot) {
      const out = e.role === 'striker' ? this.strikerBrain(e, dt) : this.goalieBrain(e, dt);
      if (e.role === 'striker') this.place.twist?.steer?.(e, out);
      ({ ix, iz, aPressed, bDown } = out);
    } else {
      const d = this.input(e.p) || { x: 0, y: 0 };
      ix = d.x; iz = -d.y; aPressed = d.aPressed; bDown = d.b;
    }
    if (!playing || e.wobble > 0) { ix = iz = 0; aPressed = false; bDown = false; }
    e.grabCd -= dt; e.dashCd -= dt; e.wobble -= dt; e.safeT -= dt;

    const il = Math.hypot(ix, iz);
    if (il > 0.2 && !e.bot) {
      // Turn quickly toward the stick direction, but keep the slide.
      const tx = ix / il, tz = iz / il;
      const k = Math.min(1, dt * (e.charge >= 0 ? 6 : 14));
      e.dirX += (tx - e.dirX) * k; e.dirZ += (tz - e.dirZ) * k;
      const l = Math.hypot(e.dirX, e.dirZ) || 1;
      e.dirX /= l; e.dirZ /= l;
    }
    if (e.dashT > 0) {
      e.dashT -= dt;
    } else {
      const sp = (e.bot ? this.botSpeed(e, 0.6) : 1) * MAX_SPEED * (pk.carrier === e ? 0.9 : 1) * (e.charge >= 0 ? 0.6 : 1);
      e.vx += ix * ACCEL * dt;
      e.vz += iz * ACCEL * dt;
      const drag = il > 0.2 ? 1.2 : 2.2;
      const f = Math.max(0, 1 - drag * dt);
      e.vx *= f; e.vz *= f;
      const v = Math.hypot(e.vx, e.vz);
      if (v > sp) { e.vx *= sp / v; e.vz *= sp / v; }
    }

    // A: dash. Dashing into the puck carrier steals the puck.
    if (aPressed && e.dashCd <= 0) {
      e.dashT = 0.22;
      e.dashCd = 0.9;
      e.vx = e.dirX * DASH;
      e.vz = e.dirZ * DASH;
      e.ch.squash(0.8);
      this.game.audio.play('dash');
      this.puffs.burst(new THREE.Vector3(e.x, 0.2, e.z), 0xffffff, { count: 6, size: 0.3, life: 0.35 });
    }
    if (e.dashT > 0 && pk.carrier && pk.carrier.team !== e.team && pk.carrier.safeT <= 0 && e.wobble <= 0) {
      const c = pk.carrier;
      if (Math.hypot(c.x - e.x, c.z - e.z) < 1.3 || Math.hypot(pk.x - e.x, pk.z - e.z) < 1.2) this.grab(e);
    }

    // B: hold to wind up, release to shoot. Without the puck, B pokes for it.
    if (bDown) {
      if (pk.carrier === e) e.charge = Math.min(1, Math.max(0, e.charge) + dt * 1.3);
      else if (e.charge < 0 && pk.carrier && pk.carrier.team !== e.team && pk.carrier.safeT <= 0 && Math.hypot(pk.x - e.x, pk.z - e.z) < 1.5 && e.grabCd <= 0) {
        e.grabCd = 0.3;
        this.grab(e);
        e.charge = -2; // ignore the rest of this press
      }
    } else {
      if (e.charge >= 0 && pk.carrier === e) this.shoot(e, e.charge);
      e.charge = -1;
    }
    if (pk.carrier !== e && e.charge >= 0) e.charge = -1;

    e.x += e.vx * dt;
    e.z += e.vz * dt;
    if (boards(e, PR, 0.4)) e.ch.squash(0.85);
    this.blockGoals(e);

    e.ch.face(e.dirX, e.dirZ);
    if (e.bot) e.ch.group.rotation.y = Math.atan2(e.dirX, e.dirZ);
    e.ch.group.position.set(e.x, 0, e.z);
    e.ch.group.rotation.z = e.wobble > 0 ? Math.sin(e.wobble * 30) * 0.15 : 0;
    const speed = Math.hypot(e.vx, e.vz);
    e.ch.update(dt, { moving: Math.min(1, speed / MAX_SPEED) * 0.6, grounded: true, vy: 0 });
    // Wind the stick back while charging.
    const c = Math.max(0, e.charge);
    e.stick.rotation.y = c * 1.1;
    e.stick.position.y = c * 0.35;
    e.ring.position.set(e.x, 0.03, e.z);
    e.ring.scale.setScalar(this.puck.carrier === e ? 1.25 + Math.sin(this.time * 8) * 0.08 : 1);
  }

  /** What somebody new to it needs to know now (cup.js). */
  hintFor(e) {
    const pk = this.puck, c = pk.carrier, d = Math.hypot(pk.x - e.x, pk.z - e.z);
    if (c === e) return !e.shots ? 'hockey.h.shoot' : !e.passes && this.mateAhead(e, 0.8) ? 'hockey.h.pass' : null;
    if (!e.shots && !c) return 'hockey.h.get';
    return !e.steals && c && c.team !== e.team && d < 3.5 ? 'hockey.h.steal' : null;
  }

  /** Skaters cannot skate through the goal cages. */
  blockGoals(e) {
    for (const side of [-1, 1]) {
      const x0 = Math.min(side * GX, side * (GX + GD)) - 0.12 - PR, x1 = Math.max(side * GX, side * (GX + GD)) + 0.12 + PR;
      const z0 = -GW - 0.12 - PR, z1 = GW + 0.12 + PR;
      if (e.x <= x0 || e.x >= x1 || e.z <= z0 || e.z >= z1) continue;
      const pens = [[e.x - x0, -1, 0], [x1 - e.x, 1, 0], [e.z - z0, 0, -1], [z1 - e.z, 0, 1]];
      pens.sort((a, b) => a[0] - b[0]);
      const [d, nx, nz] = pens[0];
      e.x += nx * d; e.z += nz * d;
      const vn = e.vx * nx + e.vz * nz;
      if (vn < 0) { e.vx -= vn * nx; e.vz -= vn * nz; }
    }
  }

  /** Helper goalie: guard the crease, save about half the hard shots, then pass it on. */
  goalieBrain(e, dt) {
    const side = e.team ? 1 : -1;
    const pk = this.puck;
    const out = { ix: 0, iz: 0, aPressed: false, bDown: false };
    if (pk.carrier === e) {
      e.hold += dt;
      const mates = this.ents.filter((m) => m.team === e.team && m !== e && m.role !== 'keeper');
      const mate = mates.sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z))[0];
      const tx = mate ? mate.x - e.x : -side, tz = mate ? mate.z - e.z : (e.z > 0 ? -0.5 : 0.5);
      const l = Math.hypot(tx, tz) || 1;
      e.dirX = tx / l; e.dirZ = tz / l;
      out.bDown = e.hold < 0.7;
      return out;
    }
    const homeX = side * (GX - 1.1 - e.slot * 2.4);
    const loose = !pk.carrier;
    const near = Math.hypot(pk.x - e.x, pk.z - e.z);
    let tx = homeX, tz = clamp(pk.z * 0.5, -GW + 0.3, GW - 0.3) + e.slot * (pk.z > 0 ? -1.4 : 1.4);
    // Chase a slow loose puck that drifts into the zone.
    if (loose && Math.hypot(pk.vx, pk.vz) < 6 && side * pk.x > GX - 6 && near < 5) { tx = pk.x; tz = pk.z; }
    const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
    if (d > 0.2) { out.ix = dx / Math.max(d, 0.8); out.iz = dz / Math.max(d, 0.8); }
    // Face the puck.
    const fx = pk.x - e.x, fz = pk.z - e.z, fl = Math.hypot(fx, fz) || 1;
    e.dirX = fx / fl; e.dirZ = fz / fl;
    return out;
  }

  /** A grumble who skates: goes for the puck, carries it past people, and shoots when it sees the goal. */
  strikerBrain(e, dt) {
    const p = this.strikerPlan(e, dt), pk = this.puck, side = e.team ? 1 : -1, out = { ix: 0, iz: 0, aPressed: false, bDown: false };
    const go = (x, z, turn = 9) => {
      const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz) || 1;
      if (d > 0.3) { out.ix = dx / Math.max(d, 1); out.iz = dz / Math.max(d, 1); }
      const k = Math.min(1, dt * turn);
      e.dirX += (dx / d - e.dirX) * k;
      e.dirZ += (dz / d - e.dirZ) * k;
      const l = Math.hypot(e.dirX, e.dirZ) || 1;
      e.dirX /= l; e.dirZ /= l;
    };
    if (pk.carrier === e) {
      e.hold += dt;
      const gx = p.gx - e.x, gd = Math.hypot(gx, p.gz - e.z);
      const inWay = this.ents.find((o) => o.team !== e.team && o.role !== 'keeper' && (o.x - e.x) * Math.sign(gx) > 0 && Math.hypot(o.x - e.x, o.z - e.z) < 3);
      if ((gd < 9 && Math.sign(gx) === -side) || e.charge >= 0) { // turn to the goal, wind up, shoot
        e.wind ??= 0.25 + Math.random() * 0.35 + (1 - e.skill) * 0.4;
        go(p.gx, p.gz, 12);
        out.ix *= 0.5; out.iz *= 0.5;
        out.bDown = e.charge < e.wind;
        if (!out.bDown) e.wind = undefined;
      } else go(p.gx + side * 3, inWay ? clamp(e.z + (inWay.z > e.z ? -4 : 4), -HZ + 1.5, HZ - 1.5) : p.gz * 2);
      return out;
    }
    e.wind = undefined;
    if (pk.carrier && pk.carrier.team === e.team) { go(clamp(pk.x - side * 5, -GX + 2, GX - 2), pk.z > 0 ? -4 : 4); return out; }
    if (!p.on) { go(p.x, p.z); return out; }
    const lead = pk.carrier ? 0.15 + 0.2 * e.skill : 0.3 * e.skill;
    go(pk.x + pk.vx * lead, pk.z + pk.vz * lead, 6 + 8 * e.skill);
    const d = Math.hypot(pk.x - e.x, pk.z - e.z);
    if (pk.carrier && pk.carrier.safeT <= 0 && d < 3.2 && Math.random() < dt * (0.4 + 2.6 * e.skill)) out.aPressed = true;
    return out;
  }

  goal(team) {
    this.score[team]++;
    this.cheer = team;
    const lt = this.puck.lastTouch;
    const scorer = lt && !lt.bot && lt.team === team ? lt : null;
    if (scorer) scorer.goals++;
    this.puck.carrier = null;
    this.puck.vx *= 0.2; this.puck.vz *= 0.2;
    this.frozen = 2.6;
    this.game.audio.play('fanfare');
    this.confetti.burst(new THREE.Vector3(this.puck.x, 2, this.puck.z), 0, { count: 70, speed: 10, up: 6, colors: [TEAM_COLORS[team], COLORS.white, COLORS.gold], life: 1.6 });
    this.game.ui.banner(t('ball.goal'), scorer ? t('ball.scored', { name: scorer.name, team: this.teamName(team) }) : this.teamName(team), 2200);
    this.shake = 0.4;
    this.later(2.6, () => {
      if (this.state !== 'play') return;
      if (this.overtime) { this.end(); return; }
      this.faceoff();
      this.game.audio.play('go');
    });
  }

  /** Story campaign: the players' team score against the helper bots. */
  campaignStats() {
    return { team: this.score[0], bots: this.score[1] };
  }

  end() {
    if (this.state === 'results' || this.cupEnd()) return;
    this.clearExtras();
    const cup = this.cup ? this.cupResult() : null;
    const [a, b] = this.score;
    const winner = a === b ? -1 : a > b ? 0 : 1;
    const ranked = this.ents.filter((e) => !e.bot).sort((x, y) => (y.team === winner) - (x.team === winner) || y.goals - x.goals || y.shots - x.shots);
    this.finish({
      title: cup ? cup.title : winner < 0 ? t('ball.draw') : t('ball.winTitle', { team: t(`ball.team.${winner}`) }),
      subtitle: cup ? cup.subtitle : `${t('ball.team.0')} ${t('ball.sub', { a, b })} ${t('ball.team.1')}`,
      rows: ranked.map((e) => ({
        css: e.css, name: e.name, value: t('ball.goals', { n: e.goals }),
        detail: `${t(`ball.team.${e.team}`)} · ${t('hockey.shots', { n: e.shots })} · ${t('hockey.steals', { n: e.steals })}`, crown: e.team === winner,
      })),
      stars: cup ? cup.stars : 2, won: cup ? !!this.cupWon : winner < 0 || ranked.some((e) => e.team === winner),
    });
  }

  separate() {
    for (let i = 0; i < this.ents.length; i++) {
      for (let j = i + 1; j < this.ents.length; j++) {
        const a = this.ents[i], c = this.ents[j];
        const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz);
        if (d < PR * 2 && d > 1e-4 && !(a.dive > 0 || c.dive > 0)) {
          const nx = dx / d, nz = dz / d;
          const push = (PR * 2 - d) / 2;
          a.x -= nx * push; a.z -= nz * push;
          c.x += nx * push; c.z += nz * push;
          // Soft bump: trade some velocity along the contact.
          const rel = (a.vx - c.vx) * nx + (a.vz - c.vz) * nz;
          if (rel > 0) {
            a.vx -= nx * rel * 0.5; a.vz -= nz * rel * 0.5;
            c.vx += nx * rel * 0.5; c.vz += nz * rel * 0.5;
          }
        }
      }
    }
  }

  update(dt) {
    if (this.state === 'teams') {
      this.picker?.update();
      this.updatePlace(dt);
      for (const e of this.ents) { e.ch.update(dt, {}); e.ring.position.set(e.x, 0.03, e.z); }
      this.updatePuck(dt);
      return;
    }
    for (const e of this.ents) this.updateSkater(e, dt);
    this.separate();
    this.updatePuck(dt);
    this.updatePlace(dt);
    this.followBall(this.puck, dt);
    for (const e of this.ents) this.ballHint(e);

    if (this.updateResults(dt)) return;
    this.updateExtras(dt);
    if (this.frozen > 0) this.frozen -= dt;
    this.matchClock(dt);
  }
}

Object.assign(HockeyScene.prototype, Cup);
