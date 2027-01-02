import * as THREE from 'three';
import { MiniGame } from '../core/minigame.js';
import { Character } from '../core/character.js';
import { makeGrumble } from '../core/critters.js';
import { COLORS, toon, sharedGeo } from '../core/palette.js';
import { addLights } from '../core/world.js';
import { t } from '../core/i18n.js';
import { TeamPicker, TEAM_COLORS, TEAM_CSS } from '../core/teams.js';
import { voteLength } from '../core/vote.js';
import { Cup } from './ball/cup.js';

// Mega Ball: beans and a giant ball, two teams, Rocket League spirit.
const HX = 18, HZ = 11; // pitch half size
const GOAL_W = 4.8, GOAL_H = 3.6, GOAL_D = 3;
const R = 1.3; // ball radius
const PR = 0.5;
const SPEED = 7.5;
const DASH = 15;
const MATCH_TIME = 150;

/** A big striped play ball: six colored wedges with white caps, like a giant beach ball. */
function makeMegaBall() {
  const geo = new THREE.SphereGeometry(R, 48, 32);
  const pos = geo.attributes.position;
  const colors = [];
  const wedges = [0xff5d73, 0xffc93c, 0x3ddc97, 0x4cc9f0, 0x9b5de5, 0xff8c42].map((h) => new THREE.Color(h));
  const white = new THREE.Color(0xffffff);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const c = Math.abs(y) > R * 0.86 ? white : wedges[Math.floor(((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * 6) % 6];
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const ball = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon(0xffffff).gradientMap }));
  ball.castShadow = true;
  return ball;
}

export class FootballScene extends MiniGame {
  constructor(game, opts) {
    super(game, opts);
    this.camera.fov = 40;
    this.lights = addLights(this.scene, { size: 26, dir: new THREE.Vector3(-0.3, 1, 0.45) });
    this.usePlace(opts.place || 'garden');

    this.score = [0, 0];
    this.timeLeft = MATCH_TIME;
    this.overtime = false;
    this.frozen = 0;
    this.lastTouch = null;

    this.ball = { x: 0, y: R, z: 0, vx: 0, vy: 0, vz: 0 };
    this.ballMesh = makeMegaBall();
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);
    this.ballMarker = new THREE.Mesh(sharedGeo('ballMark', () => new THREE.RingGeometry(R * 0.85, R, 28)), toon(COLORS.white, { transparent: true, opacity: 0.6 }));
    this.ballMarker.rotation.x = -Math.PI / 2;
    this.scene.add(this.ballMarker);

