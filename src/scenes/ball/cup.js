import * as THREE from 'three';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { addStrings, t } from '../../core/i18n.js';
import { makeStar } from '../../core/world.js';
import { markA11y } from '../../core/outline.js';
import { shakeScale } from '../../core/assist.js';
import { TEAM_CSS, TEAM_SYMBOLS } from '../../core/teams.js';
import { VotePicker } from '../../core/vote.js';
import { ownHint } from '../../core/hints.js';
import { Place, PLACES } from './places.js';

// What Mega Ball and Ice Hockey share. When nobody plays on one of the teams, that team is grumbles, and the game is
// a cup of three matches against better and better sides (the Sleepyheads, the Speedsters, the Thunder Grumbles). Both
// sides have a keeper and players who run, shoot and defend. On the pitch: stars that make your next shot a super
// shot, and a surprise every half minute (bouncy mushrooms, moon jumps, wind, or a rain of stars).
//
// The places (places.js) are here too: a cup goes through all three, one match in each; two teams of people vote. So are
// the camera, which comes closer when everybody is near the ball (followBall), the clock and the score (matchClock), and
// the line over the head of somebody new to it (ballHint).
//
// The scene has: field { kind, hx, hz, goalX, goalW, goalH, goalD, r, pr }, get theBall(), ents, score, lights, resetPlay(), hintFor(e).

addStrings({
  en: {
    'cup.team.0': 'Sleepyheads', 'cup.team.1': 'Speedsters', 'cup.team.2': 'Thunder Grumbles',
    'cup.match': 'Match {n} of 3', 'cup.against': 'Against the {x}', 'cup.next': 'You beat the {x}!',
    'cup.win': 'You won the whole cup!', 'cup.lose': 'Out in match {n} of 3', 'cup.sub': '{a} - {b} against the {x}', 'cup.mate': 'Buddy',
    'place.which': 'Where do you want to play?',
    'place.garden': 'The Garden', 'place.garden.n': 'grass, and nothing in the way', 'place.beach': 'The Beach', 'place.beach.n': 'mind the crab and the tide', 'place.moon': 'The Moon', 'place.moon.n': 'high jumps and trampolines',
    'place.village': 'The Village', 'place.village.n': 'ice, and nothing in the way', 'place.lake': 'The Seal Lake', 'place.lake.n': 'down one hole, up the other', 'place.castle': 'The Ice Castle', 'place.castle.n': 'two stars that turn',
    'place.tide': 'Here comes the tide!', 'ball.goalText': 'Get the ball into the other goal!', 'hockey.goalText': 'Get the puck into the other goal!',
    'ball.h.kick': '[B]: kick', 'ball.h.jump': '[A]: jump and head it', 'ball.h.dash': '[B]: sprint',
    'hockey.h.get': 'Skate to the puck', 'hockey.h.shoot': 'Hold [B], let go: shoot', 'hockey.h.steal': '[A]: dash into them and take it', 'hockey.h.pass': 'Tap [B] towards a friend: pass',
    'cup.super': 'Super shot!', 'cup.ev.mushrooms': 'Bouncy mushrooms!', 'cup.ev.moon': 'Moon jumps!', 'cup.ev.wind': 'The wind is up!', 'cup.ev.stars': 'Star rain!',
  },
  no: {
    'cup.team.0': 'Syvsoverne', 'cup.team.1': 'Lynkjapt', 'cup.team.2': 'Tordengrumlene',
    'cup.match': 'Kamp {n} av 3', 'cup.against': 'Mot {x}', 'cup.next': 'Dere slo {x}!',
    'cup.win': 'Dere vant hele cupen!', 'cup.lose': 'Ute i kamp {n} av 3', 'cup.sub': '{a} - {b} mot {x}', 'cup.mate': 'Kompis',
    'place.which': 'Hvor vil dere spille?',
    'place.garden': 'Hagen', 'place.garden.n': 'gress, og ingenting i veien', 'place.beach': 'Stranda', 'place.beach.n': 'pass på krabben og tidevannet', 'place.moon': 'Månen', 'place.moon.n': 'høye hopp og trampoliner',
    'place.village': 'Landsbyen', 'place.village.n': 'is, og ingenting i veien', 'place.lake': 'Selvannet', 'place.lake.n': 'ned i ett hull, opp av det andre', 'place.castle': 'Isslottet', 'place.castle.n': 'to stjerner som snurrer',
    'place.tide': 'Her kommer tidevannet!', 'ball.goalText': 'Få ballen i det andre målet!', 'hockey.goalText': 'Få pucken i det andre målet!',
    'ball.h.kick': '[B]: spark', 'ball.h.jump': '[A]: hopp og head', 'ball.h.dash': '[B]: spurt',
    'hockey.h.get': 'Skøyt til pucken', 'hockey.h.shoot': 'Hold [B], slipp: skudd', 'hockey.h.steal': '[A]: spurt inn i dem og ta den', 'hockey.h.pass': 'Trykk [B] mot en venn: pasning',
    'cup.super': 'Superskudd!', 'cup.ev.mushrooms': 'Sprettsopper!', 'cup.ev.moon': 'Månehopp!', 'cup.ev.wind': 'Det blåser opp!', 'cup.ev.stars': 'Stjerneregn!',
  },
});

