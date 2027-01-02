import * as THREE from 'three';
import './brawl/strings.js';
import { MiniGame } from '../core/minigame.js';
import { t } from '../core/i18n.js';
import { Character } from '../core/character.js';
import { makeGrumble } from '../core/critters.js';
import { COLORS, toon, sharedGeo, symbolOf } from '../core/palette.js';
import { addLights, makeCloud } from '../core/world.js';
import { moveBody, approach } from '../core/physics2d.js';
import { esc } from '../core/ui.js';
import { invulnBlink, shakeScale } from '../core/assist.js';
import { VotePicker } from '../core/vote.js';
import { ownHint } from '../core/hints.js';
import { STAGES, buildStage } from './brawl/stages.js';
import { BotBrain } from './brawl/bot.js';
import { Items } from './brawl/items.js';

// Bonk Brawl: punch the others until they fly off the stage. Two ways to play: everyone for themselves on a stage you
// vote for, or together in the Grumble Cup (always when you are alone): three fights on three stages against better
// and better grumbles (brawl/bot.js). Things to use float down on balloons (brawl/items.js).

const STOCKS = 3;
const MATCH_TIME = 150;
const BLAST = { left: -24, right: 24, bottom: -11, top: 24 };
const GLOVE = 0xff3b5c;

const PHYS = {
  speed: 8, accel: 70, airAccel: 38, jump: 15, jump2: 13,
  gravity: 36, fallMul: 1.35, coyote: 0.1, buffer: 0.14, maxFall: -19, airJumps: 2,
};

// Attack definitions. Hitbox offset is relative to the feet, x mirrored by facing.
const ATTACKS = {
  jab: { start: 0.05, end: 0.17, total: 0.28, ox: 1.0, oy: 0.65, r: 0.65, dmg: 7, ax: 0.85, ay: 0.45, base: 5, scale: 0.09 },
  up: { start: 0.06, end: 0.2, total: 0.32, ox: 0.25, oy: 1.5, r: 0.75, dmg: 8, ax: 0.15, ay: 1, base: 6, scale: 0.1 },
  spin: { start: 0.05, end: 0.3, total: 0.4, ox: 0, oy: 0.55, r: 1.15, dmg: 6, ax: 1, ay: 0.55, base: 5, scale: 0.08, radial: true },
  hammer: { start: 0.14, end: 0.3, total: 0.5, ox: 1.3, oy: 0.8, r: 1.15, dmg: 20, ax: 0.75, ay: 0.7, base: 11, scale: 0.13 },
  smash: { start: 0.08, end: 0.22, total: 0.42, ox: 1.15, oy: 0.65, r: 0.8, dmg: 12, ax: 0.8, ay: 0.55, base: 7, scale: 0.13 },
};

const ROLL = { time: 0.34, speed: 15, cd: 0.75 }; // nothing hits you while you roll
const WILD_AT = 30; // the last seconds of a match (or a cup fight that drags on): knocks go further
// The Grumble Cup: who you meet, for one player; more players meet more of them.
const CUP = [
  { stage: 'meadow', skill: 0.2, stocks: 2, color: 0x2ec4b6, n: (p) => Math.max(1, p - 1) },
  { stage: 'rocks', skill: 0.5, stocks: 1, color: 0xffa630, n: (p) => Math.min(6, p === 1 ? 2 : p + 2) },
  { stage: 'ship', skill: 0.9, stocks: 2, color: 0x9b5de5, champion: true, n: (p) => Math.min(5, p === 1 ? 1 : p + 1) },
];

export class BrawlScene extends MiniGame {
  constructor(game, opts = {}) {
    super(game, opts);
    this.lights = addLights(this.scene, { size: 26, target: new THREE.Vector3(0, 3, 0), dir: new THREE.Vector3(-0.4, 1, 0.8) });
    this.solids = [];
    this.ents = [];
    this.respawnClouds = [];
    this.timeLeft = MATCH_TIME;
    this.camPos = new THREE.Vector3(0, 5, 30);
    this.camLook = new THREE.Vector3(0, 4, 0);
    this.items = new Items(this);
    this.freeze = 0;
    this.wild = 1;
    this.pops = [];
    this.mode = this.players.length === 1 ? 'team' : opts.mode || null;
    this.stageId = STAGES.includes(opts.stage) ? opts.stage : null;
    this.setStage(this.stageId || 'meadow');
    this.updateCamera(1);
    game.audio.playMusic('paint');
    this.state = 'vote';
    this.choose();
  }

  retryOptions() {
    return { key: this.key, mode: this.mode, stage: this.mode === 'all' ? this.stageId : undefined };
  }

  onLanguage() {
    this.picker?.render();
  }

