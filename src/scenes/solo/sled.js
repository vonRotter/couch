import * as THREE from 'three';
import { t, tFor } from '../../core/i18n.js';
import { seeded } from '../../core/world.js';
import { toon } from '../../core/palette.js';
import './stringssea.js';
import { heightAt } from './map.js';
import { give } from './save.js';
import { weekIndex } from './calendar.js';
import { mesh, sph } from './models.js';
import { makeSled, makeSnowman, makeSledRamp, makeSnowflake } from './models3.js';

// Winter sledding on kite hill (milestone B3). In winter weeks a sled waits on a little start ramp east of
// the balloon. [B] starts the ride: the sled whooshes down the ramp and glides east across the snow; the
// stick steers up and down to catch snowflakes and to steer around the snowmen (bumping one just slows you
// down with a giggle), [A] hops and [B] in the air spins. Snow bumps throw you high enough to take a snowman's
// hat. The hill is laid out anew for every ride and gets more on it as you get better: more snowmen, more
// flakes up in the air, and a snowball that comes rolling after you. The first ride of every winter week brings
// a mug of hot cocoa and a few coins.

// The run: a ramp down kite hill's east side, then along a gentle curve north of the store and the hall
// (where the camera can always see you). Positions on the run are (distance along it, sideways offset).
const Z = -21;
const RAMP = { x0: 9.6, len: 3.8, h: 1.4 };
const LINE = [[9.6, -21], [19, -21], [25, -25.6], [38.5, -26.6]];
const HALF = 1.6; // how far you can steer to each side
const SEGS = [];
let RUN = 0;
for (let i = 1; i < LINE.length; i++) {
  const [ax, az] = LINE[i - 1], [bx, bz] = LINE[i];
  const len = Math.hypot(bx - ax, bz - az);
  SEGS.push({ ax, az, dx: (bx - ax) / len, dz: (bz - az) / len, s0: RUN, len });
  RUN += len;
}
/** World position of (distance along the run, sideways offset; + is to the left, toward the north). */
function at(sAlong, off = 0) {
  const g = SEGS.find((q) => sAlong <= q.s0 + q.len) || SEGS[SEGS.length - 1];
  const k = Math.min(sAlong - g.s0, g.len);
  return { x: g.ax + g.dx * k + g.dz * off, z: g.az + g.dz * k - g.dx * off, dx: g.dx, dz: g.dz };
}
const START = { x: RAMP.x0 - 0.2, z: Z };
const FLAKES = 8, SNOWMEN = 5, BUMPS = 2; // (where they stand: lay())

