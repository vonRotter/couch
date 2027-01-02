import * as THREE from 'three';
import { COLORS, PLAYER_COLORS, basic, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { makeGrumble } from '../../core/critters.js';
import { makeRaceCup, RIVAL_SKILL } from '../../core/racecup.js';
import { GATES, GATE_R, N, TUBE_R } from './courses.js';

// Space Race in free play: the Star Cup over three courses, grumble pilots in the empty places, star shots (C), and
// what the courses do to a ship: streams, the black hole's pull and sling, tunnel walls, and turning bars.

addStrings({
  en: {
    'sc.win': '{name} wins the Star Cup!', 'sc.course.0': 'The Candy Belt', 'sc.course.1': 'The Black Hole', 'sc.course.2': 'The Old Station',
    'sc.intro': 'Fly through the rings! The gold ring in the middle fills the tank',
    'sc.h.boost': 'Hold [A]: boost', 'sc.h.slide': 'Hold [B] in the bend: slide', 'sc.h.shot': '[C]: star shot!',
    'sc.bull': 'Bullseye!', 'sc.stream': 'Star stream!', 'sc.sling': 'Slingshot!', 'sc.hit': 'Hit!', 'sc.hole': 'Too close!',
  },
  no: {
    'sc.win': '{name} vinner stjernecupen!', 'sc.course.0': 'Godteribeltet', 'sc.course.1': 'Det svarte hullet', 'sc.course.2': 'Den gamle stasjonen',
    'sc.intro': 'Fly gjennom ringene! Gullringen i midten fyller tanken',
    'sc.h.boost': 'Hold [A]: turbo', 'sc.h.slide': 'Hold [B] i svingen: skli', 'sc.h.shot': '[C]: stjerneskudd!',
    'sc.bull': 'Blink!', 'sc.stream': 'Stjernestrøm!', 'sc.sling': 'Slynge!', 'sc.hit': 'Truffet!', 'sc.hole': 'For nær!',
  },
});

export const EYE_R = 2.6;
const SHOT = { speed: 120, life: 1.1, cost: 0.07, wait: 0.32 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

export const SpaceCup = {
  ...makeRaceCup({ list: 'ships', game: 'game.space', course: 'sc.course', win: 'sc.win' }),
  mapSpot: (s) => [s.pos.x, s.pos.z],

  addRivals() {
    const used = new Set(this.players.map((p) => PLAYER_COLORS.findIndex((c) => c.hex === p.color)));
    PLAYER_COLORS.map((c, i) => ({ ...c, i })).filter((c) => !used.has(c.i)).slice(0, Math.max(0, 6 - this.players.length)).forEach((c, n) => {
      const s = this.makeShip({ bot: true, color: c.hex, css: c.css, colorIndex: c.i, name: t(`kc.r${n}`) }, this.ships.length, { group: makeGrumble(c.hex), update() {} });
      s.skill = RIVAL_SKILL[n];
      this.ships.push(s);
    });
  },

  tell(s, key) { s.msg = key; s.msgT = this.time + 1.1; },

  // ---------- star shots ----------

  fire(s) {
    if (s.shotCd > 0 || s.energy < SHOT.cost || s.stunT > 0) return;
    s.shotCd = SHOT.wait;
    s.shot = true;
    s.energy -= SHOT.cost;
    const m = new THREE.Mesh(sharedGeo('spShot', () => new THREE.OctahedronGeometry(0.6).scale(0.7, 0.7, 2.4)), basic(s.p.color)), dir = this.forward(s);
    m.position.copy(s.pos).addScaledVector(dir, 2.6);
    this.scene.add(m);
    // a little help with aiming: the closest thing in a narrow cone
    let best = null, bc = 0.965;
    const look = (o, pos) => { const d = _a.copy(pos).sub(s.pos), l = d.length(); if (l < 95 && l > 3) { const k = d.dot(dir) / l; if (k > bc) { bc = k; best = o; } } };
    for (const o of this.ships) if (o !== s && !o.finished && o.safeT <= 0 && o.bubbleT <= 0) look(o, o.pos);
    if (!best) for (const r of this.rocks) if (r.small && r.dead <= 0) look(r, r.pos);
    this.shots.push({ m, dir, t: 0, owner: s, aim: best });
    if (!s.p.bot) this.game.audio.play('zap');
  },

  updateShots(dt) {
    for (const q of this.shots) {
      q.t += dt;
      if (q.aim?.pos && !(q.aim.dead > 0)) q.dir.lerp(_a.copy(q.aim.pos).sub(q.m.position).normalize(), Math.min(1, dt * 7)).normalize();
      q.m.position.addScaledVector(q.dir, SHOT.speed * dt);
      q.m.lookAt(_b.copy(q.m.position).add(q.dir));
      const p = q.m.position, ship = this.ships.find((o) => o !== q.owner && o.bubbleT <= 0 && o.pos.distanceTo(p) < 2.7), rock = !ship && this.rocks.find((r) => r.dead <= 0 && r.pos.distanceTo(p) < r.r + 1.2);
      if (ship) { this.stun(ship); if (!q.owner.p.bot) this.tell(q.owner, 'sc.hit'); }
      if (rock?.small) { rock.dead = 14; rock.m.visible = false; q.owner.energy = Math.min(1, q.owner.energy + 0.16); this.confetti.burst(rock.pos.clone(), COLORS.gold, { count: 14, speed: 9, size: 0.4 }); if (!q.owner.p.bot) this.game.audio.play('break'); }
      if (ship || rock || q.t > SHOT.life) { q.dead = true; this.scene.remove(q.m); if (rock && !rock.small) this.puffs.burst(p.clone(), 0xffffff, { count: 5, size: 0.5, life: 0.3 }); }
    }
    this.shots = this.shots.filter((q) => !q.dead);
  },

  /** Hit: the ship tumbles and loses speed for a moment. Nobody is hit twice in a row. */
  stun(s, sec = 0.9) {
    if (s.safeT > 0) return false;
    s.stunT = sec;
    s.safeT = sec + 5;
    s.vel.multiplyScalar(0.45);
    this.confetti.burst(s.pos.clone(), s.p.color, { count: 18, speed: 8, size: 0.4 });
    if (!s.p.bot) this.game.audio.play('dizzy');
    return true;
  },

  // ---------- what the course does ----------

  /** Extra top speed from streams and the black hole, and what is in the way. Returns the factor on the top speed. */
  courseForces(s, dt) {
    let k = 1;
    const i = s.idx, off = _a.copy(s.pos).sub(this.pts[i]), right = off.dot(this.sideV[i]), up = off.dot(this.upV[i]);
    const inStream = this.streams.some((q) => i > q.a - 6 && i < q.b + 4 && Math.hypot(right - q.off, up) < 4.4);
    if (inStream) { k = 1.4; s.energy = Math.min(1, s.energy + dt * 0.45); if (s.streamT <= 0 && !s.p.bot) { this.tell(s, 'sc.stream'); this.game.audio.play('whoosh'); } s.streamT = 0.8; }
    s.streamT -= dt;
    const h = this.hole;
    if (h && s.bubbleT <= 0) {
      const d = _b.copy(h.pos).sub(s.pos), l = d.length();
      if (l < h.reach) {
        const near = 1 - l / h.reach; // it pulls more the closer you are, and flings you on
        s.vel.addScaledVector(d.divideScalar(l), h.pull * near * near * 4 * dt);
        k = Math.max(k, 1 + near * 0.75);
        if (l < h.r + 17 && s.slingT <= 0) { if (!s.p.bot) { this.tell(s, 'sc.sling'); this.game.audio.play('whoosh'); } s.slingT = 3; }
        if (l < h.r) { if (!s.p.bot) this.tell(s, 'sc.hole'); this.rescue(s); }
      }
    }
    s.slingT -= dt;
    if (this.tunnels.some((q) => i > q.a && i < q.b) && Math.hypot(right, up) > TUBE_R - 1.7) { // the wall
      const r = Math.hypot(right, up), n = _c.set(0, 0, 0).addScaledVector(this.sideV[i], right / r).addScaledVector(this.upV[i], up / r);
      s.pos.addScaledVector(n, TUBE_R - 1.7 - r);
      const out = s.vel.dot(n);
      if (out > 0) s.vel.addScaledVector(n, -1.4 * out);
      s.vel.multiplyScalar(1 - dt * 1.2);
      if (s.bumpCd <= 0) { s.bumpCd = 0.4; if (!s.p.bot) this.game.audio.play('bump'); this.puffs.burst(s.pos.clone().addScaledVector(n, 1), 0xffd98a, { count: 6, size: 0.4, life: 0.3 }); }
    }
    for (const b of this.bars) {
      const d = _a.copy(s.pos).sub(b.pos), along = d.dot(this.tan[b.i]);
      if (Math.abs(along) > 1.7) continue;
      const dir = this.barDir(b, this.time, _b), on = d.dot(dir), away = Math.sqrt(Math.max(0, d.lengthSq() - along * along - on * on));
      if ((away < 1.8 && Math.abs(on) < TUBE_R) || d.length() < 2.6) this.stun(s, 0.7);
    }
    return k;
  },

  // ---------- the rivals ----------

  rivalInput(s, dt) {
    const out = { x: 0, y: 0, a: false, b: false, c: false }, ai = (s.ai ??= { t: 0, ox: 0, oy: 0, shoot: 6 + Math.random() * 8, lane: (this.ships.indexOf(s) % 6) * 1.05, miss: 0 }), k = s.skill, at = (i) => ((i % N) + N) % N;
    ai.t -= dt;
    if (ai.t <= 0) { const a = Math.random() * 6.28, r = (1 - k) * 5 * Math.random(); ai.t = 0.8 + Math.random(); ai.ox = Math.cos(a) * r + Math.cos(ai.lane) * 2.6; ai.oy = Math.sin(a) * r + Math.sin(ai.lane) * 2.6; }
    const speed = Math.max(12, s.vel.length()), look = at(s.idx + Math.round((9 + speed * 0.42) / this.step)), g = this.gates[s.next % GATES], toGate = at(g.idx - s.idx) * this.step;
    ai.miss = toGate > this.step * N * 0.6 ? ai.miss + dt : 0; // flew past the ring: back to the last one
    if (ai.miss > 1) { ai.miss = 0; this.rescue(s); return out; }
    let ox = ai.ox, oy = ai.oy;
    const stream = this.streams.find((q) => look > q.a - 14 && look < q.b - 6);
    if (stream && k > 0.25) { ox = stream.off; oy = 0; }
    const bar = this.bars.find((b) => { const d = at(b.i - s.idx) * this.step; return d > 0 && d < 46; });
    if (bar) { // aim beside where the bar will be when I get there
      const eta = (at(bar.i - s.idx) * this.step) / speed, d = this.barDir(bar, this.time + eta * (0.75 + k * 0.25), _b), c = d.dot(this.sideV[bar.i]), u = d.dot(this.upV[bar.i]), px = _a.copy(s.pos).sub(this.pts[s.idx]).dot(this.sideV[s.idx]), side = px * -u + 0.01 > 0 ? 1 : -1;
      ox = -u * 6.4 * side; oy = c * 6.4 * side;
    }
    const aim = this.beside(look, ox, oy, _c);
    if (g.moving && toGate < 60) aim.copy(g.pos).addScaledVector(g.tan, 5);
    else if (!bar && toGate < 26 && toGate > 0) { const l = Math.hypot(ox, oy), m = GATE_R - 2; if (l > m) this.beside(look, (ox * m) / l, (oy * m) / l, aim); }
    for (const r of this.rocks) { // round the rocks
      if (r.dead > 0) continue;
      const d = _a.copy(r.pos).sub(s.pos), l = d.length();
      if (l > 34 || l < 1) continue;
      const f = this.forward(s, _b), along = d.dot(f);
      if (along < 0) continue;
      const miss = d.addScaledVector(f, -along), ml = miss.length();
      if (ml < r.r + 2.6) { aim.addScaledVector(miss.divideScalar(ml || 1), -(r.r + 3.5 - ml) * 1.6); if (r.small && k > 0.3 && s.energy > 0.3) out.c = true; }
    }
    const d = aim.sub(s.pos), dy = wrap(Math.atan2(d.x, d.z) - s.yaw), dp = Math.atan2(d.y, Math.hypot(d.x, d.z)) - s.pitch;
    out.x = THREE.MathUtils.clamp(-dy * 3.4, -1, 1);
    out.y = THREE.MathUtils.clamp(dp * 3.4, -1, 1);
    out.a = Math.abs(dy) < 0.22 && s.energy > (ai.go ? 0.05 + (1 - k) * 0.55 : 0.35 + (1 - k) * 0.6) && !bar;
    ai.go = out.a;
    ai.shoot -= dt;
    if (ai.shoot <= 0 && s.energy > 0.4) {
      const f = this.forward(s, _b);
      if (this.ships.some((o) => o !== s && !o.finished && o.safeT <= 0 && (() => { const q = _a.copy(o.pos).sub(s.pos), l = q.length(); return l > 6 && l < 55 && q.dot(f) / l > 0.985; })())) { out.c = true; ai.shoot = 7 + (1 - k) * 12 * Math.random(); }
    }
    return out;
  },
};