  choose() {
    const title = () => t('game.brawl');
    if (!this.mode) {
      this.picker = new VotePicker(this, {
        title, vote: { question: () => t('brawl.modeQ'), def: 'all', options: ['all', 'team'].map((m) => ({ value: m, label: () => t(`brawl.mode.${m}`) })) },
        onDone: (m) => { this.picker = null; this.mode = m; this.choose(); },
      });
    } else if (this.mode === 'all' && !this.stageId) {
      this.picker = new VotePicker(this, {
        title, vote: { question: () => t('brawl.stageQ'), def: 'meadow', options: STAGES.map((m) => ({ value: m, label: () => t(`brawl.stage.${m}`) })) },
        onDone: (m) => { this.picker = null; this.stageId = m; this.setStage(m); this.choose(); },
      });
    } else this.setup();
  }

  setup() {
    this.ents = this.players.map((p, i) => this.makeFighter(p, this.stage.spots[i % 6], i));
    if (this.mode === 'team') { this.round = 0; this.addFoes(); }
    this.intro(t('game.brawl'), t('brawl.intro'));
  }

  onStart() {
    if (this.mode === 'team') this.game.ui.banner(this.foeName(), t(`brawl.foeSub.${this.round}`), 1800);
  }

  // ---------- stages and the cup ----------

  setStage(id) {
    if (this.stage) {
      this.stage.clear?.();
      this.scene.remove(this.stage.group);
      this.stage.group.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
      this.stage.background.dispose();
    }
    this.stage = buildStage(id);
    this.scene.add(this.stage.group);
    this.scene.background = this.stage.background;
    this.lights.sun.color.set(this.stage.sun[0]);
    this.lights.sun.intensity = this.stage.sun[1];
    for (const r of this.respawnClouds) this.scene.remove(r.cloud);
    this.respawnClouds = [];
    this.items.clear();
    this.solids = this.stage.solids;
  }

  /** Do a's punches count on b? (in the cup you never hit each other) */
  foes(a, b) {
    return a !== b && !(this.mode === 'team' && a && a.bot === b.bot);
  }

  foeName() {
    const n = this.ents.filter((e) => e.bot).length;
    return t(`brawl.${n > (this.round === 1 ? 2 : 1) ? 'foes' : 'foe'}.${this.round}`);
  }

  addFoes() {
    const c = CUP[this.round], n = c.n(this.players.length);
    this.players.forEach((_, i) => this.place(this.ents[i], -Math.abs(this.stage.spots[(i * 2) % 6]) + (i > 2 ? 1 : 0)));
    for (let i = 0; i < n; i++) {
      const boss = c.champion && i === 0;
      const e = this.makeFighter(null, Math.abs(this.stage.spots[(i * 2) % 6]) - (i > 2 ? 1 : 0), this.ents.length, {
        color: boss ? c.color : c.champion ? 0x7b6cf6 : c.color, skill: boss || !c.champion ? c.skill : 0.45,
        stocks: boss ? c.stocks : c.champion ? 1 : c.stocks, size: boss ? 1.65 : 1, champion: boss,
      });
      this.ents.push(e);
    }
    this.fightT = 0;
    this.wild = 1;
  }

  /** Put a fighter back on its feet at x. */
  place(e, x) {
    Object.assign(e.body, { x, y: 1, vx: 0, vy: 0, grounded: true });
    Object.assign(e, { state: 'play', damage: 0, hitstun: 0, attack: null, charging: false, invuln: 1, facing: x < 0 ? 1 : -1 });
    e.bubble.visible = false;
    e.ch.group.visible = true;
  }

  removeFoes() {
    for (const e of this.ents.filter((o) => o.bot)) {
      this.items.lose(e);
      for (const o of [e.ch.group, e.glove, e.bubble]) this.scene.remove(o);
      e.tag.remove();
    }
    this.ents = this.ents.filter((e) => !e.bot);
  }

  wonFight() {
    const name = this.foeName();
    this.game.audio.play('fanfare');
    this.confetti.burst(this.confettiOrigin, 0, { count: 90, speed: 12, up: 6, colors: [COLORS.gold, 0xff5d73, 0x4cc9f0, 0x3ddc97] });
    if (this.round >= 2) { this.cupWon = true; this.over = true; this.later(1.2, () => this.end()); return; }
    this.game.ui.banner(t('brawl.beaten', { x: name }), '', 1600);
    this.over = true;
    this.later(2.2, () => {
      if (this.state !== 'play') return;
      this.round++;
      this.removeFoes();
      this.setStage(CUP[this.round].stage);
      for (const e of this.ents) e.stocks = Math.min(4, Math.max(0, e.stocks) + 1); // one more try, and ghosts come back
      this.addFoes();
      this.over = false;
      this.game.ui.banner(this.foeName(), t(`brawl.foeSub.${this.round}`), 1900);
      this.game.audio.play('go');
    });
  }

