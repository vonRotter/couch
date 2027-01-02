import * as THREE from 'three';
import { MiniGame } from '../core/minigame.js';
import { Character } from '../core/character.js';
import { makeGrumble } from '../core/critters.js';
import { toon, sharedGeo } from '../core/palette.js';
import { addLights } from '../core/world.js';
import { t, tFor } from '../core/i18n.js';
import { esc } from '../core/ui.js';
import { say } from '../core/voice.js';
import { shakeScale } from '../core/assist.js';
import { TeamPicker, TEAM_COLORS, TEAM_CSS, TEAM_SYMBOLS } from '../core/teams.js';
import { VotePicker, VOTES } from '../core/vote.js';
import { MAN, keepOut, circles, middle, push, haul, apart, reach, inside, gripAt, outOf } from './moving/carry.js';
import { buildStreet, streetMap, STREET_IDS, indoors, HX, HZ } from './moving/streets.js';
import { THINGS, OF, worth, makeThing, GOLD_WORTH } from './moving/things.js';
import { think } from './moving/bots.js';
import './moving/strings.js';

// Moving Day: two teams, two houses, and a removal van in the street between them. What stands on the floor at home when
// the clock stops is what you have. Small things are carried over the head and can be thrown (over the walls, to a friend);
// middling ones are heavy; long ones are dragged by one or carried by two, one at each end, and have to be turned to get
// through a door. Nothing is safe: the neighbours may fetch it back, and a shove makes anybody drop what they hold.
// carry.js has the rules, streets.js and things.js what it looks like, bots.js the grumbles.

const SPEED = 7.2, DASH = 15, WAVE = 9, GOLD_AT = 30, OVERTIME = 40;
const PACE = { small: 0.86, middling: 0.56, one: 0.3, two: 0.68 };
const SKILLS = [0.15, 0.5, 0.85];
const any = (l) => l[Math.floor(Math.random() * l.length)];
const _v = new THREE.Vector3();

export class MovingScene extends MiniGame {
  constructor(game, opts) {
    super(game, opts);
    this.opts = opts;
    this.camera.fov = 40;
    this.score = [0, 0];
    this.things = []; this.ents = [];
    this.match = 0;
    this.setStreet(opts.street || 'garden');
    this.ents = this.players.map((p, i) => this.makePlayer(p, i % 2));
    this.lineUp();
    this.frame();
    game.audio.playMusic('party');
    this.state = 'teams';
    this.vote(opts);
  }

  retryOptions() { return { key: this.key, length: this.matchTime, street: this.street }; }

  /** Which street, and for how long; a game night has chosen already. */
  vote(opts) {
    const time = () => {
      const on = (v) => { this.picker = null; this.matchTime = this.timeLeft = v; this.openTeamPicker(); };
      if (opts.length) on(opts.length); else this.picker = new VotePicker(this, { title: () => t('game.moving'), vote: VOTES.length(150), onDone: on });
    };
    if (opts.street) { time(); return; }
    this.picker = new VotePicker(this, {
      title: () => t('game.moving'),
      vote: { question: () => t('moving.street'), def: 'garden', options: STREET_IDS.map((id) => ({ value: id, label: () => t(`moving.s.${id}`), note: () => t(`moving.s.${id}.d`) })) },
      onDone: (id) => { this.setStreet(id); this.lineUp(); time(); },
    });
  }

