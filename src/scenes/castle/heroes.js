import * as THREE from 'three';
import { MiniGame } from '../../core/minigame.js';
import { COLORS, toon, sharedGeo } from '../../core/palette.js';
import { t } from '../../core/i18n.js';
import { TEAM_COLORS } from '../../core/teams.js';
import { mesh } from './props.js';

// What a hero of Knights & Builders can do that is the same in Versus (castle.js) and in the campaign
// (castle-campaign.js): the knight's sword and shield, the archer's bow and rope, and the Knight-Builder who plays alone.
// The scenes keep what differs: the map, what a hit does, and the builder.

export const BUBBLE_TIME = 3;
export const MAX_HITS = 3;
export const HIT_RESET = 5; // hits are forgotten after this long without a new one
export const CHARGE_FULL = 0.75;
export const DRAW_FULL = 0.7;
export const BEAN_SCALE = 1.15;
export const PHYS = { speed: 6.2, accel: 60, airAccel: 40, jump: 14.5, jump2: 0, doubleJump: false, gravity: 38, fallMul: 1.6, coyote: 0.1, buffer: 0.14, maxFall: -20 };
export const PHYS_SLOW = { ...PHYS, speed: 3.4 };
export const CLASSES = ['builder', 'knight', 'archer'];
export const GLYPH = { builder: '⚒', knight: '⚔', archer: '➶', hero: '⚔⚒' };

const clamp = THREE.MathUtils.clamp;

export class HeroScene extends MiniGame {
  updateKnight(e, inp, bHeld, bPress, dt) {
    e.shield = !!inp.c && e.swingT <= 0;
    if (e.shield) { e.charging = false; e.charge = 0; return; }
    if (bPress) { e.charging = true; e.charge = 0; }
    if (e.charging && bHeld) {
      const was = e.charge;
      e.charge += dt;
      if (was < CHARGE_FULL && e.charge >= CHARGE_FULL) {
        this.game.audio.play('star');
        this.puffs.burst(new THREE.Vector3(e.body.x, e.body.y + 1.6, 0.6), COLORS.gold, { count: 6, size: 0.3, life: 0.4 });
      }
    }
    if (e.charging && !bHeld) {
      e.charging = false;
      this.swing(e, e.charge >= CHARGE_FULL);
      e.charge = 0;
    }
  }

  /**
   * Playing alone: the Knight-Builder fights and builds without changing class. [B]: the knight's sword (hold
   * for a big slash); [C]: the builder's build where you aim (hold [C] to keep building, or on a block to take
   * it down); stick down + [B]: the next piece. (No shield: [C] is the hammer.)
   */
  updateKnightBuilder(e, inp, dt) {
    const down = inp.y < -0.5;
    const sword = { ...inp, c: false, cPressed: false };
    if (down && !e.charging) { sword.b = false; sword.bPressed = false; }
    this.updateKnight(e, sword, !!sword.b, !!sword.bPressed, dt);
    this.updateBuilder(e, { ...inp, cPressed: down && !!inp.bPressed && !e.charging }, !!inp.c, !!inp.cPressed, dt);
  }

  makeArrow(color, rope = false) {
    const g = new THREE.Group();
    const shaft = mesh(sharedGeo('kbShaft', () => new THREE.CylinderGeometry(0.035, 0.035, 0.85, 6)), toon(rope ? 0xf7e1a6 : COLORS.icing));
    shaft.rotation.z = Math.PI / 2;
    const cup = mesh(sharedGeo('kbCup', () => new THREE.SphereGeometry(0.12, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2)), toon(rope ? 0xff8c42 : color), 0.45, 0, 0);
    cup.rotation.z = -Math.PI / 2;
    const fl = mesh(sharedGeo('kbFletch', () => new THREE.ConeGeometry(0.12, 0.24, 3)), toon(color), -0.4, 0, 0);
    fl.rotation.z = Math.PI / 2;
    g.add(shaft, cup, fl);
    this.scene.add(g);
    return g;
  }