  /** What somebody new to it needs now: a jump back when they fall, then a punch, a big one, and how to get away. */
  hintFor(e) {
    if (this.state !== 'play' || this.over || e.state !== 'play') return null;
    if (!e.flew && !e.body.grounded && e.body.y < 0.5) return 'brawl.h.back';
    if (!e.bonks) return 'brawl.h.punch';
    if (!e.smashed) return e.bonks > 2 ? 'brawl.h.smash' : null;
    return !e.rolled && e.damage > 30 ? 'brawl.h.roll' : null;
  }

  /** A word that pops up over a fighter. */
  pop(e, text, color = '#ff3b6b') {
    const el = this.game.ui.label('label');
    el.textContent = text;
    el.style.color = color;
    this.pops.push({ el, x: e.body.x, y: e.body.y + 2.6, t: 0 });
  }

  makeFighter(p, x, i, foe = {}) {
    const bot = !p, color = p ? p.color : foe.color, size = foe.size || 1;
    let ch;
    if (bot) {
      ch = makeFoe(color, size, foe.champion);
    } else {
      ch = new Character(p.color, { hat: p.hat, animal: p.animal });
    }
    this.scene.add(ch.group);
    const glove = new THREE.Group();
    const fist = new THREE.Mesh(sharedGeo('bFist', () => new THREE.SphereGeometry(0.26, 14, 10)), toon(GLOVE));
    fist.scale.set(1.15, 0.95, 1);
    const cuff = new THREE.Mesh(sharedGeo('bCuff', () => new THREE.CylinderGeometry(0.15, 0.17, 0.16, 12)), toon(COLORS.white));
    cuff.rotation.z = Math.PI / 2;
    cuff.position.x = -0.25;
    fist.castShadow = true;
    glove.add(fist, cuff);
    this.scene.add(glove);
    const bubble = new THREE.Mesh(sharedGeo('bbubble', () => new THREE.SphereGeometry(0.85, 22, 16)), toon(color, { transparent: true, opacity: 0.3 }));
    bubble.visible = false;
    this.scene.add(bubble);
    const tag = this.game.ui.label('label');
    if (p) tag.dataset.sym = symbolOf(p); // the player's symbol (core/palette.js)
    return {
      p, bot, ch, glove, bubble, tag, tagPos: new THREE.Vector3(),
      get name() { return p ? p.name : t('brawl.bot'); },
      css: p ? p.css : `#${color.toString(16).padStart(6, '0')}`, color, size,
      brain: bot ? new BotBrain(foe.skill) : null, weight: foe.champion ? 0.8 : 1,
      body: { x, y: 1, w: 0.75 * size, h: 1.15 * size, vx: 0, vy: 0, grounded: true },
      facing: x < 0 ? 1 : -1, damage: 0, stocks: foe.stocks || STOCKS, state: 'play',
      attack: null, atkT: 0, hitSet: null, charge: 0, charging: false,
      hitstun: 0, invuln: 0, respawnT: 0, kos: 0, falls: 0, pushCd: 0,
      airJumps: PHYS.airJumps, index: i, safe: 0, rollCd: 0, rollDir: 1, airRoll: true, item: null, uses: 0, itemMesh: null,
    };
  }

  // ---------- combat ----------

  startAttack(e, kind) {
    e.attack = ATTACKS[kind];
    e.attackKind = kind;
    e.atkT = e.brain ? -(0.22 - 0.16 * e.brain.skill) : 0; // the grumbles draw their fist back first, so you can see it coming
    e.hitSet = new Set();
    if (kind === 'smash') {
      e.smashed = true;
      const k = Math.min(1, e.charge);
      e.attackPower = { dmg: 10 + 12 * k, base: 7 + 5 * k, scale: 0.12 + 0.03 * k };
    } else {
      e.attackPower = null;
    }
    if (kind === 'up' && !e.body.grounded) e.body.vy = Math.max(e.body.vy, 8);
    this.game.audio.play('dash');
  }

  updateAttack(e, dt) {
    const A = e.attack;
    if (!A) return;
    e.atkT += dt;
    if (e.atkT >= A.start && e.atkT <= A.end) {
      const hx = e.body.x + A.ox * e.size * e.facing, hy = e.body.y + A.oy * e.size;
      for (const o of this.ents) {
        if (!this.foes(e, o) || o.state !== 'play' || o.invuln > 0 || o.safe > 0 || e.hitSet.has(o)) continue;
        const cx = o.body.x, cy = o.body.y + 0.6 * o.size;
        if (Math.hypot(cx - hx, cy - hy) < A.r * e.size + 0.45 * o.size) {
          e.hitSet.add(o);
          const pw = e.attackPower || A;
          const dirX = A.radial ? Math.sign(cx - e.body.x) || e.facing : e.facing;
          this.hit(o, e, pw.dmg, dirX * A.ax, A.ay, pw.base, pw.scale);
        }
      }
    }
    if (e.atkT >= A.total) e.attack = null;
  }

