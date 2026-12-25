import * as THREE from 'three';

// The grumbles' fighting brain. skill 0..1: how fast it reacts, how often it dodges, and how long it waits between
// punches. It uses the same buttons as a player: walks up, jabs, uppercuts what is above it, charges a smash at someone
// who is far gone, rolls out of the way, picks up things, and jumps back when it is knocked off.

export class BotBrain {
  constructor(skill) {
    this.skill = skill;
    this.think = 0;
    this.rest = 0.6;
    this.hold = 0;
    this.plan = { x: 0, y: 0 };
    this.jumpCd = 0;
    this.seen = null;
    this.leap = 0;
    this.leapX = 0;
  }

  input(e, dt, s) {
    const k = this.skill, b = e.body, out = { x: 0, y: 0, a: false, aPressed: false, b: false, bPressed: false, cPressed: false };
    if (s.state !== 'play') return out;
    this.think -= dt;
    this.rest -= dt;
    this.jumpCd -= dt;

    // in the middle of a jump over a gap: keep going, with another jump when it starts to fall
    if (this.leap > 0 && !b.grounded) {
      this.leap -= dt;
      out.x = this.leapX;
      out.a = true;
      if (b.vy < -1 && this.jumpCd <= 0) { out.aPressed = true; this.jumpCd = 0.35; }
      return out;
    }
    if (b.grounded && this.jumpCd <= 0) this.leap = 0;

    // off the stage: back to the nearest ground, with a jump each time it starts to fall
    const over = s.solids.filter((o) => b.x > o.x - 0.2 && b.x < o.x + o.w + 0.2 && o.y + o.h <= b.y + 0.5);
    if (!b.grounded && !over.length) {
      const home = s.solids.filter((o) => !o.cloud).sort((p, q) => this.gap(b, p) - this.gap(b, q))[0];
      const tx = THREE.MathUtils.clamp(b.x, home.x + 0.8, home.x + home.w - 0.8);
      out.x = Math.sign(tx - b.x);
      out.a = true;
      if (b.vy < -2 && b.y < home.y + home.h + 1.5 && this.jumpCd <= 0) { out.aPressed = true; this.jumpCd = 0.3; }
      this.hold = 0;
      return out;
    }

    // hold a charge until it is full enough, then let go
    if (this.hold > 0) {
      this.hold -= dt;
      out.b = this.hold > 0;
      return out;
    }

    const foes = s.ents.filter((o) => o.state === 'play' && s.foes(e, o));
    const near = foes.sort((p, q) => Math.hypot(p.body.x - b.x, (p.body.y - b.y) * 1.3) - Math.hypot(q.body.x - b.x, (q.body.y - b.y) * 1.3))[0];

    // somebody swings right next to it: roll away, if it is quick enough to notice
    const swing = foes.find((o) => (o.attack || (o.charging && o.charge > 0.35)) && Math.abs(o.body.x - b.x) < 2.4 && Math.abs(o.body.y - b.y) < 1.8);
    if (swing && this.seen !== swing.attack) {
      this.seen = swing.attack;
      if (Math.random() < k * 0.6 && b.grounded) { out.x = Math.sign(b.x - swing.body.x) || 1; if (this.edge(b, s, out.x, 3)) out.x *= -1; out.cPressed = true; return out; }
    }

    if (this.think <= 0) {
      this.think = 0.45 - 0.33 * k + Math.random() * 0.12;
      const item = s.items?.list.filter((i) => i.y < b.y + 3.5).sort((p, q) => Math.abs(p.x - b.x) - Math.abs(q.x - b.x))[0];
      const goal = item && !e.item && Math.abs(item.x - b.x) < 6 && k > 0.3 ? { x: item.x, y: item.y } : near && { x: near.body.x, y: near.body.y, foe: near };
      this.plan = goal ? { x: goal.x - b.x, y: goal.y - b.y, foe: goal.foe } : { x: 0, y: 0 };
    }
    const p = this.plan;
    if (!near) return out;
    const dx = near.body.x - b.x, dy = near.body.y - b.y, ad = Math.abs(dx);
    // keep a little distance while resting between punches
    const want = p.foe && this.rest > 0 && ad < 2.6 ? -Math.sign(dx) * 0.7 : Math.abs(p.x) > 0.9 ? Math.sign(p.x) : 0;
    out.x = this.edge(b, s, want, 1.1) && b.grounded && !(p.y < -1.5) ? 0 : want;
    // they are on the other side of a gap: run and jump (the slower ones wait a little first)
    if (want && !out.x && b.grounded && ad > 3 && this.jumpCd <= 0 && Math.random() < dt * (0.5 + k * 2)) {
      const land = s.solids.some((o) => !o.cloud && (want > 0 ? o.x > b.x : o.x + o.w < b.x) && Math.min(Math.abs(o.x - b.x), Math.abs(o.x + o.w - b.x)) < 9 && o.y + o.h < b.y + 4);
      if (land) { this.leap = 1.6; this.leapX = want; this.jumpCd = 0.35; out.x = want; out.a = out.aPressed = true; return out; }
    }
    if (p.y > 1.6 && b.grounded && this.jumpCd <= 0 && Math.abs(p.x) < 4.5) { out.aPressed = out.a = true; this.jumpCd = 0.5; }
    else if (p.y > 1.2 && !b.grounded) { out.a = true; if (b.vy < 1 && this.jumpCd <= 0 && e.airJumps > 0) { out.aPressed = true; this.jumpCd = 0.6; } }
    if (p.y < -1.6 && b.grounded && b.ground?.oneWay && this.jumpCd <= 0) { out.y = -1; out.aPressed = true; out.x = 0; this.jumpCd = 0.5; }

    if (this.rest <= 0 && e.item === 'bomb' && ad > 2 && ad < 9 && Math.abs(dy) < 3) { out.x = Math.sign(dx); out.bPressed = true; this.rest = 0.8; return out; }
    if (this.rest <= 0 && !e.attack && Math.abs(dy) < 2.6 && ad < 2.2) {
      const face = Math.sign(dx) || 1;
      if (dy > 0.9 && ad < 1.3) { out.y = 1; out.bPressed = true; } else if (dy < -0.7) { out.y = -1; out.bPressed = true; } else if (Math.abs(dy) < 1.1) {
        out.x = face;
        e.facing = face;
        out.bPressed = true;
        if (near.damage > 55 + (1 - k) * 40 && Math.random() < 0.55) { out.b = true; this.hold = 0.35 + Math.random() * 0.4; }
      } else return out;
      this.rest = (1.25 - 0.95 * k) * (0.6 + Math.random() * 0.8);
    }
    return out;
  }

  gap(b, o) {
    return Math.max(0, o.x - b.x, b.x - o.x - o.w) + Math.max(0, o.y + o.h - b.y) * 0.5;
  }

  /** Would a step of `len` in direction x leave the ground it stands on (with nothing below)? */
  edge(b, s, x, len) {
    if (!x) return false;
    const nx = b.x + Math.sign(x) * len;
    return !s.solids.some((o) => nx > o.x && nx < o.x + o.w && o.y + o.h <= b.y + 0.6);
  }
}
