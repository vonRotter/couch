import * as THREE from 'three';
import { t } from '../../core/i18n.js';
import { markA11y } from '../../core/outline.js';
import { hourOf, give } from './save.js';
import { dayKey, dayIndex, dayRand } from './calendar.js';
import { heightAt, FIELD } from './map.js';
import { makePup, makeWarmStones, makeGlowDisc, freeFused } from './models12.js';

// The Cinderpup (from Soulspire, worlds.js): a little fire dog that lives by the cottage. It wanders about and naps, runs
// up when you come home, likes being petted (the first time each day it likes you a little more), has a name you pick, and
// comes for walks: it trots behind you, hops when you hop, and its tail lights the way after dark (a soft disc on the
// ground, not a real light). Friends since three days, it digs something up on a walk, once a day. At night it sleeps in
// its ring of warm stones.
// What later wins add: a stone glows for each rival sent away and its light reaches further; the last fight: a golden
// tail, a small hearth and two finds a day; level 10: it somersaults when you jump.
// Save (S.from.pup): { name, pts, day (petted last), with (on a walk), find: { day, n } }.

const NAMES = 4;
const BEHIND = 2.0; // how far behind you it trots (behind a crab friend, if one comes too)
const NIGHT = [21.5, 6.5];
const FRIEND = 3; // days petted before it digs things up
const FINDS = [['wildBerry', 2], ['oldcoin', 1], ['wood', 2], ['seaShell', 1], ['coins', 15], ['stone', 2], ['goldenAcorn', 1], ['mysterySeed', 1]];

const lerpAngle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;

export class EmberPup {
  constructor(host, worlds) {
    this.host = host;
    this.worlds = worlds;
    this.g = null;
    this.t = 0;
    this.trail = [];
    this.spots = null;
    this.greetT = 0;
    this.petT = 0;
    this.walkT = 0;
  }

  get F() { return this.worlds.F; }
  /** Its save part (mended if needed). */
  get P() {
    const F = this.F;
    if (!F.pup || typeof F.pup !== 'object') F.pup = {};
    const p = F.pup;
    if (!Number.isInteger(p.name) || p.name < 0 || p.name >= NAMES) p.name = -1;
    if (!(p.pts >= 0)) p.pts = 0;
    if (!p.find || typeof p.find !== 'object') p.find = { day: '', n: 0 };
    return p;
  }

  get name() { const n = this.P.name; return n < 0 ? t('pup.any') : t(`pup.name.${n}`); }
  has(e) { return this.worlds.has('soulspire', e); }
  /** Its bed. */
  get bed() { return this.worlds.at('soulspire'); }
  get friend() { return this.P.pts >= FRIEND; }
  night(h = this.host.forceHour ?? hourOf()) { return h >= NIGHT[0] || h < NIGHT[1]; }

  /** (Re)build it and its bed from what has come. */
  build() {
    const host = this.host, B = this.bed;
    freeFused(this.stones); this.stones?.removeFromParent();
    this.stones = makeWarmStones(['morrow', 'quill', 'tansy'].filter((id) => this.has(id)), this.has('spire'));
    this.stones.position.set(B.x, heightAt(B.x, B.z), B.z);
    markA11y(this.stones, 'item');
    host.scene.add(this.stones);
    if (this.g && this.grown !== this.has('spire')) { freeFused(this.g); this.g.removeFromParent(); this.g = null; }
    if (!this.g) {
      this.grown = this.has('spire');
      this.g = makePup(this.grown);
      this.g.scale.setScalar(1.3);
      markA11y(this.g, 'item');
      host.scene.add(this.g);
    }
    if (!this.disc) { this.disc = makeGlowDisc(0xffa040, 1); host.scene.add(this.disc); }
    if (this.x === undefined) { this.x = B.x; this.z = B.z; this.yaw = 0; this.state = 'home'; this.wait = 1; }
    if (!this.spots) {
      // where it potters about: clear spots near its bed (never the field)
      const field = (q) => q.x > FIELD.x0 - 1 && q.z > FIELD.z0 - 1.2 && q.z < FIELD.z0 + FIELD.rows * FIELD.size + 1;
      this.spots = [[0, 1.4], [-1.5, 0.4], [1.7, 0.2], [1.2, -2.2], [-1.2, -1.8]].map(([dx, dz]) => ({ x: B.x + dx, z: B.z + dz })).filter((q) => !field(q) && this.free(q.x, q.z));
      this.spots.push({ x: B.x, z: B.z });
    }
  }

