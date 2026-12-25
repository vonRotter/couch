import * as THREE from 'three';
import { t } from '../../../core/i18n.js';
import { markA11y } from '../../../core/outline.js';
import { Character } from '../../../core/character.js';
import { makeNpcModel } from '../../solo/npcs.js';
import { arcadeOf } from '../scores.js';
import { M, SPH, BOX, CYL, TOR, toon, checker } from './util.js';

// Paddle Pals (a bat-and-ball game): bat the ball back past the other side's paddle. Where the ball meets your
// paddle sends it up or down (the edges at a sharp angle), and it gets a little faster with every hit. Teaches
// timing and angles, and spin: a paddle on the move when it hits makes the ball curve that way.
// Six villagers to beat, one after the other (PALS): each plays in a way of their own and has a weak side to find
// (Pip is gentle and goes easier when you are behind; nobody else does). Before the first serve the stick, left or
// right, picks among those already beaten and the next one. Or a friend: another controller (a second gamepad, or
// Enter on the arrow keys) presses [A] to take the other paddle. First to 5 points. The high score is your longest
// rally (hits back and forth); who is beaten is saved with it (progress.arcade.pals).
// Help me play: game speed; forgiving timing catches balls a little past the paddle's ends; aim help marks where
// the ball will reach your side. Puzzle: bat the ball back N times in a row.

const W = 18, H = 11;
const PX = 8.0; // the paddles' x (left -PX, right +PX)
const HH = 1.3; // half a paddle
const BR = 0.26;
export const PONG_TO = 5;

// feet: how fast they move; read: from how far away they see where a curving ball really goes; err: how far off the
// middle they hit; hh: half their paddle; spin: how much they put in; aim: they hit it to where you are not;
// up: how much faster the ball gets with each of their hits; smash: every so many hits, one very hard (you see it coming)
export const PALS = [
  { id: 'pip', color: 0x9a94b2, feet: 3.7, read: 2, err: 2.4, hh: HH, spin: 0, aim: 0, up: 0.1, gentle: true },
  { id: 'mumble', color: 0x3f9a32, feet: 3.7, read: 3, err: 1.8, hh: 2.0, spin: 0, aim: 0.15, up: 0.15 },
  { id: 'rosa', color: 0xe0459a, feet: 6.6, read: 9, err: 1.5, hh: HH, spin: 4.5, aim: 0.3, up: 0.4 },
  { id: 'hoot', color: 0x8a5a32, feet: 6.2, read: 3.5, err: 0.9, hh: HH, spin: 0, aim: 0.95, up: 0.55 },
  { id: 'coach', color: 0x2f7fd0, feet: 10.5, read: 6, err: 0.8, hh: HH, spin: 2, aim: 0.6, up: 1.1 },
  { id: 'grumbleton', color: 0x7a3ad0, feet: 11, read: 9, err: 0.7, hh: 1.4, spin: 3, aim: 0.75, up: 0.6, smash: 3 },
];
const SPIN = 0.42; // how much of a moving paddle's speed goes into the ball as spin