    this.ents = this.players.map((p, i) => this.makePlayer(p, i % 2));
    this.frame();
    game.audio.playMusic('paint');
    this.state = 'teams';
    voteLength(this, opts, () => t('game.football'), () => this.openTeamPicker(opts));
  }

  retryOptions() {
    return { key: this.key, length: this.matchTime, ...(this.cup ? {} : { place: this.placeId }) };
  }

  get field() { return { kind: 'ball', hx: HX, hz: HZ, goalX: HX, goalW: GOAL_W, goalH: GOAL_H, goalD: GOAL_D, r: R, pr: PR }; }
  get theBall() { return this.ball; }
  /** Little weight: on the moon, or while the surprise lasts. */
  get light() { return this.moon || !!this.place.twist?.low; }
  resetPlay() { this.kickoffPositions(); }
  onStart() { this.cupStart(); }

  makePlayer(p, team, role = 'keeper', skill = 0.3) {
    const ch = p ? new Character(p.color, { hat: p.hat, animal: p.animal }) : { group: makeGrumble(TEAM_COLORS[team]), update() {}, face() {}, squash() {}, yaw: 0 };
    ch.group.scale.setScalar(p ? 1.25 : 1.6);
    this.scene.add(ch.group);
    const ring = new THREE.Mesh(sharedGeo('teamRing', () => new THREE.RingGeometry(0.55, 0.78, 24)), toon(TEAM_COLORS[team]));
    ring.rotation.x = -Math.PI / 2;
    this.scene.add(ring);
    return {
      p, bot: !p, ch, ring, team, role: p ? null : role, skill, super: false,
      x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dirX: team ? -1 : 1, dirZ: 0,
      grounded: true, kickCd: 0, dashT: 0, dashCd: 0, goals: 0, kicks: 0,
      get name() { return p ? p.name : role === 'keeper' ? t('ball.keeper') : t('cup.mate'); },
      css: p ? p.css : TEAM_CSS[team],
    };
  }

  setTeam(e, team) {
    e.team = team;
    e.ring.material = toon(TEAM_COLORS[team]);
  }

  // ---------- team picker ----------

  openTeamPicker(opts) {
    this.picker = new TeamPicker(this, {
      title: () => t('game.football'),
      ents: this.ents,
      setTeam: (e, team) => this.setTeam(e, team),
      onChange: () => this.kickoffPositions(),
      onDone: () => {
        this.picker = null;
        this.setupCup((team, role, slot, skill) => this.makePlayer(null, team, role, skill));
        this.kickoffPositions();
        this.choosePlace(opts, () => t('game.football'), 'ball.goalText');
      },
    });
    this.kickoffPositions();
  }

  onLanguage() {
    this.picker?.render();
  }

  frame() {
    const tilt = THREE.MathUtils.degToRad(46);
    const d = this.fitDistance(HX * 2 + GOAL_D * 2 + 3, HZ * 2 * Math.sin(tilt) + 7.5);
    this.camBase = new THREE.Vector3(0, Math.sin(tilt) * d, Math.cos(tilt) * d + 1);
    this.camera.position.copy(this.camBase);
    this.camera.lookAt(0, 0, 1);
    this.confettiOrigin = new THREE.Vector3(0, 4, 0);
  }

  resize(w, h) {
    super.resize(w, h);
    this.frame();
  }

  kickoffPositions() {
    for (const team of [0, 1]) {
      const members = this.ents.filter((e) => e.team === team);
      const side = team ? 1 : -1;
      members.forEach((e, i) => {
        if (e.bot && e.role === 'striker') {
          e.x = side * 8;
          e.z = members.filter((m) => m.role === 'striker').indexOf(e) ? 5 : -5;
        } else if (e.bot) {
          e.x = side * (HX - 2);
          e.z = 0;
        } else {
          const n = members.filter((m) => !m.bot).length;
          const k = members.filter((m) => !m.bot).indexOf(e);
          e.x = side * (5 + (k % 2) * 4);
          e.z = n === 1 ? 0 : -6 + (k * 12) / Math.max(1, n - 1);
        }
        e.y = 0; e.vx = e.vz = e.vy = 0;
        e.dirX = -side; e.dirZ = 0;
        e.ch.face(e.dirX, 0);
        e.ch.yaw = e.ch.targetYaw ?? 0;
        e.ch.group.position.set(e.x, 0, e.z);
        e.ring.position.set(e.x, 0.03, e.z);
      });
    }
    Object.assign(this.ball, { x: 0, y: R + 2, z: 0, vx: 0, vy: 0, vz: 0 });
    this.lastTouch = null;
    this.place?.reset();
  }

  // ---------- simulation ----------

  kick(e) {
    const b = this.ball;
    const dx = b.x - e.x, dz = b.z - e.z;
    const d = Math.hypot(dx, dz);
    const near = d < R + 1.4 && b.y - R < e.y + 2.2 && b.y + R > e.y - 0.2;
    if (near && e.kickCd <= 0) {
      e.kickCd = 0.35;
      let kx = dx / (d || 1) + e.dirX * 0.8, kz = dz / (d || 1) + e.dirZ * 0.8;
      const kl = Math.hypot(kx, kz) || 1;
      kx /= kl; kz /= kl;
      // A shot that is already on its way to the goal gets a little help to find it (grumbles: as much as their skill).
      const gx = (e.team ? -HX : HX) - b.x;
      if (kx * gx > 0 && e.role !== 'keeper') {
        const hit = b.z + (kz / kx) * gx, open = GOAL_W - R - 0.2;
        if (Math.abs(gx) < 22 && Math.abs(hit) < GOAL_W * 1.7 && Math.abs(hit) > open) {
          const dz = Math.sign(hit) * open - b.z, l = Math.hypot(gx, dz) || 1, k = 0.8 * (e.bot ? e.skill : 1);
          kx += (gx / l - kx) * k; kz += (dz / l - kz) * k;
        }
      }
      const sup = this.useSuper(e);
      const power = (e.role === 'keeper' ? 14 : e.bot ? 14 + e.skill * 6 : 21) * (sup ? 1.6 : 1);
      b.vx = kx * power + e.vx * 0.3;
      b.vz = kz * power + e.vz * 0.3;
      b.vy = (sup ? 3 : e.grounded ? 6 : 8) * (this.light ? 0.65 : 1); // (a super shot stays low)
      e.kicks++;
      this.lastTouch = e;
      e.ch.squash(1.3);
      this.game.audio.play('boing');
      this.puffs.burst(new THREE.Vector3(b.x, b.y, b.z), 0xffffff, { count: 8, size: 0.35, life: 0.4 });
      return true;
    }
    return false;
  }

  updatePlayer(e, dt) {
    const playing = this.state === 'play' && this.frozen <= 0;
    let ix = 0, iz = 0, aPressed = false, bPressed = false;
    if (e.bot) {
      const out = e.role === 'striker' ? this.strikerBrain(e, dt) : this.keeperBrain(e);
      if (e.role === 'striker') this.place.twist?.steer?.(e, out);
      ({ ix, iz, aPressed, bPressed } = out);
    } else {
      const d = this.input(e.p) || { x: 0, y: 0 };
      ix = d.x; iz = -d.y; aPressed = d.aPressed; bPressed = d.bPressed;
    }
    if (!playing) { ix = iz = 0; aPressed = bPressed = false; }
    e.kickCd -= dt; e.dashCd -= dt;
    if (Math.hypot(ix, iz) > 0.2) {
      const l = Math.hypot(ix, iz);
      e.dirX = ix / l; e.dirZ = iz / l;
    }
    if (e.dashT > 0) {
      e.dashT -= dt;
    } else {
      const acc = (e.grounded ? 45 : 22) * dt;
      const sp = e.bot ? SPEED * this.botSpeed(e, 0.65) : SPEED;
      e.vx += THREE.MathUtils.clamp(ix * sp - e.vx, -acc, acc);
      e.vz += THREE.MathUtils.clamp(iz * sp - e.vz, -acc, acc);
    }
    if (aPressed && e.grounded) {
      e.vy = this.light ? 8.5 : 10.5;
      e.jumped = true;
      e.grounded = false;
      e.ch.squash(1.3);
      this.game.audio.play('jump');
    }
    if (bPressed && !this.kick(e) && e.dashCd <= 0) {
      e.dashed = true;
      e.dashT = 0.2;
      e.dashCd = 0.8;
      e.vx = e.dirX * DASH;
      e.vz = e.dirZ * DASH;
      e.ch.squash(0.8);
      this.game.audio.play('dash');
    }
    e.x += e.vx * dt;
    e.z += e.vz * dt;
    e.vy -= (this.light ? 11 : 28) * dt;
    e.y += e.vy * dt;
    if (e.y <= 0) {
      if (!e.grounded && e.vy < -4) e.ch.squash(0.75);
      e.y = 0; e.vy = 0; e.grounded = true;
    }
    e.x = THREE.MathUtils.clamp(e.x, -HX + PR, HX - PR);
    e.z = THREE.MathUtils.clamp(e.z, -HZ + PR, HZ - PR);

    e.ch.face(e.dirX, e.dirZ);
    e.ch.group.position.set(e.x, e.y, e.z);
    if (e.bot) e.ch.group.rotation.y = Math.atan2(e.dirX, e.dirZ);
    e.ch.update(dt, { moving: Math.min(1, Math.hypot(e.vx, e.vz) / SPEED), grounded: e.grounded, vy: e.vy });
    e.ring.position.set(e.x, 0.03, e.z);
  }

  /** What somebody new to it needs to know now (cup.js). */
  hintFor(e) {
    const b = this.ball, d = Math.hypot(b.x - e.x, b.z - e.z);
    if (!e.kicks) return d < R + 1.8 && b.y < 3.4 ? 'ball.h.kick' : null;
    if (!e.jumped) return d < 3.4 && b.y > 2.8 ? 'ball.h.jump' : null;
    return !e.dashed && d > 7 ? 'ball.h.dash' : null;
  }

  /** Helper keeper: guard the goal mouth, clear the ball when it comes close. */
  keeperBrain(e) {
    const side = e.team ? 1 : -1;
    const b = this.ball;
    const homeX = side * (HX - 2.2);
    // A friendly helper, not a wall: it reacts late, covers only the middle of the goal,
    // and rarely leaves its line, so corner shots go in.
    const threat = Math.sign(b.x) === side && Math.abs(b.x) > HX - 6;
    const tx = threat ? THREE.MathUtils.clamp(b.x, side > 0 ? HX - 3.5 : -HX + 1.2, side > 0 ? HX - 1.2 : -HX + 3.5) : homeX;
    const quick = 0.02 + e.skill * 0.05;
    e.trackZ = (e.trackZ ?? 0) * (1 - quick) + b.z * quick;
    const tz = THREE.MathUtils.clamp(e.trackZ, -2.5, 2.5);
    const dx = tx - e.x, dz = tz - e.z;
    const d = Math.hypot(dx, dz);
    const near = Math.hypot(b.x - e.x, b.z - e.z) < R + 1.5;
    if (near) { e.dirX = -side; e.dirZ = (b.z - e.z) * 0.2; }
    return {
      ix: d > 0.3 ? dx / Math.max(d, 1) : 0,
      iz: d > 0.3 ? dz / Math.max(d, 1) : 0,
      aPressed: near && b.y > 2.6 && Math.random() < 0.03,
      bPressed: near && Math.random() < 0.08,
    };
  }

  /** A grumble who runs: gets behind the ball, seen from the goal it wants to hit, and kicks when it is lined up. */
  strikerBrain(e, dt) {
    const p = this.strikerPlan(e, dt), b = this.ball, out = { ix: 0, iz: 0, aPressed: false, bPressed: false };
    let tx = p.x, tz = p.z;
    if (p.on) {
      const lead = 0.12 + 0.2 * e.skill, bx = b.x + b.vx * lead, bz = b.z + b.vz * lead;
      const gx = p.gx - bx, gz = p.gz - bz, gl = Math.hypot(gx, gz) || 1, ux = gx / gl, uz = gz / gl;
      const rx = b.x - e.x, rz = b.z - e.z, d = Math.hypot(rx, rz) || 1, line = (rx * ux + rz * uz) / d;
      if (line > 0.5) { tx = bx; tz = bz; } else { // around it, not through it
        const s = Math.sign(ux * -rz + uz * rx) || 1;
        tx = bx - ux * (R + 1.2) - uz * s * (line < -0.2 ? R + 1 : 0);
        tz = bz - uz * (R + 1.2) + ux * s * (line < -0.2 ? R + 1 : 0);
      }
      if (d < R + 1.3 && line > 0.72 - e.skill * 0.1 && e.kickCd <= 0 && Math.random() < dt * (2.5 + 12 * e.skill)) { out.ix = ux; out.iz = uz; e.dirX = ux; e.dirZ = uz; out.bPressed = true; return out; }
      if (d < 3 && b.y > 2.6 + e.y && b.vy < 0 && Math.random() < dt * (1 + 5 * e.skill)) out.aPressed = true;
      if (d > 5 && line > 0.6 && Math.random() < dt * e.skill * 1.2) out.bPressed = true; // a sprint
    }
    const dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
    if (d > 0.35) { out.ix = dx / Math.max(d, 1); out.iz = dz / Math.max(d, 1); }
    return out;
  }

  updateBall(dt) {
    const b = this.ball;
    const steps = 3;
    const h = dt / steps;
    for (let s = 0; s < steps; s++) {
      b.vy -= (this.light ? 8 : 20) * h;
      b.x += b.vx * h; b.y += b.vy * h; b.z += b.vz * h;
      if (b.y < R) {
        b.y = R;
        if (b.vy < -3) this.game.audio.play('land');
        b.vy = Math.abs(b.vy) > 2 ? -b.vy * 0.6 : 0;
      }
      if (b.y <= R + 0.01) {
        const f = Math.max(0, 1 - 0.7 * h);
        b.vx *= f; b.vz *= f;
      }
      if (b.y > 10 - R) { b.y = 10 - R; b.vy = -Math.abs(b.vy) * 0.6; }
      if (Math.abs(b.z) > HZ - R) { b.z = Math.sign(b.z) * (HZ - R); b.vz = -b.vz * 0.8; this.wallSound(b.vz); }
      const inMouth = Math.abs(b.z) < GOAL_W - R * 0.4 && b.y < GOAL_H - R * 0.3;
      if (Math.abs(b.x) > HX - R) {
        if (!inMouth && Math.abs(b.x) < HX + 0.5) {
          b.x = Math.sign(b.x) * (HX - R);
          b.vx = -b.vx * 0.8;
          this.wallSound(b.vx);
        } else if (Math.abs(b.x) >= HX) {
          // Inside the goal box.
          if (Math.abs(b.z) > GOAL_W - R) { b.z = Math.sign(b.z) * (GOAL_W - R); b.vz = -b.vz * 0.6; }
          if (b.y > GOAL_H - R) { b.y = GOAL_H - R; b.vy = -Math.abs(b.vy) * 0.5; }
          if (Math.abs(b.x) > HX + GOAL_D - R) { b.x = Math.sign(b.x) * (HX + GOAL_D - R); b.vx = -b.vx * 0.3; }
        }
      }
    }

    // Players push the ball (and get a little push back).
    for (const e of this.ents) {
      const dx = b.x - e.x, dz = b.z - e.z;
      const d = Math.hypot(dx, dz);
      const minD = R + PR;
      const overlapY = b.y - R < e.y + 1.25 && b.y + R > e.y;
      if (d >= minD || !overlapY || d < 1e-4) continue;
      const nx = dx / d, nz = dz / d;
      b.x = e.x + nx * minD;
      b.z = e.z + nz * minD;
      const rel = (e.vx - b.vx) * nx + (e.vz - b.vz) * nz;
      if (rel > 0) {
        b.vx += nx * rel * 1.5;
        b.vz += nz * rel * 1.5;
      }
      b.vx += nx * 1.2; b.vz += nz * 1.2;
      if (!e.grounded && e.vy > 0 && b.y > e.y + 1) b.vy = Math.max(b.vy, 7);
      e.vx -= nx * 1.5; e.vz -= nz * 1.5;
      this.lastTouch = e;
    }

    // Goals.
    if (this.state === 'play' && this.frozen <= 0) {
      if (b.x < -HX - R * 0.6) this.goal(1);
      else if (b.x > HX + R * 0.6) this.goal(0);
    }

    this.ballMesh.position.set(b.x, b.y, b.z);
    const sp = Math.hypot(b.vx, b.vz);
    if (sp > 0.05) {
      const axis = new THREE.Vector3(b.vz, 0, -b.vx).normalize();
      this.ballMesh.rotateOnWorldAxis(axis, (sp * dt) / R);
    }
    this.ballMarker.position.set(b.x, 0.04, b.z);
    this.ballMarker.scale.setScalar(Math.max(0.4, 1 - (b.y - R) / 8));
  }

  wallSound(v) {
    if (Math.abs(v) > 4) this.game.audio.play('bump');
  }

  goal(team) {
    this.score[team]++;
    this.cheer = team;
    const scorer = this.lastTouch && !this.lastTouch.bot && this.lastTouch.team === team ? this.lastTouch : null;
    if (scorer) scorer.goals++;
    this.frozen = 2.6;
    this.game.audio.play('fanfare');
    const side = team ? -1 : 1;
    const pos = new THREE.Vector3(side * -1 * (HX + 1), 2, 0);
    pos.x = this.ball.x;
    this.confetti.burst(pos, 0, { count: 70, speed: 10, up: 6, colors: [TEAM_COLORS[team], COLORS.white, COLORS.gold], life: 1.6 });
    this.game.ui.banner(t('ball.goal'), scorer ? t('ball.scored', { name: scorer.name, team: this.teamName(team) }) : this.teamName(team), 2200);
    this.shake = 0.4;
    this.later(2.6, () => {
      if (this.state !== 'play') return;
      if (this.overtime) { this.end(); return; }
      this.kickoffPositions();
      this.game.audio.play('go');
    });
  }

  end() {
    if (this.state === 'results' || this.cupEnd()) return;
    this.clearExtras();
    const cup = this.cup ? this.cupResult() : null;
    const [a, b] = this.score;
    const winner = a === b ? -1 : a > b ? 0 : 1;
    const ranked = this.ents.filter((e) => !e.bot).sort((x, y) => (y.team === winner) - (x.team === winner) || y.goals - x.goals || y.kicks - x.kicks);
    this.confettiOrigin = new THREE.Vector3(0, 4, 0);
    this.finish({
      title: cup ? cup.title : winner < 0 ? t('ball.draw') : t('ball.winTitle', { team: t(`ball.team.${winner}`) }),
      subtitle: cup ? cup.subtitle : `${t('ball.team.0')} ${t('ball.sub', { a, b })} ${t('ball.team.1')}`,
      rows: ranked.map((e) => ({
        css: e.css, name: e.name, value: t('ball.goals', { n: e.goals }),
        detail: `${t(`ball.team.${e.team}`)} · ${t('ball.touches', { n: e.kicks })}`, crown: e.team === winner,
      })),
      stars: cup ? cup.stars : 2, won: cup ? !!this.cupWon : winner < 0 || ranked.some((e) => e.team === winner),
    });
  }

  update(dt) {
    if (this.state === 'teams') {
      this.picker?.update();
      this.updatePlace(dt);
      for (const e of this.ents) { e.ch.update(dt, {}); e.ring.position.set(e.x, 0.03, e.z); }
      this.updateBall(dt);
      return;
    }
    for (const e of this.ents) this.updatePlayer(e, dt);
    // Bumping players apart.
    for (let i = 0; i < this.ents.length; i++) {
      for (let j = i + 1; j < this.ents.length; j++) {
        const a = this.ents[i], c = this.ents[j];
        const dx = c.x - a.x, dz = c.z - a.z, d = Math.hypot(dx, dz);
        if (d < PR * 2 && d > 1e-4 && Math.abs(a.y - c.y) < 1) {
          const push = (PR * 2 - d) / 2;
          a.x -= (dx / d) * push; a.z -= (dz / d) * push;
          c.x += (dx / d) * push; c.z += (dz / d) * push;
        }
      }
    }
    this.updateBall(dt);
    this.updatePlace(dt);
    this.followBall(this.ball, dt);
    for (const e of this.ents) this.ballHint(e);

    if (this.updateResults(dt)) return;
    this.updateExtras(dt);
    if (this.frozen > 0) this.frozen -= dt;
    this.matchClock(dt);
  }
}

Object.assign(FootballScene.prototype, Cup);