  /** Can it stand here? */
  free(x, z) { return this.host.map.overlap(x, z, 0.28, this.host.walkState) <= 0 && heightAt(x, z) > -0.2; }

  /** On the spot next to you (a door, a trip: it was too far behind). */
  popTo(x, z, puff = true) {
    this.x = x; this.z = z; this.trail = [];
    if (puff) this.host.puffs.burst(new THREE.Vector3(x, heightAt(x, z) + 0.4, z), 0xffc080, { count: 8, speed: 3, size: 0.25 });
  }

  // ---------- [B] ----------

  interactions(P, out, nm) {
    if (!this.g?.visible) return false;
    const dx = this.x - P.x, dz = this.z - P.z, d = Math.hypot(dx, dz);
    if (d > 1.7) return false;
    const p = this.P, on = p.with;
    // on a walk it is always near: only when you turn to it (it never gets in the way of what you came to do)
    if (on && (d < 0.01 || (dx * P.fx + dz * P.fz) / d < 0.7)) return false;
    const name = this.name;
    if (p.name < 0) out.b = { text: nm('pup.h.hello'), fn: () => this.hello() };
    else if (this.petT > 0 && this.state !== 'sleep') out.b = { text: nm(on ? 'pup.h.home' : 'pup.h.come', { name }), fn: () => this.walk(!on) };
    else out.b = { text: nm(this.state === 'sleep' ? 'pup.h.wake' : 'pup.h.pet', { name }), fn: () => this.pet() };
    return true;
  }

  line(key, vars, extra = {}) { return { name: this.P.name < 0 ? t('pup.say') : this.name, css: '#d9583a', speaker: 'isl.pup', key, vars, ...extra }; }

  /** The first hello: what is it called? */
  hello() {
    const host = this.host;
    this.bark();
    this.face(host.player);
    host.say([this.line('pup.ask', null, {
      choices: Array.from({ length: NAMES }, (_, i) => `pup.name.${i}`),
      onChoice: (i) => {
        this.P.name = Math.max(0, Math.min(NAMES - 1, i));
        host.game.ui.toast(t('pup.t.named', { name: this.name }), 2400);
        this.pet();
      },
    })]);
  }

  pet() {
    const host = this.host, p = this.P, today = dayKey();
    const first = p.day !== today;
    this.face(host.player);
    this.petT = 6;
    host.emotes?.heartsAt(this.top(), first ? 4 : 1);
    host.game.audio.play('emoteHeart');
    if (this.state === 'sleep') { this.wag = 1.2; if (first) { p.day = today; p.pts++; host.markDirty(); } return; } // (softly: it sleeps on)
    this.wag = 2.4;
    this.hop = first ? 2 : 1;
    this.bark();
    if (first) { p.day = today; p.pts++; host.markDirty(); }
  }

  walk(on) {
    const host = this.host;
    this.P.with = on;
    this.petT = 0;
    this.trail = [];
    this.state = 'home';
    this.wait = 0;
    if (on) { this.hop = 2; this.walkT = 0; }
    this.bark();
    host.game.ui.toast(t(on ? 'pup.t.come' : 'pup.t.home', { name: this.name }), 1800);
    host.markDirty();
  }

  bark() {
    const A = this.host.game.audio;
    if (!A.ctx || A.muted) return;
    A.tone(520, 0.07, { type: 'triangle', vol: 0.09, slide: 1.5 });
    A.tone(620, 0.09, { type: 'triangle', vol: 0.08, slide: 1.35, delay: 0.12 });
  }