export class PongGame {
  constructor(kit) {
    this.kit = kit;
    this.goal = kit.puzzle?.goal?.rally || 0;
    this.w = W + 2.6; this.h = H; // (the players stand behind their paddles)
    const root = kit.root;
    const floor = checker(18, 11, '#5fc77a', '#56bd70');
    floor.position.y = -0.05;
    root.add(floor);
    root.add(M(BOX(0.12, 0.04, H), 0xffffff, 0, 0.0, 0));
    root.add(M(TOR(1.4, 0.06), 0xffffff, 0, 0.0, 0).rotateX(Math.PI / 2));
    for (const x of [-1, 1]) root.add(M(BOX(1.3, 0.08, H), 0x3f9a5a, x * (W / 2 + 0.65), -0.06, 0));
    const pad = (color) => {
      const g = new THREE.Group();
      const body = M(BOX(0.42, 0.55, 1), color);
      g.add(body);
      g.userData.body = body;
      markA11y(g, 'player', [body]);
      root.add(g);
      return g;
    };
    this.me = pad(kit.p?.color ?? 0xff5d73);
    this.them = pad(PALS[0].color);
    this.meBean = new Character(kit.p?.color ?? 0xff5d73, { hat: kit.p?.hat ?? 0 });
    this.meBean.group.scale.setScalar(0.95);
    root.add(this.meBean.group);
    this.ballM = M(SPH(BR, 14, 10), 0xffffff);
    markA11y(this.ballM, 'item');
    root.add(this.ballM);
    this.mark = M(TOR(0.42, 0.06), 0xffd23f);
    this.mark.rotation.x = Math.PI / 2;
    root.add(this.mark);
    this.trail = [...Array(7)].map((_, i) => { const m = M(SPH(BR * (0.8 - i * 0.09), 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.55 - i * 0.07, depthWrite: false })); m.visible = false; root.add(m); return m; });
    this.trailP = [];
    this.two = false;
    this.who = -1;
    if (!this.goal) this.pals = Math.min(PALS.length, arcadeOf(kit.game.roster.progress).pals || 0); // how many are beaten
    this.choose(Math.min(PALS.length - 1, this.pals || 0));
    this.reset();
  }

  /** Who stands on the other side. */
  choose(i) {
    if (i === this.who && !this.two) return;
    this.who = i;
    const P = this.pal = PALS[i];
    this.them.userData.body.material = toon(this.two ? 0x5b4fd8 : P.color);
    if (this.theirBean) this.kit.root.remove(this.theirBean.group);
    this.theirBean = this.two ? new Character(0x5b4fd8) : makeNpcModel(P.id);
    this.theirBean.group.scale.setScalar(0.95);
    this.kit.root.add(this.theirBean.group);
    this.hitsLeft = P.smash || 0;
  }

  get hh2() { return this.two ? HH : this.pal.hh; }

  reset() {
    this.mine = 0; this.theirs = 0;
    this.rally = 0;
    this.score = 0; // the longest rally
    this.y1 = 0; this.y2 = 0;
    this.v1 = 0; this.v2 = 0; // how fast the paddles move (spin)
    this.state = 'play';
    this.speed = 7.6;
    this.server = 1;
    this.aiErr = 0;
    this.serve(1);
  }

  serve(who) {
    this.server = who;
    this.waitT = who === 2 && !this.two ? 1.0 : 0;
    this.held = true;
    this.rally = 0;
    this.myHits = 0;
    this.speed = 7.6;
  }

  launch() {
    this.held = false;
    const dir = this.server === 1 ? 1 : -1;
    const a = (this.kit.rng() - 0.5) * 0.7;
    this.ball = { x: -dir * (PX - 0.6), z: (this.server === 1 ? this.y1 : this.y2), vx: Math.cos(a) * this.speed * dir, vz: Math.sin(a) * this.speed, spin: this.server === 1 ? this.v1 * SPIN : 0 };
    this.kit.sfx('jump');
    this.kit.did('serve');
  }

  update(dt, I) {
    // a friend takes Pip's paddle
    if (!this.two && !this.goal) {
      const d = this.kit.join2?.();
      if (d) { this.two = d; this.choose(0); this.kit.sfx('join'); this.kit.toast?.(t('arc.pong.joined')); if (d.id === 'kb1') this.kit.takeArrows?.(); }
    }
    // before the first serve: who to play (left, right)
    if (this.held && !this.two && !this.goal && this.mine + this.theirs === 0 && I.stepX) {
      const n = Math.max(0, Math.min(Math.min(PALS.length - 1, this.pals), this.who + I.stepX));
      if (n !== this.who) { this.choose(n); this.kit.sfx('select'); this.greet(); }
    }
    if (!this.greeted && !this.goal && !this.two) this.greet();
    const sp = 9, z1 = this.y1, z2 = this.y2;
    this.y1 = Math.max(-H / 2 + HH, Math.min(H / 2 - HH, this.y1 - I.y * sp * dt));
    if (Math.abs(I.y) > 0.3) this.kit.did('move');
    if (this.two) {
      const d = this.two;
      this.y2 = Math.max(-H / 2 + HH, Math.min(H / 2 - HH, this.y2 - d.y * sp * dt));
    } else this.ai(dt);
    this.v1 += ((this.y1 - z1) / dt - this.v1) * Math.min(1, dt * 25);
    this.v2 += ((this.y2 - z2) / dt - this.v2) * Math.min(1, dt * 25);
    if (this.held) {
      const y = this.server === 1 ? this.y1 : this.y2;
      this.ball = { x: (this.server === 1 ? -1 : 1) * (PX - 0.6), z: y, vx: 0, vz: 0 };
      if (this.server === 1 && I.aPressed) this.launch();
      else if (this.server === 2 && (this.two ? this.two.aPressed : (this.waitT -= dt) <= 0)) this.launch();
    } else for (let i = 0; i < 4; i++) { this.physics(dt / 4); if (this.held || this.state !== 'play') break; }
    this.draw(dt);
  }

  /** Who it is and how they play, before the first serve. */
  greet() {
    this.greeted = true;
    if (this.who > 0) this.kit.toast?.(t(`arc.pong.h.${this.pal.id}`));
  }

  /** The other side: goes where it thinks the ball will come. A curving ball fools it until it is close enough to read. */
  ai(dt) {
    const b = this.ball, P = this.pal;
    let target = 0;
    if (b && !this.held && b.vx > 0) target = this.predict(PX, PX - b.x < P.read) + this.aiErr;
    const behind = P.gentle ? Math.max(0, this.theirs - this.mine) : 0;
    const max = Math.max(3.2, P.feet + (P.gentle ? this.rally * 0.05 : 0) - behind * 0.8);
    const d = target - this.y2;
    this.y2 += Math.max(-max * dt, Math.min(max * dt, d * Math.min(1, dt * 6)));
    this.y2 = Math.max(-H / 2 + P.hh, Math.min(H / 2 - P.hh, this.y2));
  }

  /** Where the ball will cross x (bouncing off the top and bottom), with its curve or as if it flew straight. */
  predict(x, curve = true) {
    const b = this.ball;
    if (!b || !b.vx) return 0;
    if ((x - b.x) / b.vx < 0) return b.z;
    const lo = -H / 2 + BR, hi = H / 2 - BR, dt = 1 / 60;
    let z = b.z, vz = b.vz, spin = curve ? b.spin || 0 : 0;
    for (let left = (x - b.x) / b.vx; left > 0; left -= dt) {
      const k = Math.min(dt, left);
      vz += spin * k; spin *= Math.exp(-0.5 * k); z += vz * k;
      if (z < lo) { z = 2 * lo - z; vz = Math.abs(vz); spin *= 0.4; } else if (z > hi) { z = 2 * hi - z; vz = -Math.abs(vz); spin *= 0.4; }
    }
    return z;
  }

  physics(dt) {
    const b = this.ball;
    if (b.spin) { b.vz = Math.max(-11, Math.min(11, b.vz + b.spin * dt)); b.spin *= Math.exp(-0.5 * dt); }
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    if (b.z < -H / 2 + BR) { b.z = -H / 2 + BR; b.vz = Math.abs(b.vz); b.spin = (b.spin || 0) * 0.4; this.kit.sfx('land'); }
    if (b.z > H / 2 - BR) { b.z = H / 2 - BR; b.vz = -Math.abs(b.vz); b.spin = (b.spin || 0) * 0.4; this.kit.sfx('land'); }
    const extra = this.kit.timing() > 1 ? 0.35 : 0;
    // my paddle (left)
    if (b.vx < 0 && b.x < -PX + 0.25 + BR && b.x > -PX - 0.4 && Math.abs(b.z - this.y1) < HH + BR + extra) this.hit(1, (b.z - this.y1) / HH);
    // theirs (right): a friend gets forgiving timing from their own settings only through the screen (kept plain)
    if (b.vx > 0 && b.x > PX - 0.25 - BR && b.x < PX + 0.4 && Math.abs(b.z - this.y2) < this.hh2 + BR) this.hit(2, (b.z - this.y2) / this.hh2);
    if (b.x < -W / 2 - 0.5) this.point(2);
    if (b.x > W / 2 + 0.5) this.point(1);
  }

  hit(who, off) {
    const b = this.ball;
    off = Math.max(-1, Math.min(1, off));
    const P = this.pal, theirs = who === 2 && !this.two;
    this.speed = Math.min(22, this.speed + (theirs ? P.up : 0.45));
    let v = this.speed;
    b.spin = (who === 1 ? this.v1 : this.two ? this.v2 : 0) * SPIN;
    if (theirs) {
      // to where you are not, with a curve, and now and then a smash
      if (P.aim) { const away = this.y1 > 0 ? -1 : 1; off = off * (1 - P.aim) + away * (0.45 + this.kit.rng() * 0.5) * P.aim; }
      if (P.spin) b.spin = (this.kit.rng() < 0.5 ? -1 : 1) * P.spin * (0.6 + this.kit.rng() * 0.6);
      if (P.smash && --this.hitsLeft <= 0) { this.hitsLeft = P.smash; v = Math.min(22, v * 1.45); b.spin = 0; this.kit.shake(0.25); this.kit.sfx('dash'); }
    }
    if (who === 1 && Math.abs(b.spin) > 1.6) this.kit.did('spin');
    const a = off * 0.95;
    const dir = who === 1 ? 1 : -1;
    b.vx = Math.cos(a) * v * dir;
    b.vz = Math.sin(a) * v;
    b.x = who === 1 ? -PX + 0.25 + BR : PX - 0.25 - BR;
    this.rally++;
    this.score = Math.max(this.score, this.rally);
    (who === 1 ? this.me : this.them).scale.x = 1.5;
    (who === 1 ? this.meBean : this.theirBean).squash(0.75);
    this.kit.tone(who === 1 ? 72 : 67, 0.1, { type: 'square', vol: 0.07 });
    if (who === 1) {
      this.myHits++;
      this.kit.did(Math.abs(off) > 0.45 ? 'edge' : 'hit');
      if (this.goal && this.myHits >= this.goal) { this.state = 'won'; return; }
    } else this.aiErr = (this.kit.rng() - 0.5) * P.err * (1 + this.rally * 0.08); // (a long rally tires them)
  }

  point(who) {
    if (who === 1) this.mine++; else this.theirs++;
    this.kit.sfx(who === 1 ? 'coin' : 'bump');
    if (who === 2) { this.kit.fail('timing'); this.kit.shake(0.3); }
    if (!this.goal && (this.mine >= PONG_TO || this.theirs >= PONG_TO)) { this.finish(); return; }
    this.serve(who === 1 ? 2 : 1);
  }

  /** The match is over: a pal beaten for the first time makes room for the next one. */
  finish() {
    this.state = 'over';
    this.held = true;
    this.newPal = false;
    if (this.two || this.mine < PONG_TO) return;
    if (this.who === this.pals) { this.newPal = true; this.pals++; arcadeOf(this.kit.game.roster.progress).pals = this.pals; }
    this.kit.confetti(-4, 0);
  }

  draw(dt) {
    this.me.position.set(-PX, 0.25, this.y1);
    this.them.position.set(PX, 0.25, this.y2);
    for (const p of [this.me, this.them]) { p.userData.body.scale.z = (p === this.me ? HH : this.hh2) * 2; p.scale.x += (1 - p.scale.x) * Math.min(1, dt * 10); }
    const b = this.ball || { x: -PX + 0.6, z: 0 };
    this.ballM.position.set(b.x, 0.3, b.z);
    // the players run along behind their paddles
    const smash = !this.two && this.pal.smash && this.hitsLeft === 1 && !this.held && b.vx > 0;
    this.them.position.x += smash ? 0.35 : 0; // (the paddle drawn back: a smash is coming)
    this.them.userData.body.material = toon(smash ? 0xff5d3a : this.two ? 0x5b4fd8 : this.pal.color);
    for (const [c, x, z, v, f] of [[this.meBean, -PX - 0.85, this.y1, this.v1, 1], [this.theirBean, PX + 0.85, this.y2, this.v2, -1]]) {
      c.group.position.set(x, 0, z);
      c.face(f, Math.abs(v) > 1 ? Math.sign(v) * 0.7 : 0);
      c.update(dt || 0, { moving: Math.min(1, Math.abs(v) / 6), grounded: true });
    }
    // a curving ball leaves a golden trail
    this.trailP.unshift([b.x, b.z]);
    this.trailP.length = Math.min(this.trailP.length, 15);
    this.trail.forEach((m, i) => { const q = this.trailP[(i + 1) * 2]; m.visible = !!q && !this.held && Math.abs(b.spin || 0) > 1.2; if (q) m.position.set(q[0], 0.28, q[1]); });
    const lv = this.kit.aim();
    const show = lv > 0 && this.ball && !this.held && this.ball.vx < 0 && (lv >= 2 || this.ball.x < 0);
    this.mark.visible = !!show;
    if (show) this.mark.position.set(-PX + 0.45, 0.05, this.predict(-PX + 0.25 + BR));
  }

  idle(dt) { this.draw(dt); }

  hud() {
    if (this.goal) return [[t('arc.pong.inRow'), this.myHits]];
    const pick = this.held && !this.two && this.pals > 0 && this.mine + this.theirs === 0;
    const name = this.two ? t('arc.pong.p2') : t(`isl.npc.${this.pal.id}`), them = pick ? `${this.who > 0 ? '◀ ' : ''}${name}${this.who < Math.min(PALS.length - 1, this.pals) ? ' ▶' : ''}` : name;
    return [[this.kit.p?.name || t('arc.you'), this.mine], [them, this.theirs], [t('arc.pong.rally'), this.rally]];
  }
  goalText() { return t('arc.pong.goal', { n: this.goal }); }
  /** Before the first serve also: a friend can join, and whom to play. */
  keys() { return this.goal || this.two || this.mine + this.theirs || !this.held ? 'arc.pong.keys' : this.pals ? 'arc.pong.keysPick' : 'arc.pong.keysJoin'; }
  overTitle() {
    if (this.two) return t(this.mine > this.theirs ? 'arc.pong.p1wins' : 'arc.pong.p2wins');
    return t(this.mine > this.theirs ? 'arc.pong.youWin' : 'arc.pong.pipWins', { name: t(`isl.npc.${this.pal.id}`) });
  }
  /** After a win: who is next, and what to look out for. */
  overSub() {
    if (this.two) return '';
    if (this.mine < this.theirs) return this.who > 0 ? t(`arc.pong.h.${this.pal.id}`) : '';
    if (!this.newPal) return '';
    return this.pals < PALS.length ? t('arc.pong.next', { name: t(`isl.npc.${PALS[this.pals].id}`) }) : t('arc.pong.all');
  }
  poorGame() { return this.mine < 2; }
  proper() { return this.mine + this.theirs > 0; } // a match played (the high score is the longest rally)

  steps() {
    return [
      { key: 'arc.pong.t1', on: 'move' },
      { key: 'arc.pong.t2', on: 'serve' },
      { key: 'arc.pong.t3', on: 'edge' },
      { key: 'arc.pong.t4', on: 'spin' },
    ];
  }

  stats() {
    const r = this.score;
    const mastery = [5, 10, 20].filter((n) => r >= n).map((n) => `rally${n}`);
    const won = !this.two && this.mine >= PONG_TO;
    if (won) mastery.push('win', ...(this.who > 0 ? [`win.${this.pal.id}`] : []));
    return { mastery, trials: won ? ['pong.win'] : [] };
  }
}