  aimOf(e, inp) {
    const m = Math.hypot(inp.x, inp.y);
    if (m < 0.3) return { x: e.facing, y: 0 };
    return { x: inp.x / m, y: inp.y / m };
  }

  shoot(e, power) {
    if (e.arrows <= 0) {
      this.floater(t('castle.noArrows'), new THREE.Vector3(e.body.x, e.body.y + 2, 0.5), e.css, 0.9);
      this.game.audio.play('bump');
      return;
    }
    e.arrows--;
    const speed = 13 + 13 * clamp(power / DRAW_FULL, 0, 1);
    const sx = e.body.x + e.aimX * 0.5, sy = e.body.y + 0.8 + e.aimY * 0.5;
    this.arrows.push({ owner: e, team: e.team, mesh: this.makeArrow(e.p ? e.p.color : TEAM_COLORS[e.team]), state: 'fly', rope: false, t: 0, x: sx, y: sy, vx: e.aimX * speed, vy: e.aimY * speed + 1 });
    e.ch.squash(0.85);
    this.game.audio.play('dash');
  }

  shootRope(e) {
    e.ropeCd = 1.2;
    const sx = e.body.x + e.aimX * 0.5, sy = e.body.y + 0.8 + e.aimY * 0.5;
    // Straight up if you are not aiming: the rope is for climbing.
    let ax = e.aimX, ay = e.aimY;
    if (Math.abs(ay) < 0.3) { ax = e.facing * 0.5; ay = 0.87; }
    const a = { owner: e, team: e.team, mesh: this.makeArrow(e.p ? e.p.color : TEAM_COLORS[e.team], true), state: 'fly', rope: true, t: 0, x: sx, y: sy, vx: ax * 24, vy: ay * 24 };
    this.arrows.push(a);
    e.ropeArrow = a;
    this.game.audio.play('whoosh');
  }

  updateArcher(e, inp, bHeld, bPress, dt) {
    const aim = this.aimOf(e, inp);
    e.aimX = aim.x; e.aimY = aim.y;
    if (Math.abs(aim.x) > 0.2) e.facing = Math.sign(aim.x);
    if (inp.cPressed && e.ropeCd <= 0 && !e.zip) this.shootRope(e);
    if (bPress) { e.drawing = true; e.draw = 0; }
    if (e.drawing && bHeld) e.draw = Math.min(DRAW_FULL, e.draw + dt);
    if (e.drawing && !bHeld) {
      e.drawing = false;
      this.shoot(e, e.draw);
      e.draw = 0;
    }
  }

  startZip(e, a) {
    e.zip = { arrow: a, x: a.x, y: a.y, t: 0 };
    e.climbing = false;
  }

  updateZip(e, inp, dt) {
    const z = e.zip, b = e.body;
    z.t += dt;
    const dx = z.x - b.x, dy = z.y - (b.y + 0.9);
    const d = Math.hypot(dx, dy);
    if (d < 0.9 || z.t > 1.6 || z.arrow.state !== 'stuck' || inp.aPressed) {
      // Let go with a little hop so you can land on the ledge.
      b.vy = inp.aPressed ? PHYS.jump : Math.max(b.vy, dy > -0.5 ? 9 : 2);
      b.vx *= 0.5;
      e.zip = null;
      z.arrow.state = 'gone';
      return;
    }
    b.vx = (dx / d) * 15;
    b.vy = (dy / d) * 15;
  }

  floater(text, pos, css, life) {
    const el = this.game.ui.label('label player-tag');
    el.textContent = text;
    el.style.color = css;
    this.floaters.push({ el, pos, life, max: life });
  }

  updateFloaters(dt) {
    for (const f of this.floaters) {
      f.life -= dt;
      f.pos.y += dt * 1.2;
      this.game.ui.place(f.el, f.pos, this.camera);
      f.el.style.opacity = String(clamp((f.life / f.max) * 2, 0, 1));
      if (f.life <= 0) f.el.remove();
    }
    this.floaters = this.floaters.filter((f) => f.life > 0);
  }
}