  top() { return new THREE.Vector3(this.x, heightAt(this.x, this.z) + 1.3, this.z); }
  face(P) { if (P) this.look = { yaw: Math.atan2(P.x - this.x, P.z - this.z), t: 2.2 }; }

  // ---------- what it reacts to ----------

  /** You jumped: it hops too, or somersaults (level 10). */
  onJump(P) {
    if (!this.g?.visible || this.state === 'sleep' || Math.hypot(P.x - this.x, P.z - this.z) > 6 || this.flip > 0) return;
    if (this.has('lvl10')) this.flip = 0.75; else this.hop = Math.max(this.hop || 0, 1);
  }

  /** An emote near it (island.reactToEmote): 1 when it answered. */
  onEmote(kind, P) {
    if (!this.g?.visible || this.state === 'sleep' || Math.hypot(P.x - this.x, P.z - this.z) > 7) return 0;
    this.face(P);
    if (kind === 'heart') this.host.emotes.heartsAt(this.top(), 2);
    else if (kind === 'dance') this.chase = 1.8; // it chases its tail
    else { this.wag = 2; this.hop = kind === 'laugh' ? 2 : 1; }
    if (kind === 'wave') this.bark();
    return 1;
  }

  /** On a walk, a friend digs something up: a while after you set out, on grass or sand, once a day (twice with the golden tail). */
  updateFind(dt, P) {
    const host = this.host, p = this.P, today = dayKey();
    if (this.dig > 0) {
      this.dig -= dt;
      if (Math.random() < dt * 14) host.puffs.burst(new THREE.Vector3(this.x, heightAt(this.x, this.z) + 0.15, this.z), 0xc09a6a, { count: 2, speed: 2.4, up: 2, size: 0.18, life: 0.5 });
      if (this.dig <= 0) this.found();
      return;
    }
    if (p.find.day !== today) p.find = { day: today, n: 0 };
    if (!this.friend || p.find.n >= (this.has('spire') ? 2 : 1)) return;
    if (P.moving > 0.1) this.walkT += dt;
    if (this.walkT > 25 && P.moving < 0.1 && host.mode === 'walk' && Math.hypot(P.x - this.x, P.z - this.z) < 4 && host.map.pathDist(this.x, this.z) > 0.8 && !host.map.deckAt(this.x, this.z, true)) { this.walkT = 0; this.dig = 1.5; host.game.audio.play('land'); }
  }

  found() {
    const host = this.host, p = this.P, S = host.save;
    p.find.n++;
    const [id, n] = FINDS[Math.floor(dayRand(`pup:${dayIndex()}:${p.find.n}`) * FINDS.length)];
    if (id === 'coins') { S.coins += n; host.coinToast(n); host.game.audio.play('coin'); } else give(S, id, n);
    host.game.ui.toast(t('pup.t.found', { name: this.name, item: id === 'coins' ? t('isl.t.coins', { n }) : `${n > 1 ? `${n} ` : ''}${t(`isl.i.${id}`)}` }), 2600);
    host.confetti.burst(this.top(), 0, { count: 18, speed: 4, up: 4, life: 1, gravity: -7, colors: [0xffd23f, 0xffa030, 0xffffff] });
    host.game.audio.play('star');
    this.hop = 2;
    host.markDirty();
  }

  // ---------- every frame ----------

  /** Step toward (tx, tz); false when it is there, or something is in the way. */
  step(tx, tz, speed, dt, free = true) {
    const dx = tx - this.x, dz = tz - this.z, d = Math.hypot(dx, dz);
    if (d < 0.08) return false;
    const s = Math.min(d, speed * dt), a = Math.atan2(dx, dz);
    for (const turn of free ? [0, 0.7, -0.7, 1.4, -1.4] : [0]) {
      const nx = this.x + Math.sin(a + turn) * s, nz = this.z + Math.cos(a + turn) * s;
      if (free && !this.free(nx, nz) && this.free(this.x, this.z)) continue;
      this.x = nx; this.z = nz;
      this.yaw = lerpAngle(this.yaw, a + turn, Math.min(1, dt * 10));
      this.run = Math.min(1, s / dt / 5);
      return true;
    }
    return false;
  }