export const SKILLS = { ball: [0, 0.34, 0.62], hockey: [0.15, 0.5, 0.85] };
const MATE_SKILL = 0.6;
const EVENTS = { ball: ['mushrooms', 'moon', 'wind', 'stars'], hockey: ['mushrooms', 'wind', 'stars'] };
const EVENT_EVERY = 28, EVENT_TIME = 14, STAR_EVERY = 13;
const OVERTIME = 60;
const clamp = THREE.MathUtils.clamp, _v = new THREE.Vector3();
const CLOSEST = 0.66; // how near the camera comes: this much of the whole pitch in view

function makeBumper() {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(sharedGeo('cupStem', () => new THREE.CylinderGeometry(0.55, 0.7, 0.8, 16)), toon(0xfff3dc));
  stem.position.y = 0.4;
  const cap = new THREE.Mesh(sharedGeo('cupCap', () => new THREE.SphereGeometry(1.1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2)), toon(0xff5d73));
  cap.position.y = 0.65;
  stem.castShadow = cap.castShadow = true;
  g.add(stem, cap);
  for (let i = 0; i < 6; i++) {
    const d = new THREE.Mesh(sharedGeo('cupDot', () => new THREE.SphereGeometry(0.2, 10, 8)), toon(COLORS.white));
    d.position.setFromSphericalCoords(1.02, i ? 0.95 : 0, i * 1.257);
    d.position.y += 0.65;
    g.add(d);
  }
  return g;
}