  hit(target, by, dmg, ax, ay, base, scale) {
    target.damage = Math.min(999, target.damage + dmg);
    const kb = (base + target.damage * scale) * this.wild * target.weight;
    if (by) by.bonks = (by.bonks || 0) + 1;
    this.freeze = kb > 14 ? 0.09 : 0.035; // a big hit stops the world for a blink
    const len = Math.hypot(ax, ay) || 1;
    target.body.vx = (ax / len) * kb;
    target.body.vy = (ay / len) * kb;
    target.body.grounded = false;
    target.hitstun = 0.12 + kb * 0.022;
    target.attack = null;
    target.charging = false;
    if (by) target.lastHitBy = by;
    target.safe = 0;
    target.ch.squash(0.7);
    const pos = new THREE.Vector3(target.body.x, target.body.y + 0.7, 0.5);
    this.confetti.burst(pos, 0, { count: 8 + Math.floor(kb), speed: 3 + kb * 0.3, size: 0.15, colors: [COLORS.gold, COLORS.white, GLOVE] });
    this.puffs.burst(pos, 0xffffff, { count: 5, size: 0.3, life: 0.35, gravity: 0 });
    this.game.audio.play(kb > 14 ? 'boing' : 'bump');
    if (kb > 16) this.shake = 0.25;
  }

  knockOut(e) {
    e.stocks--;
    e.falls++;
    if (e.lastHitBy && e.lastHitBy !== e) e.lastHitBy.kos++;
    const cx = THREE.MathUtils.clamp(e.body.x, BLAST.left + 3, BLAST.right - 3);
    const cy = THREE.MathUtils.clamp(e.body.y, BLAST.bottom + 3, BLAST.top - 3);
    this.confetti.burst(new THREE.Vector3(cx, cy, 0.5), 0, { count: 40, speed: 10, colors: [e.color, COLORS.gold, COLORS.white], life: 1.2 });
    this.game.audio.play('pop');
    this.game.audio.play('whoosh');
    this.shake = 0.3;
    e.state = 'out';
    e.respawnT = 1.4;
    this.items.lose(e);
    e.safe = 0;
    e.charging = false;
    e.attack = null;
    e.ch.group.visible = false;
    e.glove.visible = false;
    if (e.stocks <= 0 && !e.bot) this.game.ui.toast(t('brawl.ghostToast', { name: e.name }));
  }

  respawn(e) {
    e.damage = 0;
    e.hitstun = 0;
    e.lastHitBy = null;
    e.body.vx = e.body.vy = 0;
    const x = (e.index % 2 ? 1 : -1) * (1 + (e.index % 3) * 2);
    e.body.x = x;
    e.body.y = 12;
    e.ch.group.visible = true;
    if (e.stocks > 0) {
      e.state = 'play';
      e.invuln = 2.2;
      const cloud = makeCloud(Math.random, 0.7);
      cloud.position.set(x, 11.6, 0);
      this.scene.add(cloud);
      const solid = { x: x - 1.2, y: 11.6, w: 2.4, h: 0.4, oneWay: true, cloud: true };
      this.solids.push(solid);
      this.respawnClouds.push({ cloud, solid, t: 3.5, owner: e });
      e.body.y = 12;
    } else if (e.bot) {
      e.state = 'gone';
      e.ch.group.visible = false;
    } else {
      e.state = 'ghost';
      e.bubble.visible = true;
      e.body.y = 9;
    }
  }

  // ---------- update ----------