  setStreet(id) {
    if (this.street === id) return;
    this.street = id;
    for (const p of [...this.things]) this.remove(p);
    if (this.place) { const old = this.place; for (const g of [old.g, old.van.g]) { this.scene.remove(g); g.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); if (o.material?.map) { o.material.map.dispose(); o.material.dispose(); } }); } this.scene.background?.dispose?.(); } else this.lights();
    this.map = streetMap(id);
    this.place = buildStreet(id);
    this.scene.add(this.place.g, this.place.van.g);
    this.scene.background = this.place.sky();
    this.place.van.open(this.vanOpen = 0);
  }

  lights() { addLights(this.scene, { size: 27, dir: new THREE.Vector3(-0.35, 1, 0.4) }); }

  makePlayer(p, team, skill = 0.5) {
    const ch = p ? new Character(p.color, { hat: p.hat, animal: p.animal }) : { group: makeGrumble(TEAM_COLORS[team]), update() {}, face() {}, squash() {}, yaw: 0 };
    if (!p) ch.group.scale.setScalar(1.35);
    const ring = new THREE.Mesh(sharedGeo('teamRing', () => new THREE.RingGeometry(0.55, 0.78, 24)), toon(TEAM_COLORS[team]));
    ring.rotation.x = -Math.PI / 2;
    const mark = new THREE.Mesh(sharedGeo('mvMark', () => new THREE.RingGeometry(0.86, 1, 32)), toon(p ? p.color : 0xffffff)); // round what [B] would lift
    mark.rotation.x = -Math.PI / 2; mark.visible = false;
    this.scene.add(ch.group, ring, mark);
    return {
      p, bot: !p, ch, ring, mark, team, skill, x: 0, z: 0, y: 0, vx: 0, vz: 0, dirX: 0, dirZ: 1, ix: 0, iz: 0,
      held: null, end: 0, blend: 0, dashT: 0, dashCd: 0, dizzy: 0, safe: 0, heaveT: 0, points: 0, shoves: 0, two: 0, stole: 0,
      get name() { return p ? p.name : t('moving.helper'); },
      css: p ? p.css : TEAM_CSS[team],
    };
  }

  setTeam(e, team) { e.team = team; e.ring.material = toon(TEAM_COLORS[team]); }

  openTeamPicker() {
    this.picker = new TeamPicker(this, {
      title: () => t('game.moving'), ents: this.ents,
      setTeam: (e, team) => this.setTeam(e, team),
      onChange: () => this.lineUp(),
      onDone: () => { this.picker = null; this.fill(); this.begin(); this.intro(t('game.moving'), t('moving.intro')); },
    });
    this.lineUp();
  }

  onLanguage() { this.picker?.render(); }

  /** At least two on each team, and as many on both. Everybody on one team: three jobs against better and better movers. */
  fill() {
    const n = [0, 1].map((tm) => this.ents.filter((e) => e.team === tm).length), want = Math.max(2, ...n);
    this.foe = n[0] === 0 ? 0 : n[1] === 0 ? 1 : -1;
    this.cup = this.foe >= 0;
    if (this.cup) { this.matchTime = Math.min(this.matchTime, 90); this.timeLeft = this.matchTime; }
    for (const tm of [0, 1]) for (let i = n[tm]; i < want; i++) this.ents.push(this.makePlayer(null, tm, this.cup && tm === this.foe ? SKILLS[this.match] : 0.5));
  }

  teamName(tm) { return this.cup && tm === this.foe ? t(`moving.foe.${this.match}`) : t(`ball.team.${tm}`); }

  lineUp() {
    for (const tm of [0, 1]) {
      const m = this.ents.filter((e) => e.team === tm), s = tm ? 1 : -1;
      m.forEach((e, i) => { Object.assign(e, { x: s * (4.6 - (i % 2) * 1.2), z: -4 + ((i + 0.5) * 11) / m.length, vx: 0, vz: 0, dirX: -s, dirZ: 0, held: null, dizzy: 0, safe: 0, dashT: 0, brain: null }); keepOut(e, MAN, this.map); e.ch.face(-s, 0); e.ch.yaw = e.ch.targetYaw ?? 0; this.draw(e, 0); });
    }
  }

  /** What is in the street from the start: the same for both sides. */
  begin() {
    for (const p of [...this.things]) this.remove(p);
    this.score = [0, 0];
    this.timeLeft = this.matchTime;
    this.overtime = this.goldCame = this.putSaid = false;
    this.waveT = WAVE;
    this.queue = [];
    const n = this.ents.length, small = [any(OF('small')), any(OF('small'))], long = any(OF('long')), mid = any(OF('middling')), x = this.map.water ? 3.4 : 2.7;
    for (const s of [-1, 1]) {
      this.add(small[0], s * x, -4.2); this.add(mid, s * x, 0.3); this.add(long, s * x, 5.2, Math.PI / 2);
      if (n > 4) this.add(small[1], s * x, -2.2);
    }
    this.lineUp();
  }

  // ---------- furniture ----------

  add(kind, x, z, a = 0) {
    const T = THINGS[kind], model = makeThing(kind), disc = new THREE.Mesh(sharedGeo('mvDisc', () => new THREE.CircleGeometry(1, 28)), toon(TEAM_COLORS[0], { transparent: true, opacity: 0.45 }));
    const free = new THREE.Mesh(sharedGeo('mvFree', () => new THREE.RingGeometry(0.42, 0.6, 24)), toon(0xffffff));
    for (const m of [disc, free]) { m.rotation.x = -Math.PI / 2; m.visible = false; }
    const p = { kind, size: T.size, r: T.r, h: T.h, len: T.len || 0, pts: worth(kind), x, z, a, y: 0, vx: 0, vz: 0, vy: 0, va: 0, fly: false, wet: 0, by: null, hold: [null, null], home: -1, last: -1, mover: null, two: false, pair: null, thrower: null, flyT: 0, model, disc, free, pop: 0, tilt: 0 };
    if (p.len) { const c = (Math.cos(a) * p.len) / 2, s = (-Math.sin(a) * p.len) / 2; Object.assign(p, { ax: x - c, az: z - s, bx: x + c, bz: z + s }); }
    this.scene.add(model, disc, free);
    this.things.push(p);
    this.drawThing(p, 0);
    return p;
  }

  remove(p) {
    this.things.splice(this.things.indexOf(p), 1);
    this.scene.remove(p.model, p.disc, p.free);
    p.model.geometry.dispose();
  }

  /** The end of a long thing that is free, and nearest to somebody. */
  freeEnd(p, e) {
    const ends = [0, 1].filter((i) => !p.hold[i]).map((i) => ({ i, ...gripAt(p, i) }));
    return ends.sort((a, b) => Math.hypot(a.x - e.x, a.z - e.z) - Math.hypot(b.x - e.x, b.z - e.z))[0] || null;
  }

  /** What somebody would lift now. */
  near(e) {
    let best = null, d = 0.75;
    for (const p of this.things) {
      if (p.fly || p.wet || p.by || (p.hold[0] && p.hold[1])) continue;
      const q = reach(p, e.x + e.dirX * 0.25, e.z + e.dirZ * 0.25) + (p.home === e.team ? 0.2 : 0);
      if (q < d && !this.map.walls.some((w) => !w.water && between(w, e, middleNear(p, e)))) { d = q; best = p; }
    }
    return best;
  }

  lift(e) {
    const p = this.near(e);
    if (!p) { e.ch.squash(0.9); return; }
    if (p.size === 'long') {
      const end = this.freeEnd(p, e), other = p.hold[1 - end.i];
      p.hold[end.i] = e; e.end = end.i;
      if (!other) p.two = false; else if (other.team === e.team) { p.two = true; this.game.audio.play('join'); }
    } else { p.by = e; p.va = 0; }
    Object.assign(e, { held: p, fromX: e.x, fromZ: e.z, blend: 1, vx: 0, vz: 0 });
    if (p.home >= 0) this.takeOut(p, e);
    e.ch.squash(0.75);
    this.game.audio.play('pop');
  }

  /** It leaves the floor it stood on: no longer anybody's. */
  takeOut(p, e) {
    const tm = p.home;
    p.home = -1;
    this.count();
    if (e && e.team !== tm) { p.stolen = e; this.pop(p, `-${p.pts}`, tm); this.game.audio.play('dizzy'); }
  }

  /** Let go of it, where it is. */
  put(e, { thrown = false } = {}) {
    const p = e.held;
    if (!p) return null;
    e.held = null;
    if (p.size === 'long') { p.hold[e.end] = null; p.mover = e; if (!thrown) this.game.audio.play('land'); return p; }
    p.by = null; p.mover = e;
    if (thrown) return p;
    const d = p.r + MAN + 0.05; // in front of you, unless a wall is there
    p.x = e.x; p.z = e.z;
    for (let i = 1; i <= 6; i++) { const q = { x: e.x + (e.dirX * d * i) / 6, z: e.z + (e.dirZ * d * i) / 6 }; if (this.map.walls.some((w) => outOf(w, q.x, q.z, p.r * 0.9))) break; p.x = q.x; p.z = q.z; }
    p.fly = true; p.flyT = 1; p.y = 0.7; p.vx = p.vz = 0; p.vy = 0; p.thrower = null;
    e.ch.squash(1.2);
    this.game.audio.play('land');
    return p;
  }

  throwIt(e) {
    const p = e.held;
    if (p.size === 'long') { // both at once: one, two, three!
      const o = p.hold[1 - e.end];
      e.heaveT = o?.bot && o.team === e.team ? 0.1 : 0.45;
      e.ch.squash(0.8);
      if (!o || o.team !== e.team || (!o.bot && o.heaveT <= 0)) return;
      let x = e.ix + o.ix, z = e.iz + o.iz, l = Math.hypot(x, z);
      if (l < 0.3) { x = e.dirX; z = e.dirZ; l = Math.hypot(x, z) || 1; }
      for (const q of [e, o]) { this.put(q, { thrown: true }); q.ch.squash(1.35); q.heaveT = 0; }
      Object.assign(p, { fly: true, flyT: 0, y: 0.5, vx: (x / l) * 8.5, vz: (z / l) * 8.5, vy: 4, thrower: e, two: true, pair: [e, o] });
      this.game.audio.play('whoosh');
      const m = middle(p); this.say(_v.set(m.x, 2.4, m.z), t('moving.heave'));
      return;
    }
    this.put(e, { thrown: true });
    e.threw = true;
    const small = p.size === 'small', v = small ? 10 : 6;
    Object.assign(p, { x: e.x, z: e.z, y: 1.4, fly: true, flyT: 0, vx: e.dirX * v + e.vx * 0.25, vz: e.dirZ * v + e.vz * 0.25, vy: small ? 5.6 : 4.2, va: small ? 7 : 2, thrower: e });
    e.ch.squash(1.35);
    this.game.audio.play('whoosh');
  }

  /** Somebody is bowled over: they drop what they hold, and see stars for a moment. */
  bowl(e, dx, dz, by) {
    if (e.safe > 0) return false;
    const p = e.held;
    if (p) { const q = this.put(e, { thrown: p.size !== 'long' }); if (q.size !== 'long') Object.assign(q, { x: e.x, z: e.z, y: 1.3, fly: true, flyT: 0.3, vx: dx * 3, vz: dz * 3, vy: 4, va: 3, thrower: null }); }
    Object.assign(e, { vx: dx * 7, vz: dz * 7, dizzy: 0.7, safe: 2, dashT: 0 });
    e.ch.squash(0.6);
    if (by) by.shoves++;
    this.game.audio.play('bump');
    this.puffs.burst(_v.set(e.x, 0.9, e.z).clone(), 0xffffff, { count: 8, size: 0.3, life: 0.4 });
    this.shake = 0.15;
    return true;
  }

  /** Over the head of somebody new to it: one thing at a time. First until they have carried something home; then throwing and shoving, when there is use for it. */
  hint(e, near) {
    const p = e.held, H = this.map.homes[e.team];
    let key = null;
    if (e.bot || this.state !== 'play' || this.stopped) key = null;
    else if (e.knows) {
      if (p?.size === 'small' && !e.threw) key = 'moving.h.throw';
      else if (!p && !e.shoves && this.ents.some((q) => q.team !== e.team && q.held && Math.hypot(q.x - e.x, q.z - e.z) < 3)) key = 'moving.h.shove';
    } else {
      if (!p) key = near ? 'moving.h.lift' : null;
      else if (inside(p.size === 'long' ? p : { x: e.x, z: e.z, r: 0.5 }, H)) key = 'moving.h.put';
      else key = p.size === 'long' && !(p.hold[0] && p.hold[1]) ? 'moving.h.help' : 'moving.h.home';
    }
    if (key !== e.hintKey) { e.hintKey = key; e.hintEl?.remove(); e.hintEl = null; if (key) { e.hintEl = this.game.ui.label('label mv-hint'); e.hintEl.style.cssText = `--c:${e.css}`; e.hintEl.textContent = tFor(e.p, key, { team: this.teamName(e.team) }); } }
    if (e.hintEl) this.game.ui.place(e.hintEl, _v.set(e.x, p && p.size !== 'long' ? 3.1 : 1.9, e.z), this.camera);
  }

  /** Who has how much: what stands on the floor at home. */
  count() { this.score = [0, 1].map((tm) => this.things.reduce((n, p) => n + (p.home === tm ? p.pts : 0), 0)); }

  settle(p) {
    for (const tm of [0, 1]) {
      if (!inside(p, this.map.homes[tm])) continue;
      if (p.home === tm) return;
      p.home = tm;
      this.count();
      p.pop = 1;
      const e = p.mover;
      if (e && e.team === tm && p.last !== tm) {
        const both = p.two ? p.pair.filter((q) => q.team === tm) : [e];
        for (const q of both) { q.knows = true; q.points += p.pts; if (p.two) q.two++; if (p.last === 1 - tm) q.stole++; }
      }
      p.last = tm;
      this.pop(p, `+${p.pts}`, tm);
      this.game.audio.play(p.pts > 2 ? 'star' : 'coin');
      const m = middle(p);
      this.confetti.burst(new THREE.Vector3(m.x, 0.6, m.z), 0, { count: 8 + p.pts * 5, speed: 5, up: 5, colors: [TEAM_COLORS[tm], 0xffffff], life: 0.9 });
      if (this.overtime && this.state === 'play' && this.score[0] !== this.score[1]) this.stop();
      return;
    }
    if (p.home >= 0) { p.home = -1; this.count(); } // (pushed out of the door)
  }

  pop(p, text, tm) { const m = middle(p); this.say(_v.set(m.x, 1.9, m.z), text, TEAM_CSS[tm], 'big'); }

  /** A word that floats up from a spot in the street. */
  say(pos, text, css = '#3a2418', cls = '') {
    const el = this.game.ui.label('label mv-pop'), at = pos.clone();
    el.style.cssText = `color:${css};font-weight:700;font-size:${cls === 'big' ? 'clamp(28px,3vw,52px)' : 'clamp(18px,1.8vw,30px)'};-webkit-text-stroke:0;text-shadow:0 0 4px #fff,0 0 8px #fff,0 2px 0 #fff;background:none;box-shadow:none;border:0`;
    el.textContent = text;
    (this.pops ||= []).push({ el, at, t: 0 });
  }

  // ---------- the people ----------

  control(e, dt) {
    const on = this.state === 'play' && !this.stopped;
    let c = { ix: 0, iz: 0, a: false, b: false };
    if (on && e.bot) c = think(this, e, dt);
    else if (on) { const d = this.input(e.p); if (d) c = { ix: d.x, iz: -d.y, a: d.aPressed, b: d.bPressed }; }
    const l = Math.hypot(c.ix, c.iz);
    if (l > 1) { c.ix /= l; c.iz /= l; }
    e.dizzy -= dt; e.safe -= dt; e.dashCd -= dt; e.heaveT -= dt;
    if (e.dizzy > 0) c = { ix: 0, iz: 0, a: false, b: false };
    e.ix = c.ix; e.iz = c.iz;
    if (l > 0.2 && e.dizzy <= 0) { e.dirX = e.ix / (Math.hypot(e.ix, e.iz) || 1); e.dirZ = e.iz / (Math.hypot(e.ix, e.iz) || 1); }
    if (c.b) { if (e.held) this.put(e); else this.lift(e); } else if (c.a) {
      if (e.held) this.throwIt(e);
      else if (e.dashCd <= 0) { Object.assign(e, { dashT: 0.2, dashCd: 1, vx: e.dirX * DASH, vz: e.dirZ * DASH }); e.ch.squash(0.8); this.game.audio.play('dash'); }
    }
  }

  walk(e, dt) {
    const p = e.held;
    if (p?.size === 'long') return; // (the thing says where they are)
    const ice = indoors(e.x, e.z) ? 1 : this.map.ice, sp = SPEED * (e.bot ? 0.6 + 0.4 * e.skill : 1) * (p ? PACE[p.size] : 1), acc = (e.dizzy > 0 ? 14 : 48) * ice * dt;
    if (e.dashT > 0) e.dashT -= dt;
    else { e.vx += THREE.MathUtils.clamp(e.ix * sp - e.vx, -acc, acc); e.vz += THREE.MathUtils.clamp(e.iz * sp - e.vz, -acc, acc); }
    e.x += e.vx * dt; e.z += e.vz * dt;
    for (const q of this.things) { // round what stands there; small things give a little
      if (q.fly || q.wet || q.by || q.hold.includes(e)) continue;
      const give = q.size === 'small' ? 0.4 : q.size === 'middling' ? 0.15 : 0;
      for (const c of circles(q)) {
        const dx = e.x - c.x, dz = e.z - c.z, d = Math.hypot(dx, dz) || 1e-4, over = c.r + MAN - 0.08 - d;
        if (over > 0) { e.x += (dx / d) * over * (1 - give); e.z += (dz / d) * over * (1 - give); if (give) push(q, c.t, (-dx / d) * over * give, (-dz / d) * over * give); }
      }
    }
    keepOut(e, MAN, this.map);
  }

  meet() {
    for (let i = 0; i < this.ents.length; i++) for (let j = i + 1; j < this.ents.length; j++) {
      const a = this.ents[i], b = this.ents[j], dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz) || 1e-4;
      if (a.team !== b.team && d < 1.15) {
        if (a.dashT > 0 && this.bowl(b, dx / d, dz / d, a)) { a.vx *= 0.2; a.vz *= 0.2; a.dashT = 0; }
        if (b.dashT > 0 && this.bowl(a, -dx / d, -dz / d, b)) { b.vx *= 0.2; b.vz *= 0.2; b.dashT = 0; }
      }
      if (d < MAN * 2) {
        const over = MAN * 2 - d, fa = a.held?.size === 'long' ? 0 : 1, fb = b.held?.size === 'long' ? 0 : 1, n = fa + fb || 1;
        a.x -= (dx / d) * over * (fa / n); a.z -= (dz / d) * over * (fa / n); b.x += (dx / d) * over * (fb / n); b.z += (dz / d) * over * (fb / n);
      }
    }
  }

  // ---------- the things ----------

  moveThing(p, dt) {
    if (p.by) { p.x = p.by.x; p.z = p.by.z; return; }
    if (p.wet) { this.float(p, dt); return; }
    if (p.size === 'long' && (p.hold[0] || p.hold[1])) {
      const n = (p.hold[0] ? 1 : 0) + (p.hold[1] ? 1 : 0), same = n === 2 && p.hold[0].team === p.hold[1].team, sp = SPEED * (n === 2 ? PACE.two : PACE.one), m = middle(p), ice = indoors(m.x, m.z) ? 1 : Math.sqrt(this.map.ice);
      const move = [0, 1].map((i) => {
        const e = p.hold[i];
        if (!e) return [0, 0];
        const acc = 30 * ice * dt, k = sp * (e.bot ? 0.65 + 0.35 * e.skill : 1);
        e.vx += THREE.MathUtils.clamp(e.ix * k - e.vx, -acc, acc); e.vz += THREE.MathUtils.clamp(e.iz * k - e.vz, -acc, acc);
        return [e.vx * dt, e.vz * dt];
      });
      haul(p, move, p.hold.map(Boolean), this.map);
      if (same) { p.two = true; p.pair = [...p.hold]; }
      for (const i of [0, 1]) if (p.hold[i]) Object.assign(p.hold[i], gripAt(p, i));
      return;
    }
    if (p.fly) {
      p.flyT += dt; p.vy -= 20 * dt; p.y += p.vy * dt;
      const sub = 3, m0 = middle(p);
      for (let i = 0; i < sub; i++) {
        push(p, 0.5, (p.vx * dt) / sub, (p.vz * dt) / sub);
        for (const c of circles(p)) for (const w of this.map.walls) {
          if (w.water || p.y > w.h) continue;
          const d = outOf(w, c.x, c.z, c.r, m0);
          if (d) { push(p, c.t, d[0], d[1]); if (Math.abs(d[0]) > Math.abs(d[1])) p.vx *= -0.3; else p.vz *= -0.3; }
        }
        this.fence(p);
      }
      p.a += p.size === 'long' ? 0 : p.va * dt;
      if (p.flyT > 0.12) this.meetThrown(p);
      if (p.fly && p.y <= 0) {
        const W = this.map.water, m = middle(p);
        if (W && m.x > W.x0 - 0.2 && m.x < W.x1 + 0.2 && m.z > W.z0 && !(m.z > this.map.bridge[0] && m.z < this.map.bridge[1])) { this.splash(p); return; }
        p.y = 0; p.fly = false; p.vy = 0; p.va = 0;
        if (p.thrower) this.game.audio.play(p.size === 'small' ? 'land' : 'thud');
        if (p.size !== 'small') this.puffs.burst(new THREE.Vector3(m.x, 0.2, m.z), 0xffffff, { count: 8, size: 0.35, life: 0.45 });
      }
      return;
    }
    const v = Math.hypot(p.vx, p.vz); // on the floor: slides to a stop
    if (v > 0.05) {
      const m = middle(p), f = Math.max(0, 1 - ((indoors(m.x, m.z) ? 16 : 16 * this.map.ice) * dt) / v);
      push(p, 0.5, p.vx * dt, p.vz * dt); p.vx *= f; p.vz *= f;
    } else p.vx = p.vz = 0;
  }

  fence(p) { for (const c of circles(p)) { const x = THREE.MathUtils.clamp(c.x, -HX + c.r, HX - c.r), z = THREE.MathUtils.clamp(c.z, -HZ + c.r, HZ - c.r); if (x !== c.x || z !== c.z) { push(p, c.t, x - c.x, z - c.z); if (x !== c.x) p.vx *= -0.3; if (z !== c.z) p.vz *= -0.3; } } }

  /** Something flies into somebody: a friend with empty hands catches it, and one from the other team is bowled over. */
  meetThrown(p) {
    const list = circles(p);
    for (const e of this.ents) {
      if (e === p.thrower || (p.two && e.held === p) || e.dizzy > 0) continue;
      const d = Math.min(...list.map((c) => Math.hypot(c.x - e.x, c.z - e.z) - c.r));
      if (p.thrower && e.team === p.thrower.team && !e.held && p.size !== 'long' && d < 0.75 && p.y < 2.3) {
        Object.assign(p, { fly: false, by: e, y: 0, va: 0 }); Object.assign(e, { held: p, blend: 0 });
        e.ch.squash(0.7); this.game.audio.play('rescue');
        return;
      }
      if (p.thrower && e.team !== p.thrower.team && d < MAN && p.y < 1.3) {
        const l = Math.hypot(p.vx, p.vz) || 1;
        if (this.bowl(e, p.vx / l, p.vz / l, p.thrower)) { p.vx *= 0.3; p.vz *= 0.3; }
      }
    }
  }

  splash(p) {
    Object.assign(p, { fly: false, wet: 0.01, y: 0, vx: 0, vz: 0, va: 0 });
    const m = middle(p);
    this.game.audio.play('splat');
    for (let i = 0; i < 3; i++) this.confetti.burst(new THREE.Vector3(m.x, 0.2, m.z), 0, { count: 14, speed: 4, up: 6, colors: [0x9fe0f0, 0xffffff, 0x4bb6d8], life: 0.8 });
  }

  /** In the canal: it floats with the stream, and comes ashore at the bottom of the street, on the side of whoever has least. */
  float(p, dt) {
    p.wet += dt;
    const m = middle(p), end = HZ - 1.5;
    push(p, 0.5, -m.x * dt * 2, 2.6 * dt);
    if (p.len) { const a = Math.atan2(p.bz - p.az, p.bx - p.ax) + (Math.PI / 2 - Math.atan2(Math.abs(p.bz - p.az), Math.abs(p.bx - p.ax))) * dt * 2, c = middle(p); Object.assign(p, { ax: c.x - (Math.cos(a) * p.len) / 2, az: c.z - (Math.sin(a) * p.len) / 2, bx: c.x + (Math.cos(a) * p.len) / 2, bz: c.z + (Math.sin(a) * p.len) / 2 }); } else p.a += dt;
    if (m.z < end - p.len / 2) return;
    const s = this.score[0] === this.score[1] ? (Math.random() < 0.5 ? -1 : 1) : this.score[0] < this.score[1] ? -1 : 1;
    Object.assign(p, { wet: 0, fly: true, flyT: 0, y: 0.6, vx: s * 5, vy: 5.5, vz: -0.5, thrower: null });
    this.game.audio.play('boing');
  }

  /** What stands on the floor may not stand in each other, in a wall, or in somebody who carries. */
  sort() {
    const T = this.things.filter((p) => !p.fly && !p.by && !p.wet);
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) {
      const a = T[i], b = T[j], ha = a.hold[0] || a.hold[1], hb = b.hold[0] || b.hold[1];
      apart(a, b, ha && !hb ? 0.25 : hb && !ha ? 0.75 : a.len && !b.len ? 0.15 : b.len && !a.len ? 0.85 : 0.5);
    }
    for (const p of T) {
      if (p.len) { haul(p, [[0, 0], [0, 0]], p.hold.map(Boolean), this.map); for (const i of [0, 1]) if (p.hold[i]) Object.assign(p.hold[i], gripAt(p, i)); } else keepOut(p, p.r, this.map);
      if (!p.hold[0] && !p.hold[1]) this.settle(p);
    }
  }

  // ---------- the van ----------

  van(dt) {
    const left = this.timeLeft;
    if (!this.overtime && left > 8) this.waveT -= dt;
    if (this.waveT <= 0) {
      this.waveT = WAVE - Math.min(3, (this.ents.length - 4) * 0.75);
      const max = 12 + this.ents.length, r = Math.random();
      if (this.things.length < max) this.queue.push(...(r < 0.4 ? [any(OF('long'))] : r < 0.7 ? [any(OF('middling')), any(OF('small'))] : [any(OF('small')), any(OF('small'))]));
    }
    if (!this.goldCame && !this.overtime && left < GOLD_AT) {
      this.goldCame = true;
      this.queue.unshift('bath');
      this.game.ui.toast(`${t('moving.gold')} ${t('moving.goldSub', { n: GOLD_WORTH })}`, 3200);
      say(t('moving.gold'), 'narrator');
    }
    const open = this.queue.length || this.outT > 0 ? 1 : 0;
    this.vanOpen += THREE.MathUtils.clamp(open - this.vanOpen, -dt * 3, dt * 3);
    this.place.van.open(this.vanOpen);
    this.outT = (this.outT || 0) - dt;
    if (this.queue.length && this.vanOpen > 0.95 && this.outT <= 0) {
      const kind = this.queue.shift(), s = (this.side = -(this.side || 1)), p = this.add(kind, 0, -7.1, THINGS[kind].len ? Math.PI / 2 : 0), gold = THINGS[kind].gold, water = this.map.water;
      if (p.len) { p.az += 1.2; p.bz += 1.2; }
      // (to one side and then to the other; the golden one straight down the middle)
      Object.assign(p, { fly: true, flyT: 0, y: 0.7, vy: gold ? 3 : 3.5, vx: gold ? 0 : s * (1.2 + Math.random() * 2.2), vz: water ? 0.6 + Math.random() : gold ? 7 : 3.5 + Math.random() * 5 });
      if (gold && water) Object.assign(p, { vx: 0, vz: 0.4 });
      this.outT = 0.7;
      this.game.audio.play('whoosh');
    }
  }

  // ---------- the clock ----------

  clock(dt) {
    if (this.state === 'play' && !this.stopped) {
      const before = Math.ceil(this.timeLeft);
      this.timeLeft -= dt;
      const now = Math.ceil(this.timeLeft);
      if (now !== before && now <= 5 && now > 0) this.game.audio.play('beep');
      if (now <= 5 && !this.putSaid && !this.overtime) { this.putSaid = true; this.game.ui.toast(t('moving.put'), 2400); say(t('moving.put'), 'narrator'); }
      if (this.timeLeft <= 0) {
        if (!this.overtime && this.score[0] === this.score[1]) { this.overtime = true; this.timeLeft = OVERTIME; this.game.ui.banner(t('moving.over'), '', 1900); say(t('moving.over'), 'narrator'); } else { this.timeLeft = 0; this.stop(); return; }
      }
    }
    if (this.state !== 'intro' && this.state !== 'results') {
      const s = Math.max(0, Math.ceil(this.timeLeft)), n = (tm) => `<span style="color:${TEAM_CSS[tm]}">${TEAM_SYMBOLS[tm]} ${esc(this.teamName(tm))}</span>`;
      this.game.ui.setTop(`${this.cup ? `<div class="pill"><b>${t('cup.match', { n: this.match + 1 })}</b></div>` : ''}<div class="pill ball-score">${n(0)}<span class="big-num">${this.score[0]} - ${this.score[1]}</span>${n(1)}</div><div class="pill ${s <= 10 && !this.overtime ? 'warn' : ''}"><span class="big-num">${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}</span></div>`);
    }
    this.game.ui.bar(this.players, (p) => { const e = this.ents.find((x) => x.p === p); return e ? `<span style="color:${TEAM_CSS[e.team]}">${TEAM_SYMBOLS[e.team]}</span> ${e.points}` : ''; });
  }

  /** Time: everybody stands still, and the two houses are counted. */
  stop() {
    this.stopped = true;
    for (const e of this.ents) { e.ix = e.iz = e.vx = e.vz = 0; }
    this.game.audio.play('fanfare');
    const [a, b] = this.score;
    for (const e of this.ents) if (a !== b && e.team === (a > b ? 0 : 1)) this.later(Math.random() * 0.4, () => { e.cheer = 2.2; });
    if (this.cup && this.score[1 - this.foe] > this.score[this.foe] && this.match < 2) {
      this.game.ui.banner(t('cup.next', { x: this.teamName(this.foe) }), t('cup.match', { n: this.match + 2 }), 2600);
      this.later(3, () => this.nextJob());
      return;
    }
    this.later(1.8, () => this.end());
  }

  /** The next street, and better movers. */
  nextJob() {
    if (this.state !== 'play') return;
    this.match++;
    this.setStreet(STREET_IDS[(STREET_IDS.indexOf(this.street) + 1) % STREET_IDS.length]);
    for (const e of this.ents) if (e.bot && e.team === this.foe) e.skill = SKILLS[this.match];
    this.begin();
    this.stopped = false;
    this.game.ui.banner(t('cup.match', { n: this.match + 1 }), t('cup.against', { x: this.teamName(this.foe) }), 1700);
    this.game.audio.play('go');
  }

  onStart() { if (this.cup) this.game.ui.banner(t('cup.match', { n: 1 }), t('cup.against', { x: this.teamName(this.foe) }), 1700); }

  end() {
    if (this.state === 'results') return;
    const [a, b] = this.score, win = a === b ? -1 : a > b ? 0 : 1, won = this.cup ? win === 1 - this.foe : true;
    const list = this.ents.filter((e) => !e.bot).sort((x, y) => (y.team === win) - (x.team === win) || y.points - x.points || y.shoves - x.shoves);
    this.confettiOrigin = new THREE.Vector3(0, 4, 0);
    this.finish({
      title: this.cup ? (won ? t('cup.win') : t('cup.lose', { n: this.match + 1 })) : win < 0 ? t('moving.draw') : t('moving.win', { team: t(`ball.team.${win}`) }),
      subtitle: `${this.teamName(0)} ${a} - ${b} ${this.teamName(1)}`,
      rows: list.map((e) => ({
        css: e.css, name: e.name, value: t('moving.v', { n: e.points }), crown: e.team === win,
        detail: [t(`ball.team.${e.team}`), e.two && t('moving.d.two', { n: e.two }), e.stole && t('moving.d.stole', { n: e.stole }), e.shoves && t('moving.d.shoves', { n: e.shoves })].filter(Boolean).join(' · '),
      })),
      stars: this.cup ? 1 + this.match + (won ? 1 : 0) : 2, won,
    });
  }

  // ---------- the picture ----------

  frame() {
    const tilt = THREE.MathUtils.degToRad(60), C = this.camera;
    this.camBase = new THREE.Vector3();
    for (let d = 24; d < 70; d += 0.5) { // as near as it can be with both houses, the van, and the whole street in the picture
      C.position.copy(this.camBase.set(0, Math.sin(tilt) * d, Math.cos(tilt) * d - 0.7));
      C.lookAt(0, 0, -0.7);
      C.updateMatrixWorld();
      if ([[18.5, 0, 7.8], [18.5, 1.2, 7.8], [0, 0, HZ + 0.2], [0, 1, -9]].every(([x, y, z]) => { _v.set(x, y, z).project(C); return Math.abs(_v.x) < 0.985 && _v.y > -0.95 && _v.y < 0.86; })) break;
    }
  }

  resize(w, h) { super.resize(w, h); this.frame(); }

  draw(e, dt) {
    const p = e.held, long = p?.size === 'long';
    let x = e.x, z = e.z;
    if (e.blend > 0) { e.blend = Math.max(0, e.blend - dt * 6); x += (e.fromX - x) * e.blend; z += (e.fromZ - z) * e.blend; }
    if (e.cheer > 0) e.cheer -= dt;
    const y = e.cheer > 0 ? Math.abs(Math.sin(e.cheer * 7)) * 0.7 : 0;
    if (long) { const m = middle(p); e.ch.face(m.x - e.x, m.z - e.z); e.faceX = m.x - e.x; e.faceZ = m.z - e.z; } else { e.ch.face(e.dirX, e.dirZ); e.faceX = e.dirX; e.faceZ = e.dirZ; }
    e.ch.group.position.set(x, y, z);
    if (e.bot) { const want = Math.atan2(e.faceX, e.faceZ), d = Math.atan2(Math.sin(want - e.ch.group.rotation.y), Math.cos(want - e.ch.group.rotation.y)); e.ch.group.rotation.y += d * Math.min(1, dt * 12); }
    e.ch.update(dt, { moving: Math.min(1, Math.hypot(e.vx, e.vz) / SPEED), grounded: y < 0.05, vy: 0 });
    e.ch.group.rotation.z = e.dizzy > 0 ? Math.sin(this.time * 22) * 0.28 * shakeScale() + 0.12 : 0;
    e.ring.position.set(x, 0.05, z);
    const near = !e.bot && !p && this.state === 'play' && !this.stopped ? this.near(e) : null;
    e.mark.visible = !!near;
    this.hint(e, near);
    if (near) { const m = near.len ? this.freeEnd(near, e) : near; e.mark.position.set(m.x, 0.07, m.z); e.mark.scale.setScalar(near.len ? 0.62 : near.r + 0.3); }
  }

  drawThing(p, dt) {
    const m = middle(p), M = p.model;
    p.pop = Math.max(0, p.pop - dt * 3);
    let y = Math.max(0, p.y), tilt = 0;
    if (p.by) {
      const e = p.by, k = e.ch.group.position;
      y = (e.bot ? 1.15 : 1.3) + k.y + Math.sin(this.time * 14) * 0.03 * Math.min(1, Math.hypot(e.vx, e.vz)); tilt = Math.sin(this.time * (p.size === 'small' ? 7 : 4)) * (p.size === 'small' ? 0.05 : 0.09) * Math.min(1, Math.hypot(e.vx, e.vz) / 2);
      M.position.set(k.x, y, k.z); p.a = e.ch.group.rotation.y;
    } else M.position.set(m.x, p.wet ? -0.35 + Math.sin(this.time * 3) * 0.06 : y, m.z);
    if (p.len) {
      p.a = Math.atan2(-(p.bz - p.az), p.bx - p.ax);
      const n = [0, 1].map((i) => (p.hold[i] ? 1 : 0)), up = n[0] + n[1];
      p.lift = (p.lift || 0) + ((up === 2 ? 0.34 : up ? 0.16 : 0) - (p.lift || 0)) * Math.min(1, dt * 10); // one alone lifts one end
      p.tilt += ((n[1] - n[0]) * 0.11 - p.tilt) * Math.min(1, dt * 10);
      M.position.y += p.lift; tilt = p.tilt;
    }
    M.rotation.set(0, p.a, tilt);
    const s = 1 + Math.sin(p.pop * Math.PI) * 0.16;
    M.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    p.disc.visible = p.home >= 0;
    if (p.disc.visible) { p.disc.material = toon(TEAM_COLORS[p.home], { transparent: true, opacity: 0.45 }); p.disc.position.set(m.x, 0.04, m.z); p.disc.rotation.set(-Math.PI / 2, 0, p.a); p.disc.scale.set(p.len ? p.len / 2 + 0.3 : p.r + 0.22, p.r + 0.22, 1); }
    const one = p.len && (p.hold[0] ? !p.hold[1] : p.hold[1]) ? p.hold[0] || p.hold[1] : null; // somebody drags it alone: the free end asks for a friend
    p.free.visible = !!one;
    if (one) { const g = gripAt(p, p.hold[0] ? 1 : 0); p.free.material = toon(TEAM_COLORS[one.team]); p.free.position.set(g.x, 0.08, g.z); p.free.scale.setScalar(1 + Math.sin(this.time * 6) * 0.18); }
  }

  update(dt) {
    if (this.place.water) this.place.water.position.y = 0.03 + Math.sin(this.time * 1.5) * 0.015;
    if (this.state === 'teams') { this.picker?.update(dt); for (const e of this.ents) this.draw(e, dt); return; }
    for (const e of this.ents) this.control(e, dt);
    for (const e of this.ents) this.walk(e, dt);
    this.meet();
    for (const p of this.things) this.moveThing(p, dt);
    this.sort();
    for (const e of this.ents) this.draw(e, dt);
    for (const p of this.things) this.drawThing(p, dt);
    if (this.pops) for (const q of [...this.pops]) { q.t += dt; q.at.y += dt * 1.4; this.game.ui.place(q.el, q.at, this.camera); q.el.style.opacity = Math.min(1, (1.3 - q.t) * 3); if (q.t > 1.3) { q.el.remove(); this.pops.splice(this.pops.indexOf(q), 1); } }
    this.shake = Math.max(0, (this.shake || 0) - dt);
    const q = this.shake * shakeScale();
    this.camera.position.copy(this.camBase).add(_v.set(Math.sin(this.time * 61) * q, Math.sin(this.time * 47) * q, 0));
    if (this.updateResults(dt)) return;
    if (this.state === 'play' && !this.stopped) this.van(dt);
    this.clock(dt);
  }
}

/** Is a wall between somebody and a spot? */
function between(w, e, m) {
  for (let i = 1; i < 8; i++) { const x = e.x + ((m.x - e.x) * i) / 8, z = e.z + ((m.z - e.z) * i) / 8; if (x > w.x0 && x < w.x1 && z > w.z0 && z < w.z1) return true; }
  return false;
}
const middleNear = (p, e) => circles(p).reduce((a, c) => (Math.hypot(c.x - e.x, c.z - e.z) < Math.hypot(a.x - e.x, a.z - e.z) ? c : a));