export const Cup = {
  /** The camera drifts a little toward the ball, and shakes after a goal. */
  followBall(ball, dt) {
    const C = (this.cam ||= { k: 1, x: 0, z: 0 }), f = this.field, near = this.state === 'play' && shakeScale() > 0; // ("Calm screen": it stays where it is)
    let k = 1, x = ball.x * 0.1, z = 0;
    if (near) { // the ball and every person, with room round them
      const who = [ball, ...this.ents.filter((e) => e.p)], xs = who.map((o) => o.x), zs = who.map((o) => o.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      k = clamp(Math.max(((x1 - x0) / 2 + 6) / f.hx, ((z1 - z0) / 2 + 4) / f.hz), CLOSEST, 1);
      x = clamp((x0 + x1) / 2, -f.hx * (1 - k), f.hx * (1 - k));
      z = clamp((z0 + z1) / 2, -f.hz * (1 - k), f.hz * (1 - k) * 1.3);
    }
    const s = Math.min(1, dt * (k > C.k ? 2.6 : 1.1)), m = Math.min(1, dt * 2); // (away quickly, closer slowly)
    C.k += (k - C.k) * s; C.x += (x - C.x) * m; C.z += (z - C.z) * m;
    this.camera.position.copy(this.camBase).multiplyScalar(C.k).add(_v.set(C.x, 0, C.z));
    if (this.shake > 0) {
      this.shake -= dt;
      this.camera.position.x += (Math.random() - 0.5) * this.shake * shakeScale();
      this.camera.position.y += (Math.random() - 0.5) * this.shake * shakeScale();
    }
    this.camera.lookAt(C.x, 0, C.z + C.k);
  },

  // ---------- places ----------

  /** Goes to a place (and away from the one before). */
  usePlace(id) {
    if (this.place?.id === id) return;
    this.place?.dispose();
    this.placeId = id;
    this.place = new Place(this, id);
  },
  word(k) { return t(`place.${k}`); },

  /** After the teams: two teams of people vote on the place (unless it is given); a cup starts in the first. Then the title. */
  choosePlace(opts, title, goal) {
    const ids = PLACES[this.field.kind], go = (id) => {
      this.usePlace(id);
      this.resetPlay();
      this.intro(title(), `${t(goal)} ${this.word(id)}: ${this.word(`${id}.n`)}.`);
    };
    if (this.cup || opts.place || opts.length) { go(this.cup ? ids[0] : ids.includes(opts.place) ? opts.place : ids[0]); return; }
    this.picker = new VotePicker(this, {
      title, vote: { question: () => t('place.which'), def: ids[0], options: ids.map((id) => ({ value: id, label: () => this.word(id), note: () => this.word(`${id}.n`) })) },
      onDone: (id) => { this.picker = null; go(id); },
    });
  },

  updatePlace(dt) { this.place.update(dt, this.frozen > 0 ? this.cheer ?? -1 : -1, this.state === 'play' && this.frozen <= 0); },

  ballHint(e) {
    if (!e.p) return;
    ownHint(this, e, this.state === 'play' && this.frozen <= 0 && !(e.dive > 0) ? this.hintFor(e) : null, _v.set(e.x, (e.y || 0) + 2.1, e.z));
  },

  /** The match clock (overtime when it is a draw), the score at the top, and everyone's goals. */
  matchClock(dt) {
    if (this.state === 'play' && this.frozen <= 0) {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        if (!this.overtime && this.score[0] === this.score[1]) {
          this.overtime = true;
          this.timeLeft = OVERTIME;
          this.game.ui.banner(t('ball.overtime'), '', 1800);
        } else {
          this.timeLeft = 0;
          this.end();
          return;
        }
      }
    }
    if (this.state !== 'intro' && this.state !== 'results') {
      const secs = Math.max(0, Math.ceil(this.timeLeft));
      const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
      this.game.ui.setTop(`${this.cupPill()}<div class="pill ball-score"><span style="color:${TEAM_CSS[0]}">${TEAM_SYMBOLS[0]} ${this.teamName(0)}</span><span class="big-num">${this.score[0]} - ${this.score[1]}</span><span style="color:${TEAM_CSS[1]}">${TEAM_SYMBOLS[1]} ${this.teamName(1)}</span></div><div class="pill"><b>${clock}</b>${this.overtime ? ' +' : ''}</div>`);
    }
    this.game.ui.bar(this.players, (p) => {
      const e = this.ents.find((x) => x.p === p);
      return e ? `<span style="color:${TEAM_CSS[e.team]}">${TEAM_SYMBOLS[e.team]}</span> ${e.goals}` : '';
    });
  },

  // ---------- teams ----------

  /** After the teams are picked: fill them with keepers and players. make(team, role, slot, skill) builds a grumble. */
  setupCup(make) {
    this.stars = [];
    this.bumpers = [];
    this.starT = 8;
    this.eventT = EVENT_EVERY * 0.7;
    this.event = null;
    const people = [0, 1].map((tm) => this.ents.filter((e) => e.team === tm).length);
    this.foeTeam = people[0] === 0 ? 0 : people[1] === 0 ? 1 : -1;
    if (this.foeTeam < 0) {
      // people on both sides: three in every team (or as many as the bigger one has), first a keeper and then a buddy
      const size = Math.max(3, ...people);
      for (const team of [0, 1]) for (let i = people[team]; i < size; i++) { const first = i === people[team]; this.ents.push(make(team, first ? 'keeper' : 'striker', first ? 0 : i - people[team] - 1, first ? 0.85 : MATE_SKILL)); }
      return true;
    }
    const mine = 1 - this.foeTeam, n = people[mine];
    const add = (team, role, slot, skill) => this.ents.push(make(team, role, slot, skill));
    if (n < 3) add(mine, 'keeper', 0, 0.6);
    if (n === 1) add(mine, 'striker', 0, MATE_SKILL);
    add(this.foeTeam, 'keeper', 0, SKILLS[this.field.kind][0]);
    const late = this.field.kind === 'ball' ? 1 : 0; // football: the Sleepyheads are one runner short
    this.cupLate = late ? () => make(this.foeTeam, 'striker', Math.max(2, n - 1) - 1, 0) : null;
    for (let i = 0; i < Math.max(2, n - 1) - late; i++) add(this.foeTeam, 'striker', i, SKILLS[this.field.kind][0]);
    this.match = 0;
    this.cup = true;
    this.cupLength = Math.round(this.timeLeft / 2);
    this.timeLeft = this.cupLength;
    return true;
  },

  teamName(team) {
    return this.cup && team === this.foeTeam ? t(`cup.team.${this.match}`) : t(`ball.team.${team}`);
  },

  cupStart() {
    if (this.cup) this.game.ui.banner(t('cup.match', { n: this.match + 1 }), `${this.word(this.placeId)} · ${t('cup.against', { x: this.teamName(this.foeTeam) })}`, 1900);
  },

  cupPill() {
    return this.cup ? `<div class="pill"><b>${t('cup.match', { n: this.match + 1 })}</b></div>` : '';
  },

  /** The match is over. True: the game goes on (the next match, or more overtime after a draw). */
  cupEnd() {
    if (!this.cup) return false;
    const mine = this.score[1 - this.foeTeam], theirs = this.score[this.foeTeam];
    if (mine === theirs) { this.overtime = true; this.timeLeft = 60; return true; }
    if (mine < theirs) return false;
    if (this.match === 2) { this.cupWon = true; return false; }
    this.frozen = 3.4;
    this.game.audio.play('fanfare');
    this.game.ui.banner(t('cup.next', { x: this.teamName(this.foeTeam) }), t('cup.match', { n: this.match + 2 }), 2400);
    this.timeLeft = 1; // (kept above zero until the next match starts)
    const next = PLACES[this.field.kind][this.match + 1];
    this.later(2.5, () => { if (this.state === 'play') this.game.ui.wipe(() => { if (this.game.current === this) this.usePlace(next); }); });
    this.later(3, () => {
      if (this.state !== 'play') return;
      this.match++;
      this.score = [0, 0];
      this.timeLeft = this.cupLength;
      this.overtime = false;
      if (this.cupLate) { this.ents.push(this.cupLate()); this.cupLate = null; }
      for (const e of this.ents) if (e.bot && e.team === this.foeTeam) e.skill = SKILLS[this.field.kind][this.match];
      this.clearExtras();
      this.usePlace(next);
      this.resetPlay();
      this.cupStart();
      this.game.audio.play('go');
    });
    return true;
  },

  /** Titles and stars for the results of a cup. */
  cupResult() {
    const x = this.teamName(this.foeTeam);
    return {
      title: this.cupWon ? t('cup.win') : t('cup.lose', { n: this.match + 1 }),
      subtitle: t('cup.sub', { a: this.score[1 - this.foeTeam], b: this.score[this.foeTeam], x }),
      stars: this.cupWon ? 5 : 1 + this.match,
    };
  },

  // ---------- players who run ----------

  botSpeed(e, base) {
    return e.role === 'striker' ? 0.62 + e.skill * 0.33 : base;
  },

  /** The striker's plan, thought over a few times a second: { x, z } to run to, and whether it is the one on the ball. */
  strikerPlan(e, dt) {
    e.think = (e.think ?? 0) - dt;
    if (e.think > 0 && e.plan) return e.plan;
    e.think = 0.32 - 0.24 * e.skill;
    const f = this.field, b = this.theBall, side = e.team ? 1 : -1; // own goal at side * goalX
    const mates = this.ents.filter((m) => m.team === e.team && m.role !== 'keeper');
    const dist = (m) => Math.hypot(m.x - b.x, m.z - b.z) + (side * (b.x - m.x) > 0.5 ? 3 : 0); // (behind the ball counts as closer)
    const mine = mates.filter((m) => m.bot).every((m) => m === e || dist(m) >= dist(e));
    const person = mates.find((m) => !m.bot && dist(m) < dist(e) + 2);
    const gx = -side * f.goalX;
    if (e.aimT !== Math.floor(this.time / 2.5)) { e.aimT = Math.floor(this.time / 2.5); e.aimZ = (Math.random() - 0.5) * 2 * (f.goalW * (0.55 + 0.5 * (1 - e.skill))); }
    if (mine && !person) e.plan = { on: true, gx, gz: e.aimZ };
    else { // wait for a pass on the free side, or fall back when the other team has it
      const back = side * b.x > 0;
      e.plan = { on: false, gx, gz: e.aimZ, x: clamp(b.x + (back ? side * 4 : -side * 5), -f.hx + 3, f.hx - 3), z: clamp(b.z > 0 ? b.z - 6 : b.z + 6, -f.hz + 2, f.hz - 2) };
    }
    return e.plan;
  },

  // ---------- stars, super shots, and surprises ----------

  addStar(x = null, z = null) {
    const f = this.field, mesh = makeStar(COLORS.gold);
    mesh.scale.setScalar(1.35);
    markA11y(mesh, 'item');
    this.scene.add(mesh);
    this.stars.push({ mesh, x: x ?? (Math.random() - 0.5) * f.hx * 1.3, z: z ?? (Math.random() - 0.5) * f.hz * 1.5, t: 12 });
  },

  /** A shot with the star in it: true once, and the star is used up. */
  useSuper(e) {
    if (!e.super) return false;
    e.super = false;
    this.superT = 1.1;
    this.game.audio.play('whoosh');
    this.game.audio.play('star');
    this.shake = 0.3;
    if (!e.bot) this.game.ui.toast(t('cup.super'), 1200);
    return true;
  },

  clearExtras() {
    for (const s of this.stars || []) s.mesh.removeFromParent();
    for (const m of this.bumpers || []) m.g.removeFromParent();
    this.stars = [];
    this.bumpers = [];
    this.event = null;
    this.wind = 0;
    this.moon = false;
    this.superT = 0;
    for (const e of this.ents) e.super = false;
  },

  startEvent(kind) {
    const f = this.field;
    this.event = { kind, t: EVENT_TIME };
    this.game.ui.toast(t(`cup.ev.${kind}`), 2200);
    this.game.audio.play('go');
    if (kind === 'stars') for (let i = 0; i < 4; i++) this.addStar();
    if (kind === 'moon') this.moon = true;
    if (kind === 'wind') this.wind = Math.random() < 0.5 ? -1 : 1;
    if (kind === 'mushrooms') {
      for (const [x, z] of [[-f.hx * 0.38, -f.hz * 0.4], [f.hx * 0.38, f.hz * 0.4], [0, (Math.random() < 0.5 ? -1 : 1) * f.hz * 0.55]]) {
        const g = makeBumper();
        g.position.set(x, 0, z);
        this.scene.add(g);
        this.bumpers.push({ g, x, z, grow: 0, bonk: 0 });
        this.puffs.burst(new THREE.Vector3(x, 0.4, z), 0xffffff, { count: 8, size: 0.4 });
      }
    }
  },

  bounceOff(m, o, r) {
    const dx = o.x - m.x, dz = o.z - m.z, d = Math.hypot(dx, dz) || 1, min = 1.05 + r;
    if (d >= min) return;
    const nx = dx / d, nz = dz / d, sp = Math.max(9, Math.hypot(o.vx, o.vz) * 0.95);
    o.x = m.x + nx * min;
    o.z = m.z + nz * min;
    if (o.vx * nx + o.vz * nz > 1) return;
    o.vx = nx * sp;
    o.vz = nz * sp;
    m.bonk = 1;
    this.game.audio.play('boing');
  },

  updateExtras(dt) {
    if (!this.stars) return;
    const b = this.theBall, playing = this.state === 'play' && this.frozen <= 0;
    this.superT = Math.max(0, (this.superT || 0) - dt);
    if (this.superT > 0) this.puffs.burst(new THREE.Vector3(b.x, (b.y ?? 0.2) + 0.1, b.z), [COLORS.gold, 0xff8c42, 0xff5d73][Math.floor(Math.random() * 3)], { count: 2, size: 0.5, life: 0.4, gravity: 0 });
    if (playing && !this.campaign) {
      this.starT -= dt;
      if (this.starT <= 0 && this.stars.length < 2) { this.addStar(); this.starT = STAR_EVERY; }
      this.eventT -= dt;
      if (this.eventT <= 0 && !this.event) {
        const list = EVENTS[this.field.kind].filter((k) => k !== this.lastEvent && !this.place.without.includes(k));
        this.lastEvent = list[Math.floor(Math.random() * list.length)];
        this.startEvent(this.lastEvent);
        this.eventT = EVENT_EVERY;
      }
    }
    if (this.event && playing && (this.event.t -= dt) <= 0) {
      for (const m of this.bumpers) { this.puffs.burst(new THREE.Vector3(m.x, 0.5, m.z), 0xffffff, { count: 8, size: 0.4 }); m.g.removeFromParent(); }
      this.bumpers = [];
      this.moon = false;
      this.wind = 0;
      this.event = null;
    }
    if (this.wind && playing) {
      const loose = !b.carrier;
      if (loose) b.vz += this.wind * 6 * dt;
      if (Math.random() < 0.5) this.puffs.burst(new THREE.Vector3((Math.random() - 0.5) * this.field.hx * 2, 0.6 + Math.random(), -this.wind * this.field.hz * Math.random()), 0xffffff, { count: 1, size: 0.3, speed: 1, life: 0.6, gravity: 0 });
    }
    for (const m of this.bumpers) {
      m.grow = Math.min(1, m.grow + dt * 3);
      m.bonk = Math.max(0, m.bonk - dt * 3);
      m.g.scale.set(m.grow * (1 + m.bonk * 0.25), m.grow * (1 - m.bonk * 0.35), m.grow * (1 + m.bonk * 0.25));
      if (m.grow < 0.6) continue;
      if (!b.carrier && (b.y ?? 0) - (b.y ? this.field.r : 0) < 1.5) this.bounceOff(m, b, this.field.r);
      for (const e of this.ents) if ((e.y || 0) < 1.4) this.bounceOff(m, e, this.field.pr);
    }
    this.stars = this.stars.filter((s) => {
      s.t -= dt;
      s.mesh.position.set(s.x, 0.95 + Math.sin(this.time * 3 + s.x) * 0.12, s.z);
      s.mesh.rotation.y += dt * 2.4;
      s.mesh.visible = s.t > 2.5 || Math.sin(s.t * 14) > -0.3;
      const e = playing && this.ents.find((o) => o.role !== 'keeper' && !o.super && Math.hypot(o.x - s.x, o.z - s.z) < 1.15 && (o.y || 0) < 1.6);
      if (e) {
        e.super = true;
        this.game.audio.play('star');
        this.confetti.burst(new THREE.Vector3(s.x, 1, s.z), 0, { count: 16, speed: 5, colors: [COLORS.gold, COLORS.white] });
      }
      if (e || s.t <= 0) { s.mesh.removeFromParent(); return false; }
      return true;
    });
    // whoever has a star in the foot glitters, and the ring under them turns gold
    for (const e of this.ents) {
      if (!e.super) continue;
      e.ring.scale.setScalar(1.25 + Math.sin(this.time * 9) * 0.15);
      if (Math.random() < 0.25) this.puffs.burst(new THREE.Vector3(e.x, 0.8 + (e.y || 0), e.z), COLORS.gold, { count: 1, size: 0.25, life: 0.5, gravity: -3 });
    }
  },
};