  updateFighter(e, dt) {
    const b = e.body;
    const inp = e.bot ? e.brain.input(e, dt, this) : this.input(e.p) || { x: 0, y: 0, a: false, b: false, aPressed: false, bPressed: false };
    const playing = this.state === 'play';
    e.invuln = Math.max(0, e.invuln - dt);
    e.pushCd -= dt;

    if (e.state === 'out') {
      e.respawnT -= dt;
      if (e.respawnT <= 0) this.respawn(e);
      return;
    }
    if (e.state === 'gone') return;

    if (e.state === 'ghost') {
      b.vx = approach(b.vx, inp.x * 7, 30 * dt);
      b.vy = approach(b.vy, inp.y * 7, 30 * dt);
      b.x = THREE.MathUtils.clamp(b.x + b.vx * dt, BLAST.left + 4, BLAST.right - 4);
      b.y = THREE.MathUtils.clamp(b.y + b.vy * dt, -4, 18);
      if (playing && inp.bPressed && e.pushCd <= 0) {
        e.pushCd = 1;
        this.game.audio.play('bubble');
        this.puffs.burst(new THREE.Vector3(b.x, b.y + 0.6, 0.5), e.p.color, { count: 10, size: 0.3, gravity: 0, life: 0.4 });
        for (const o of this.ents) {
          if (o.state !== 'play' || o.invuln > 0 || !this.foes(e, o)) continue;
          const dx = o.body.x - b.x, dy = o.body.y - b.y;
          const d = Math.hypot(dx, dy);
          if (d < 2.2) { o.body.vx += (dx / (d || 1)) * 6; o.body.vy += 4; o.hitstun = 0.15; }
        }
      }
      e.bubble.position.set(b.x, b.y + 0.55, 0);
      e.ch.group.position.set(b.x, b.y, 0);
      e.ch.spin += dt * 2;
      e.ch.faceSide(b.vx >= 0 ? 1 : -1);
      e.ch.update(dt, { grounded: false });
      e.glove.visible = false;
      return;
    }

    const canAct = playing && e.hitstun <= 0;
    // Rolling: quick, low, and nothing hits you.
    e.rollCd -= dt;
    if (b.grounded) e.airRoll = true;
    if (playing && inp.cPressed && e.hitstun <= 0 && e.rollCd <= 0 && !e.attack && (b.grounded || e.airRoll)) {
      e.safe = ROLL.time;
      e.rolled = true;
      e.rollCd = ROLL.cd;
      e.rollDir = Math.abs(inp.x) > 0.3 ? Math.sign(inp.x) : e.facing;
      e.charging = false;
      if (!b.grounded) { e.airRoll = false; b.vy = Math.max(b.vy, 2); }
      this.game.audio.play('dash');
      this.puffs.burst(new THREE.Vector3(b.x, b.y + 0.2, 0.3), 0xffffff, { count: 6, size: 0.35, life: 0.35, gravity: 0 });
    }
    if (e.safe > 0) {
      e.safe -= dt;
      b.vx = e.rollDir * ROLL.speed * (0.45 + Math.max(0, e.safe / ROLL.time) * 0.55);
      b.vy = b.grounded ? Math.min(b.vy, 0) : b.vy - PHYS.gravity * 0.4 * dt;
    } else
    // Fighting.
    if (e.hitstun > 0) {
      e.hitstun -= dt;
      b.vx *= Math.max(0, 1 - 0.8 * dt);
      b.vy = Math.max(PHYS.maxFall, b.vy - PHYS.gravity * 0.75 * dt);
    } else {
      const acc = b.grounded ? PHYS.accel : PHYS.airAccel;
      const tx = canAct && !e.charging ? inp.x * PHYS.speed : 0;
      b.vx = approach(b.vx, tx, acc * dt);
      if (b.grounded) { e.airJumps = PHYS.airJumps; e.coyote = PHYS.coyote; } else e.coyote = (e.coyote || 0) - dt;
      if (canAct && inp.aPressed) {
        if (b.grounded && b.ground?.oneWay && inp.y < -0.5) {
          b.dropTimer = 0.25;
        } else if (e.coyote > 0) {
          b.vy = PHYS.jump; e.coyote = 0; e.ch.squash(1.3); this.game.audio.play('jump');
        } else if (e.airJumps > 0) {
          e.airJumps--; e.flew = true; b.vy = PHYS.jump2; e.ch.squash(1.3); this.game.audio.play('doubleJump');
        }
      }
      // Holding jump while falling floats a little: easier recovery.
      const floaty = inp.a && b.vy < 0 ? 0.45 : 1;
      const g = b.vy < 0 || !inp.a ? PHYS.gravity * PHYS.fallMul * floaty : PHYS.gravity;
      b.vy = Math.max(PHYS.maxFall * (floaty < 1 ? 0.45 : 1), b.vy - g * dt);
      if (canAct && Math.abs(inp.x) > 0.2 && !e.attack) e.facing = Math.sign(inp.x);

      // Attacks: tap B for quick moves, hold to charge a smash.
      if (canAct && !e.attack) {
        if (inp.bPressed && e.item === 'bomb') this.items.throwBomb(e);
        else if (inp.bPressed && e.item === 'hammer') { this.startAttack(e, 'hammer'); e.uses--; } else if (inp.bPressed) { e.charging = true; e.charge = 0; e.chargeDir = { x: inp.x, y: inp.y }; }
        if (e.charging) {
          if (inp.b) {
            e.charge += dt;
          } else {
            e.charging = false;
            const dir = e.chargeDir;
            if (e.charge > 0.3) this.startAttack(e, 'smash');
            else if (dir.y > 0.5) this.startAttack(e, 'up');
            else if (dir.y < -0.5) this.startAttack(e, 'spin');
            else this.startAttack(e, 'jab');
            e.charge = Math.min(1, e.charge);
          }
        }
      }
    }
    this.updateAttack(e, dt);
    if (e.item === 'hammer' && e.uses <= 0 && !e.attack) { this.items.lose(e); this.puffs.burst(new THREE.Vector3(b.x + e.facing * 0.7, b.y + 1, 0.4), 0xff9fb0, { count: 6, size: 0.3, life: 0.4 }); }
    // a trail behind anybody who really flies
    if (e.hitstun > 0 && Math.hypot(b.vx, b.vy) > 15 && (e.trail = (e.trail || 0) - dt) <= 0) { e.trail = 0.04; this.puffs.burst(new THREE.Vector3(b.x, b.y + 0.6, -0.2), e.color, { count: 1, size: 0.5, life: 0.45, gravity: 0 }); }

    moveBody(b, dt, this.solids);
    if (b.justLanded) e.ch.squash(0.75);
    if (b.x < BLAST.left || b.x > BLAST.right || b.y < BLAST.bottom || b.y > BLAST.top) {
      this.knockOut(e);
      return;
    }

    e.ch.faceSide(e.facing);
    e.ch.spin = e.attackKind === 'spin' && e.attack ? (e.atkT / e.attack.total) * Math.PI * 2 : 0;
    e.ch.group.rotation.z = e.safe > 0 ? -e.rollDir * (1 - e.safe / ROLL.time) * Math.PI * 2 : e.hitstun > 0.15 ? Math.sin(this.time * 22) * 0.5 : 0;
    e.ch.group.position.set(b.x, b.y, 0);
    e.ch.group.visible = invulnBlink(e.ch, e.invuln > 0, this.time, 7);
    e.ch.update(dt, { moving: Math.min(1, Math.abs(b.vx) / PHYS.speed), grounded: b.grounded, vy: b.vy });
    if (e.safe > 0) e.ch.group.position.y += 0.5 * (1 - Math.abs(1 - 2 * (e.safe / ROLL.time))) * e.size;

    // Glove position follows the current move.
    const g = e.glove;
    g.visible = e.ch.group.visible;
    let gx = 0.55 * e.facing, gy = 0.55, scale = 1, swing = 0;
    if (e.charging && e.charge > 0.12) {
      gx = -0.3 * e.facing + Math.sin(this.time * 50) * 0.04;
      scale = 1 + Math.min(1, e.charge) * 0.8;
    }
    if (e.attack) {
      const A = e.attack;
      const k = Math.min(1, e.atkT / A.start);
      const out = e.atkT < A.end ? k : 1 - (e.atkT - A.end) / (A.total - A.end);
      if (e.attackKind === 'spin') {
        const ang = (e.atkT / A.total) * Math.PI * 4;
        gx = Math.cos(ang) * 1.0; gy = 0.55;
      } else {
        gx = THREE.MathUtils.lerp(0.55 * e.facing, A.ox * e.facing, out);
        gy = THREE.MathUtils.lerp(0.55, A.oy, out);
      }
      if (e.attackKind === 'smash') scale = 1.6;
      if (e.attackKind === 'hammer') { swing = Math.min(1, e.atkT / A.end); gx = (0.5 + swing * 0.5) * e.facing; gy = 1.1 - swing * 0.5; }
    }
    if (e.safe > 0) g.visible = false;
    if (e.itemMesh) {
      const m = e.itemMesh;
      m.visible = e.ch.group.visible && e.safe <= 0;
      m.scale.setScalar(e.item === 'hammer' ? 1.35 : 1);
      if (e.item === 'hammer') {
        const ang = -e.facing * (e.attack && e.attackKind === 'hammer' ? -0.9 + swing * 2.6 : 0.35);
        m.rotation.z = ang;
        m.position.set(b.x + gx - Math.sin(ang) * 0.6, b.y + gy + Math.cos(ang) * 0.6, 0.5);
      } else { m.position.set(b.x, b.y + 1.75, 0.2); if (m.userData.spark) m.userData.spark.scale.setScalar(1 + Math.sin(this.time * 25) * 0.4); }
    }
    g.position.set(b.x + gx * e.size, b.y + gy * e.size, 0.45 * e.size);
    scale *= e.size;
    g.scale.set(scale * (e.facing >= 0 ? 1 : -1), scale, scale);
  }