  update(dt) {
    if (!this.g) return;
    const host = this.host, P = host.player, p = this.P;
    const away = !!host.isle2?.here() || host.mode === 'sail';
    this.g.visible = !away && !(p.with && host.indoors);
    this.disc.visible = false;
    if (!this.g.visible) return;
    this.t += dt;
    this.run = 0;
    for (const k of ['petT', 'wag', 'greetT', 'flip', 'chase']) this[k] = Math.max(0, (this[k] || 0) - dt);
    const near = P ? Math.hypot(P.x - this.x, P.z - this.z) : 99;
    if (p.with && P) this.updateWalk(dt, P, near);
    else this.updateHome(dt, P, near);
    this.pose(dt, P, near);
  }

  updateWalk(dt, P, near) {
    const host = this.host;
    this.state = 'walk';
    if (this.dig > 0 || host.camView) { this.updateFind(dt, P); return; }
    const last = this.trail[this.trail.length - 1];
    if (!last || Math.hypot(P.x - last.x, P.z - last.z) > 0.25) this.trail.push({ x: P.x, z: P.z });
    if (this.trail.length > 48) this.trail.shift();
    let back = host.crabs?.follower ? BEHIND + 1.1 : BEHIND, k = this.trail.length - 1, px = P.x, pz = P.z;
    for (; k > 0 && back > 0; k--) {
      const a = this.trail[k - 1], d = Math.hypot(a.x - px, a.z - pz), f = d > back ? back / d : 1;
      px += (a.x - px) * f; pz += (a.z - pz) * f; back -= d;
    }
    if (near > 13) { const q = this.behind(P); this.popTo(q.x, q.z); near = 0; }
    else if (back <= 0) this.step(px, pz, near > 4 ? 8.5 : Math.min(8, 2.2 + near * 2), dt, false); // (the way you came: always free)
    else if (near < 0.9) this.step(this.x * 2 - P.x, this.z * 2 - P.z, 2, dt); // a step out of your way
    this.updateFind(dt, P);
  }

  /** A free spot close behind you. */
  behind(P) {
    for (const [f, s] of [[-1.5, 0], [-1, 1], [-1, -1], [0, 1.4], [0, -1.4]]) { const q = { x: P.x + P.fx * f - P.fz * s, z: P.z + P.fz * f + P.fx * s }; if (this.free(q.x, q.z)) return q; }
    return { x: P.x, z: P.z };
  }

  updateHome(dt, P, near) {
    const host = this.host, B = this.bed, fromBed = Math.hypot(this.x - B.x, this.z - B.z);
    if (this.night()) {
      if (fromBed > 25) { this.x = B.x; this.z = B.z; }
      if (fromBed > 0.15 && this.state !== 'sleep') { if (!this.step(B.x, B.z, 2.4, dt)) { this.x = B.x; this.z = B.z; } } else if (this.state !== 'sleep') { this.state = 'sleep'; this.zz = 2; }
      if (this.state === 'sleep' && near < 9 && (this.zz -= dt) <= 0) { this.zz = 5; host.emotes?.floatText(this.top(), t('pup.sleepy'), { css: '#ffb060' }); }
      return;
    }
    if (this.state === 'sleep' || this.state === 'walk') { this.state = 'home'; this.wait = 0.5; }
    if (fromBed > 22) { this.popTo(B.x, B.z, false); return; } // (it ran all the way home)
    // you are home! It runs up to you, once in a while
    if (P && host.mode === 'walk' && near < 7 && near > 1.5 && this.greetT <= 0 && !host.indoors) {
      if (this.step(P.x, P.z, 5.5, dt) && near > 1.7) return;
      this.greetT = 75; this.hop = 2; this.wag = 3; this.wait = 5; this.face(P);
      this.bark();
      return;
    }
    if (near < 2.6) { if (this.wait < 2) this.wait = 2; this.face(P); } // it stays while you are close
    if (this.wait > 0) { this.wait -= dt; return; }
    if (!this.to) this.to = this.spots[Math.floor(Math.random() * this.spots.length)];
    if (!this.step(this.to.x, this.to.z, 1.9, dt)) { this.to = null; this.wait = 3 + Math.random() * 5; if (Math.random() < 0.3) this.chase = 1.6; }
  }