export class Sled {
  constructor(host) {
    this.host = host;
    const S = host.save;
    if (!S.sled) S.sled = { week: null, rides: 0 };
    const map = host.map;
    this.group = new THREE.Group();
    const base = heightAt(RAMP.x0 + RAMP.len, Z);
    this.baseY = base;
    const ramp = makeSledRamp(RAMP.len, RAMP.h);
    ramp.position.set(RAMP.x0, base, Z);
    this.group.add(ramp);
    this.sled = makeSled();
    this.group.add(this.sled);
    this.snowmen = [...Array(SNOWMEN)].map(() => {
      const m = makeSnowman();
      m.rotation.y = -0.4;
      this.group.add(m);
      return { x: 0, z: 0, m, hats: m.children.filter((c) => c.position.y > 1.7 && c.position.y < 1.9 && Math.abs(c.position.x) < 0.01) };
    });
    this.flakes = [...Array(FLAKES)].map(() => {
      const m = new THREE.Group(), k = makeSnowflake();
      k.scale.setScalar(1.45);
      // (a soft blue disc behind it, so it shows against the snow)
      m.add(k, new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), new THREE.MeshBasicMaterial({ color: 0x3f9fe8, transparent: true, opacity: 0.34, depthWrite: false })));
      this.group.add(m);
      return { x: 0, z: 0, high: 0, m };
    });
    this.bumps = [...Array(BUMPS)].map(() => {
      const m = new THREE.Group(), hump = mesh(sph(0.8, 18, 10), 0xe4f2ff, 0, 0, 0);
      hump.scale.set(1.15, 0.45, 1.05);
      m.add(hump);
      for (const x of [-0.1, 0.2, 0.5]) for (const z of [-1, 1]) { const c = mesh(sph(0.07, 6, 5), 0xff9f43, x + 0.1 - 0.25 * (x + 0.1), 0.36 - x * 0.1, z * (0.42 - x * 0.45), false); m.add(c); } // (an arrow of orange dots)
      this.group.add(m);
      return { x: 0, z: 0, m, on: false };
    });
    // the snowball that rolls after you
    this.ball = new THREE.Group();
    const roll = new THREE.Group();
    roll.add(mesh(sph(1, 20, 14), toon(0xf4faff, { transparent: true, opacity: 0.86 }), 0, 0, 0));
    for (let i = 0; i < 14; i++) { const a = i * 2.4, y = 1 - (i + 0.5) / 7; const q = mesh(sph(0.16 + (i % 3) * 0.05, 7, 5), i % 5 ? 0xd6e8fa : 0x8a6a4a, Math.cos(a) * Math.sqrt(1 - y * y) * 0.93, y * 0.93, Math.sin(a) * Math.sqrt(1 - y * y) * 0.93, false); roll.add(q); }
    this.ball.add(roll);
    this.ball.visible = false;
    this.group.add(this.ball);
    host.scene.add(this.group);
    this.obs = [
      map.boxObs(RAMP.x0 + RAMP.len / 2 + 0.3, Z, RAMP.len / 2 + 0.2, 1.0, { sled: true }),
      ...this.snowmen.map((s) => (s.o = map.circObs(0, 0, 0.5, { sled: true }))),
    ];
    this.ride = null;
    this.lay();
    this.parkSled();
    this.setWinter(false);
  }

  get S() { return this.host.save; }

  /** Show the run only in winter weeks (and move its obstacles away otherwise). */
  setWinter(on) {
    this.on = on;
    this.group.visible = on;
    for (const o of this.obs) { if (o.ox === undefined) o.ox = o.x; o.x = on ? o.ox : 1e5; }
  }

  parkSled() {
    this.sled.position.set(START.x - 0.7, this.rampY(START.x - 0.7) + 0.05, Z + 1.3);
    this.sled.rotation.set(0, 0, 0);
  }

  /** Height of the run at (x, z): the ramp, then the snowy ground. */
  rampY(x, z = Z) {
    const k = (x - RAMP.x0) / RAMP.len;
    const ground = heightAt(x, z);
    if (Math.abs(z - Z) > 1.2) return ground;
    if (k < 0) return Math.max(ground, this.baseY + RAMP.h + 0.04);
    if (k > 1) return ground;
    return Math.max(ground, this.baseY + RAMP.h * (1 - k) + 0.08);
  }

  interactions(P, out, nm) {
    if (!this.on || out.a) return;
    const sx = this.sled.position.x, sz = this.sled.position.z;
    if (Math.hypot(P.x - sx, P.z - sz) < 1.7) out.a = { text: nm('isl.h.sled'), fn: () => this.start(), ok: true };
  }

  /**
   * The hill for a ride: new every time, and with more on it as you get better (S.sled.level, 0 to 6). Flakes in a
   * line that swings from side to side (some up in the air: hop for them), snowmen on the line between, snow bumps
   * that throw you, and from the third level on a snowball that comes rolling after you.
   */
  lay() {
    const S = this.S, L = S.sled.level || 0, r = seeded(97 + S.sled.rides * 131), ph = r() * 6, sw = 0.62 + r() * 0.2;
    const line = (sa) => Math.sin(ph + sa * sw) * 1.15;
    this.flakes.forEach((f, i) => {
      const sa = 5 + i * 3.05 + r() * 0.5, p = at(sa, line(sa));
      Object.assign(f, { x: p.x, z: p.z, high: i > 0 && r() < 0.22 + L * 0.04 ? 1.15 : 0 });
    });
    const spots = [7, 10.2, 13.4, 16.6, 19.8, 23].map((sa) => ({ sa, k: r() })).sort((a, b) => a.k - b.k);
    const men = Math.min(this.snowmen.length, 2 + Math.floor(L / 2)), jumps = Math.min(this.bumps.length, 1 + Math.floor((L + 1) / 3));
    this.snowmen.forEach((q, i) => {
      const { sa } = spots[i % spots.length], p = at(sa, Math.max(-1.3, Math.min(1.3, -line(sa) * 0.75)));
      Object.assign(q, { x: p.x, z: p.z, sa, on: i < men, hat: true });
      q.m.visible = q.on;
      q.m.position.set(p.x, heightAt(p.x, p.z), p.z);
      for (const h of q.hats) h.visible = true;
      q.o.ox = q.on ? p.x : 1e5;
      q.o.x = this.on ? q.o.ox : 1e5;
      q.o.z = p.z;
    });
    // the bumps: in front of a snowman, so the brave can fly over it and take its hat
    this.bumps.forEach((b, i) => {
      const q = this.snowmen[i], p = at(q.sa - 2.3, Math.max(-1.3, Math.min(1.3, -line(q.sa) * 0.75)));
      Object.assign(b, { x: p.x, z: p.z, on: i < jumps });
      b.m.visible = b.on;
      b.m.position.set(p.x, heightAt(p.x, p.z) - 0.05, p.z);
      b.m.rotation.y = Math.atan2(-p.dz, p.dx);
    });
  }

  start() {
    const host = this.host, L = this.S.sled.level || 0;
    host.mode = 'sled';
    this.ride = { s: -0.2, off: 0, x: START.x, z: Z, y: this.rampY(START.x), v: 4.5, t: 0, got: new Set(), bumped: new Set(), done: false, endT: 0, dir: { x: 1, z: 0 },
      h: 0, vy: 0, spin: 0, spins: 0, hats: 0, slip: 0, ball: L >= 2 ? { s: -3.5, v: 6 + L * 0.12, wait: 0.9, roll: 0 } : null, inBall: false };
    for (const f of this.flakes) f.m.visible = true;
    host.game.audio.play('whoosh');
    host.hud.setPrompt('');
  }

  get points() { const r = this.ride; return r.got.size + r.spins + r.hats * 2 + (r.away ? 3 : 0); }

  update(inp, dt) {
    const host = this.host, P = host.player, r = this.ride, A = host.game.audio;
    if (!r) { host.mode = 'walk'; return; }
    r.t += dt;
    if (!r.done) {
      const onRamp = r.s < RAMP.len, air = r.h > 0.02 || r.vy > 0;
      r.v = Math.max(0, r.v + (onRamp ? 7 : r.inBall ? -0.6 : -1.0) * dt);
      r.s += r.v * dt;
      r.slip = Math.max(0, r.slip - dt);
      if (!r.inBall) r.off = THREE.MathUtils.clamp(r.off + (inp?.y || 0) * (air ? 2.2 : 3.9) * dt, -HALF, HALF);
      const p = at(Math.max(0, r.s), r.off);
      r.x = p.x; r.z = p.z;
      r.dir = { x: p.dx, z: p.dz };
      r.y = this.rampY(r.x, r.z);
      // hop, and a spin while you are up
      if (inp?.aPressed && !air && !onRamp && !r.inBall) { r.vy = 4.6; A.play('jump'); }
      if (inp?.bPressed && air && r.spin <= 0 && !r.inBall) { r.spin = 1; A.play('zap'); }
      if (air || r.vy) {
        r.vy -= 13 * dt;
        r.h += r.vy * dt;
        if (r.h <= 0) {
          r.h = 0; r.vy = 0;
          A.play('land');
          if (r.spin > 0) { r.spin = 0; r.slip = 0.9; r.v *= 0.6; host.game.ui.toast(t('sl.tumble'), 900); A.play('boing'); }
          host.puffs.burst(new THREE.Vector3(r.x, r.y + 0.1, r.z), 0xffffff, { count: 9, speed: 2.6, up: 1.4, size: 0.3, life: 0.5 });
        }
      }
      if (r.spin > 0 && (r.spin -= dt / 0.48) <= 0) { r.spin = 0; r.spins++; A.play('star'); host.game.ui.toast(t('sl.spin'), 800, { group: 'spin' }); }
      for (const b of this.bumps) {
        if (!b.on || r.inBall || r.h > 0.3 || r.vy > 0 || Math.hypot(r.x - b.x, r.z - b.z) > 0.8) continue;
        r.vy = 7.2; r.v = Math.max(r.v, 6);
        A.play('doubleJump');
      }
      for (const [i, f] of this.flakes.entries()) {
        if (r.got.has(i) || r.inBall || Math.hypot(r.x - f.x, r.z - f.z) > 0.9 || Math.abs(r.h - f.high) > 0.85) continue;
        r.got.add(i);
        f.m.visible = false;
        r.v = Math.min(9, r.v + 0.45); // (every flake keeps the sled going)
        host.confetti.burst(new THREE.Vector3(f.x, r.y + r.h + 1.2, f.z), 0, { count: 12, speed: 3, up: 3, colors: [0xbff6ff, 0xffffff], life: 0.8, gravity: -6 });
        A.tone?.(660 * 2 ** (r.got.size / 12), 0.14, { type: 'triangle', vol: 0.12 });
      }
      for (const [i, sm] of this.snowmen.entries()) {
        if (!sm.on || r.bumped.has(i) || r.inBall || Math.hypot(r.x - sm.x, r.z - sm.z) > 0.95) continue;
        r.bumped.add(i);
        if (r.h > 0.8) {
          r.hats++;
          for (const h of sm.hats) h.visible = false;
          A.play('coin');
          host.game.ui.toast(t('sl.hat'), 1000);
          host.confetti.burst(new THREE.Vector3(sm.x, r.y + 2.1, sm.z), 0, { count: 16, speed: 4, up: 3, colors: [0x4c8bd6, 0xffd23f, 0xffffff], life: 0.9, gravity: -7 });
          continue;
        }
        r.v *= 0.55;
        sm.wob = 1;
        host.puffs.burst(new THREE.Vector3(sm.x, 1.0 + sm.m.position.y, sm.z), 0xffffff, { count: 16, speed: 4, size: 0.4 });
        A.play('boing');
      }
      const B = r.ball;
      if (B && (B.wait -= dt) <= 0) {
        if (!B.told) { B.told = true; host.game.ui.toast(t('sl.ball'), 1500); A.play('thud'); }
        B.v = Math.max(3.4, B.v - 0.28 * dt);
        B.s += (r.inBall ? r.v : B.v) * dt;
        if (r.inBall) B.s = r.s;
        B.roll += dt * B.v * 1.1;
        if (!r.inBall && B.s > r.s - 0.7 && r.h < 1.2) { r.inBall = true; r.v = 5; r.spin = 0; A.play('trap'); host.game.ui.toast(t('sl.caught'), 1600); }
      }
      // (stopping does not shake off the snowball: it is still coming)
      if ((!onRamp && r.v < 0.3 && (!B || r.inBall)) || r.s >= RUN) { if (B?.told && !r.inBall) { r.away = true; host.game.ui.toast(t('sl.escaped'), 1300); } this.finish(); }
      // a little spray of snow behind the sled
      if (r.v > 2 && r.h < 0.05 && Math.random() < 0.5) host.puffs.burst(new THREE.Vector3(r.x - r.dir.x * 0.6, r.y + 0.1, r.z - r.dir.z * 0.6), 0xffffff, { count: 1, speed: 1, up: 1, size: 0.25, life: 0.5 });
    } else {
      r.endT += dt;
      if (r.endT > 0.5 && inp?.aPressed) { this.lay(); this.start(); return; }
      if (r.endT > 0.5 && (inp?.bPressed || inp?.cPressed || r.endT > 5)) { this.leave(); return; }
    }
    // the bean rides on the sled (or goes round and round in the snowball)
    const slope = r.s > 0 && r.s < RAMP.len ? Math.atan2(RAMP.h, RAMP.len) : -Math.max(-0.4, Math.min(0.4, r.vy * 0.05));
    const turn = r.spin > 0 ? (1 - r.spin) * Math.PI * 2 : Math.sin(r.slip * 14) * r.slip * 0.8, roll = r.inBall && !r.done ? r.ball.roll : 0;
    const yaw = Math.atan2(-r.dir.z, r.dir.x) + turn;
    this.sled.position.set(r.x, r.y + r.h + (r.inBall ? 0.5 : 0), r.z);
    this.sled.rotation.set(0, yaw, -slope - roll);
    P.x = r.x; P.z = r.z; P.fy = r.y; P.y = r.y + r.h + 0.22 + (r.inBall && !r.done ? 0.5 : 0); P.fx = r.dir.x; P.fz = r.dir.z;
    P.ch.face(Math.cos(yaw), -Math.sin(yaw));
    P.moving = 0;
    this.ball.visible = !!r.ball?.told && !(r.done && r.endT > 0.25);
    if (this.ball.visible) {
      const q = at(Math.max(0, r.ball.s), r.inBall ? r.off : r.off * 0.8), size = 0.75 + Math.min(0.55, Math.max(0, r.ball.s) * 0.03);
      this.ball.scale.setScalar(size);
      this.ball.position.set(q.x, this.rampY(q.x, q.z) + size * 0.92, q.z);
      this.ball.rotation.set(0, Math.atan2(-q.dz, q.dx), 0);
      this.ball.children[0].rotation.z = -r.ball.roll;
    } else if (r.done && r.inBall && !r.burst) { r.burst = true; host.puffs.burst(new THREE.Vector3(r.x, r.y + 0.8, r.z), 0xffffff, { count: 34, speed: 5, up: 3, size: 0.42, life: 0.9 }); A.play('splat'); }
    host.hud.setPrompt(r.done ? (r.endT > 0.5 ? tFor(P.p, 'sl.again') : '') : tFor(P.p, 'sl.ride', { n: this.points }));
  }

  finish() {
    const host = this.host, r = this.ride, S = this.S;
    const n = this.points, best = S.sled.best || 0, L = S.sled.level || 0;
    r.done = true;
    r.endT = 0;
    S.sled.rides++;
    S.sled.best = Math.max(best, n);
    // enough points for this hill: the next one has more on it
    const up = L < 6 && n >= 7 + L;
    if (up) S.sled.level = L + 1;
    host.game.ui.toast(up ? t('sl.next', { n }) : n > best ? t('sl.best', { n }) : t('sl.end', { n, b: S.sled.best }), 2600);
    host.game.audio.play(n >= 4 ? 'fanfare' : 'star');
    const week = weekIndex();
    if (S.sled.week !== week) {
      // the first ride of the winter week: hot cocoa and a few coins
      S.sled.week = week;
      give(S, 'cocoa', 1);
      host.gotToast(t('isl.i.cocoa'));
      host.grant({ coins: 25 + r.got.size * 5 });
    }
    if (!S.deco.snowGlobe) host.addDeco('snowGlobe'); // a keepsake from the very first ride
    host.markDirty();
  }

  leave() {
    const host = this.host, P = host.player;
    this.ride = null;
    host.mode = 'walk';
    P.y = host.map.floorAt(P.x, P.z, host.save.unlocks.bridge);
    if (!host.map.walkable(P.x, P.z, 0.42, host.walkState)) host.unstick(P, host.walkState);
    this.ball.visible = false;
    this.lay(); // (the hill for the next ride)
    this.parkSled();
    for (const f of this.flakes) f.m.visible = true;
    host.hud.setPrompt('');
  }

  animate(dt, time) {
    if (!this.on) return;
    for (const [i, f] of this.flakes.entries()) {
      f.m.position.set(f.x, heightAt(f.x, f.z) + 0.9 + f.high + Math.sin(time * 2 + i) * 0.15, f.z);
      f.m.rotation.y += dt * 1.5;
    }
    for (const s of this.snowmen) {
      s.wob = Math.max(0, (s.wob || 0) - dt * 1.5);
      s.m.rotation.z = Math.sin(s.wob * 18) * s.wob * 0.25;
    }
  }
}