  updateCamera(dt) {
    const pts = this.ents.filter((e) => e.state === 'play' || e.state === 'ghost').map((e) => e.body);
    // closer when they are near each other (not with Calm screen on: then it always shows all of the stage)
    const near = shakeScale() > 0 && this.state === 'play' && pts.length;
    let [minX, maxX, minY, maxY] = near ? [99, -99, 0.4, 5.5] : [-9, 9, -1, 9];
    for (const b of pts) {
      minX = Math.min(minX, b.x - (near ? 3.5 : 2)); maxX = Math.max(maxX, b.x + (near ? 3.5 : 2));
      minY = Math.min(minY, b.y - 1); maxY = Math.max(maxY, b.y + 2.5);
    }
    minX = Math.max(minX, BLAST.left + 2); maxX = Math.min(maxX, BLAST.right - 2);
    minY = Math.max(minY, BLAST.bottom + 2); maxY = Math.min(maxY, BLAST.top - 2);
    const d = THREE.MathUtils.clamp(this.fitDistance(maxX - minX + 4, maxY - minY + 6), near ? 14 : 18, 46);
    const target = new THREE.Vector3((minX + maxX) / 2, (minY + maxY) / 2 + 0.5, d);
    const k = Math.min(1, dt * 2.5);
    this.camPos.lerp(target, k);
    this.camLook.lerp(new THREE.Vector3(target.x, target.y - 0.6, 0), k);
    this.camera.position.copy(this.camPos);
    if (this.shake > 0) {
      this.shake -= dt;
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 1.5 * shakeScale();
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 1.5 * shakeScale();
    }
    this.camera.lookAt(this.camLook);
    this.confettiOrigin = new THREE.Vector3(this.camLook.x, this.camLook.y + 2, 0);
  }