  pose(dt, P, near) {
    const u = this.g.userData, T = this.t, asleep = this.state === 'sleep', y = heightAt(this.x, this.z);
    if (this.look) { this.look.t -= dt; if (this.run < 0.1) this.yaw = lerpAngle(this.yaw, this.look.yaw, Math.min(1, dt * 7)); if (this.look.t <= 0) this.look = null; }
    if (asleep) this.yaw = lerpAngle(this.yaw, 0.9, Math.min(1, dt * 3));
    if (this.chase > 0) this.yaw += dt * 9;
    // little hops
    let up = 0;
    if (this.hop > 0) { this.hop = Math.max(0, this.hop - dt * 2.6); up = Math.abs(Math.sin(this.hop * Math.PI)) * 0.34; }
    const stride = Math.sin(T * 15) * this.run;
    const sit = this.run < 0.05 && !asleep && !(this.hop > 0) && !(this.dig > 0) && !(this.chase > 0);
    this.sit = THREE.MathUtils.lerp(this.sit || 0, sit ? 1 : 0, Math.min(1, dt * 6));
    const flip = this.flip > 0 ? 1 - this.flip / 0.75 : 0;
    this.g.position.set(this.x, y + 0.01 + up + Math.sin(flip * Math.PI) * 0.95, this.z);
    this.g.rotation.set(0, this.yaw, 0);
    u.body.rotation.x = -this.sit * 0.42 - flip * Math.PI * 2 + (this.dig > 0 ? 0.35 : 0) + stride * 0.06;
    u.body.position.y = asleep ? 0.2 : 0.34 + Math.abs(stride) * 0.05 - this.sit * 0.03;
    u.front.rotation.x = asleep ? -1.3 : this.dig > 0 ? Math.sin(T * 26) * 0.7 : stride * 0.85 + this.sit * 0.4;
    u.back.rotation.x = asleep ? 1.3 : -stride * 0.85 - this.sit * 0.9;
    u.head.rotation.x = asleep ? 0.75 : this.dig > 0 ? 0.4 : this.sit * 0.36 + Math.sin(T * 1.7) * 0.05;
    u.head.rotation.z = !asleep && near < 3 && sit ? Math.sin(T * 0.8) * 0.16 : 0; // it tilts its head at you
    // the flame: it flickers, wags, and burns low while it sleeps
    const wag = asleep ? 0 : this.wag > 0 ? Math.sin(T * 22) * 0.75 : Math.sin(T * 7) * 0.2;
    u.tail.rotation.z = wag;
    const low = asleep ? 0.55 + Math.sin(T * 1.6) * 0.06 : 1;
    u.tail.scale.set(low * (1 + Math.sin(T * 17) * 0.07), low * (1 + Math.sin(T * 12.3) * 0.16), low);
    const s = asleep ? 1 + Math.sin(T * 1.6) * 0.02 : 1;
    this.g.scale.set(1.3 * s, 1.3 * s, 1.3 * s);
    // its light on the ground after dark
    const dark = this.host.night || 0;
    if (dark > 0.05) {
      const D = this.disc, r = (asleep ? 1.6 : 2.1) + 0.45 * ['morrow', 'quill', 'tansy'].filter((id) => this.has(id)).length + (this.grown ? 0.5 : 0);
      D.visible = true;
      D.position.set(this.x, y + 0.05, this.z);
      D.scale.setScalar(r * (1 + Math.sin(T * 5) * 0.02));
      D.material.opacity = 0.55 * dark * (asleep ? 0.75 : 1);
    }
  }
}