  checkEnd() {
    if (this.state !== 'play' || this.over) return;
    const alive = this.ents.filter((e) => !e.bot && e.stocks > 0);
    if (this.mode === 'team') {
      if (!alive.length) { this.over = true; this.later(1.2, () => this.end()); } else if (!this.ents.some((e) => e.bot && e.stocks > 0)) this.wonFight();
    } else if (alive.length <= 1) this.end();
  }

  end() {
    if (this.state === 'results') return;
    const cup = this.mode === 'team';
    const list = cup ? this.ents.filter((e) => !e.bot) : [...this.ents];
    const ranked = list.sort((a, b) => (cup ? b.kos - a.kos || (b.bonks || 0) - (a.bonks || 0) : b.stocks - a.stocks || a.damage - b.damage || b.kos - a.kos));
    this.later(0, () => {
      for (const e of this.ents) { e.tag.style.display = 'none'; e.glove.visible = false; }
    });
    for (const p of this.pops) p.el.remove();
    this.pops = [];
    this.finish({
      title: cup ? (this.cupWon ? t('brawl.cupWin') : t('brawl.cupLose', { n: (this.round || 0) + 1 })) : t('win', { name: ranked[0]?.name }),
      subtitle: t(cup ? 'brawl.cupSub' : 'brawl.sub'),
      rows: ranked.map((e, i) => ({
        css: e.css, name: e.name, value: cup ? t('brawl.bonks', { n: e.bonks || 0 }) : e.stocks > 0 ? t('brawl.left', { n: e.stocks }) : t('brawl.ghost'),
        detail: t('brawl.detail', { k: e.kos, f: e.falls }), crown: i === 0 && (!cup || this.cupWon),
      })),
      stars: cup ? (this.cupWon ? 5 : 1 + (this.round || 0)) : 3, won: !cup || !!this.cupWon,
    });
  }

  updateVote(dt) {
    this.stage.update?.(dt, this, false);
    this.updateCamera(dt);
    this.picker?.update(dt);
  }

  update(dt) {
    if (this.state === 'vote') { this.updateVote(dt); return; }
    if (this.freeze > 0 && this.state === 'play') { this.freeze -= dt; dt *= 0.08; }
    this.stage.update?.(dt, this, this.state === 'play' && !this.over);
    this.items.update(dt, this.state === 'play' && !this.over);
    for (const e of this.ents) this.updateFighter(e, dt);
    this.pops = this.pops.filter((p) => {
      p.t += dt;
      if (p.t > 1) { p.el.remove(); return false; }
      this.game.ui.place(p.el, new THREE.Vector3(p.x, p.y + p.t, 0), this.camera);
      return true;
    });
    for (const rc of this.respawnClouds) {
      rc.t -= dt;
      const onIt = rc.owner.body.grounded && rc.owner.body.ground === rc.solid;
      if (rc.t <= 0 || (!onIt && rc.t < 3.2)) {
        rc.dead = true;
        this.scene.remove(rc.cloud);
        this.solids = this.solids.filter((s) => s !== rc.solid);
      }
    }
    this.respawnClouds = this.respawnClouds.filter((r) => !r.dead);
    this.updateCamera(dt);

    for (const e of this.ents) {
      if (e.p) ownHint(this, e, this.hintFor(e), new THREE.Vector3(e.body.x, e.body.y + 3.3, 0));
      const show = (e.state === 'play' || e.state === 'ghost') && this.state !== 'results';
      e.tag.style.display = show ? '' : 'none';
      if (!show) continue;
      const pct = Math.round(e.damage);
      const heat = Math.min(1, e.damage / 120);
      const col = e.state === 'ghost' ? '#9a94b2' : `hsl(${Math.round(50 - heat * 50)}, 95%, ${Math.round(48 - heat * 8)}%)`;
      const dots = '●'.repeat(Math.max(0, e.stocks));
      e.tag.innerHTML = e.state === 'ghost' ? t('brawl.ghostTag') : `<span style="color:${col}">${pct}%</span><small style="color:${e.css}">${dots}</small>`;
      e.tagPos.set(e.body.x, e.body.y + (e.itemMesh ? 3 : 2.3) * (e.size > 1 ? 1.3 : 1), 0);
      this.game.ui.place(e.tag, e.tagPos, this.camera);
    }

    if (this.updateResults(dt)) return;
    if (this.state === 'play') {
      if (this.mode === 'team') this.fightT += dt;
      else this.timeLeft -= dt;
      if (this.wild === 1 && (this.mode === 'team' ? this.fightT > 80 : this.timeLeft < WILD_AT)) { this.wild = 1.45; this.game.ui.toast(t('brawl.wild'), 2200); this.game.audio.play('go'); }
      this.checkEnd();
      if (this.timeLeft <= 0 && this.state === 'play') { this.timeLeft = 0; this.end(); }
    }
    if (this.state !== 'intro' && this.state !== 'results') {
      const m = Math.floor(Math.ceil(this.timeLeft) / 60), s = Math.ceil(this.timeLeft) % 60;
      const left = this.mode === 'team' ? `<b>${t('brawl.round', { n: this.round + 1 })}</b>` : `<span class="big-num">${m}:${String(s).padStart(2, '0')}</span>`;
      this.game.ui.setTop(`<div class="pill">${left}</div><div class="pill hud-title">${t('game.brawl')}</div>`);
    }
    this.game.ui.bar(this.players, (p) => {
      const e = this.ents.find((x) => x.p === p);
      return e ? esc(e.stocks > 0 ? `${'●'.repeat(e.stocks)} ${Math.round(e.damage)}%` : t('brawl.ghostTag')) : '';
    });
  }
}

/** A grumble fighter with the few things updateFighter asks of a Character. The champion has a crown and a cape. */
function makeFoe(color, size, champion) {
  const group = new THREE.Group(), body = makeGrumble(color);
  body.scale.setScalar(1.3 * size);
  group.add(body);
  let cape = null;
  if (champion) {
    cape = new THREE.Mesh(sharedGeo('brCape', () => new THREE.BoxGeometry(0.95, 1.05, 0.06).translate(0, -0.5, 0)), toon(0xff3b5c));
    cape.position.set(0, 0.85, -0.42);
    const crown = new THREE.Mesh(sharedGeo('brCrown', () => new THREE.CylinderGeometry(0.3, 0.24, 0.2, 6, 1)), toon(COLORS.gold));
    crown.position.y = 1.02;
    body.add(cape, crown);
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Mesh(sharedGeo('brPoint', () => new THREE.ConeGeometry(0.07, 0.18, 5)), toon(COLORS.gold));
      sp.position.set(Math.cos(i * 1.047) * 0.27, 0.18, Math.sin(i * 1.047) * 0.27);
      crown.add(sp);
    }
  }
  let sq = 1, side = 1, turn = 0.8, time = 0;
  return {
    group, spin: 0,
    squash(v) { sq = v; },
    faceSide(v) { side = v; },
    update(dt, m = {}) {
      time += dt;
      sq += (1 - sq) * Math.min(1, dt * 10);
      turn += (side * 0.85 - turn) * Math.min(1, dt * 14);
      const hop = m.grounded ? Math.abs(Math.sin(time * 11)) * 0.14 * (m.moving || 0) : 0;
      body.position.y = hop * size;
      body.scale.set(1.3 * size * (2 - sq), 1.3 * size * sq, 1.3 * size * (2 - sq));
      body.rotation.y = turn + this.spin;
      if (cape) cape.rotation.x = 0.25 + (m.moving || 0) * 0.6 + Math.sin(time * 6) * 0.08;
    },
  };
}
