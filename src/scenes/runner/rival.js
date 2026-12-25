import { solidAt } from '../../core/physics2d.js';

// The rivals of Rooftop Rush. They have the same body and the same moves as the players (runner.js updateRunner) and
// only press buttons: jump at edges and steps, slide under low things, kick up chimneys, grab balloons, wait for
// lifts, and hop over drones. skill 0-1: how rarely they hesitate, and how often they dash.

export function rivalInput(scene, e, dt) {
  const out = { x: 1, y: 0, a: false, b: false, c: false, aPressed: false, bPressed: false, cPressed: false };
  const b = e.body, ai = (e.ai ??= {}), S = scene.solids;
  const walls = (x, y) => S.find((s) => !s.oneWay && x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h);
  const top = (s) => s.y + s.h;
  ai.faceT = (ai.faceT || 0) - dt;
  ai.wait = (ai.wait || 0) - dt;

  if (e.hook) { // swing, and let go on the way up
    const h = e.hook;
    out.c = !((b.x > h.x + e.ropeLen * 0.5 && b.vy > 0) || e.t > 2.4);
    return out;
  }

  if (!b.grounded) {
    out.a = b.vy > 0;
    if (ai.faceT > 0) out.x = ai.face;
    if (e.wallDir && b.vy < 9 && walls(b.x + e.wallDir * 0.5, b.y + 1.1)) { // up a chimney
      out.aPressed = out.a = true;
      ai.face = -e.wallDir;
      ai.faceT = 0.34;
      out.x = ai.face;
      return out;
    }
    const aim = ai.aim; // a small thing to land on: steer for it
    if (aim && ai.faceT <= 0 && b.y > aim.y - 1.5 && b.x < aim.x + aim.w + 3) { out.x = Math.max(-1, Math.min(1, (aim.x + aim.w * 0.55 - b.x - b.vx * 0.16) * 0.9)); if (b.vy < 0 && b.x > aim.x - 0.2 && b.x < aim.x + aim.w + 0.2) return out; }
    const under = S.some((s) => b.x > s.x - 0.2 && b.x < s.x + s.w + 0.2 && top(s) <= b.y + 0.4 && top(s) > -5);
    const hook = scene.nearestHook(b);
    if (hook && b.vy < 6 && hook.x > b.x + 0.5 && !S.some((s) => s.x > b.x && s.x - b.x < 4 && top(s) <= b.y + 1)) { out.c = out.cPressed = true; return out; }
    const vent = scene.course.vents.find((v) => Math.abs(b.x - v.x) < v.w / 2);
    if (vent && b.y < vent.y1 - 1.2) { out.x = Math.sign(vent.x - b.x) * Math.min(1, Math.abs(vent.x - b.x)); return out; } // ride the steam up
    if (!under && b.vy < -1 && e.canDash && ai.faceT <= 0) {
      const next = S.filter((s) => s.x > b.x && s.x - b.x < 7 && top(s) <= b.y + 0.6).sort((p, q) => p.x - q.x)[0];
      if (next && next.x - b.x > 1.2) out.bPressed = true;
    }
    if (!under && b.vy < 0) { const s = S.find((q) => q.oneWay && b.x > q.x + q.w && b.x < q.x + q.w + 1.5 && top(q) < b.y && !S.some((r) => r.x > b.x && r.x - b.x < 5)); if (s) out.x = -1; } // overshot a small platform
    return out;
  }

  // On the ground.
  ai.aim = null;
  if (ai.wait > 0) { out.x = 0; return out; }
  const g = b.ground, look = 0.55 + Math.max(0, b.vx) * 0.06;
  const drone = scene.drones.find((d) => d.x > b.x - 0.6 && d.x - b.x < 2.6 + Math.max(0, b.vx - 8) * 0.2 && Math.abs(d.y - b.y - 0.7) < 1);
  if (drone && drone.x - b.x > 0.9) { out.a = out.aPressed = true; return out; }
  const gate = scene.gates.filter((q) => q.x > b.x).sort((p, q) => p.x - q.x)[0];
  if (gate && Math.abs(gate.y - b.y) < 1) {
    const eta = (gate.x - b.x) / (b.vx + gate.speed);
    if (gate.high) { if (eta < 0.2) out.y = -1; if (eta < 0.45 && eta >= 0.2) return out; } else if (eta < 0.24) { out.a = out.aPressed = true; return out; }
  }
  if (e.slideT > 0) { out.y = -1; return out; }

  // On a lift: stay in the middle until the way on is close.
  const ahead = S.filter((s) => s !== g && s.x + s.w > b.x + 0.5 && s.x > b.x && !(s.kind === 'billboard' || s.kind === 'brick') && top(s) > -5).sort((p, q) => p.x - q.x);
  const reach = (s, extra = 0) => { const d = s.x - b.x, up = top(s) - b.y; return up < 2.4 && d < (up > 1 ? 4.6 : 6) + extra; };
  if (g?.mv) {
    const next = ahead.find((s) => !s.mv && reach(s));
    if (next && next.x - b.x < 5.2) { if (next.x - (g.x + g.w) > 0.4 || top(next) > b.y + 0.4) { if (b.x > g.x + g.w - 1.4 || next.x - b.x < 3.4) out.a = out.aPressed = true; } return out; }
    const mid = g.x + g.w - 1.2 - b.x;
    out.x = Math.abs(mid) > 0.25 ? Math.sign(mid) * Math.min(1, Math.abs(mid)) : 0;
    return out;
  }
  // Something in the way: a low ceiling, or a step.
  const step = walls(b.x + look + 0.35, b.y + 0.25);
  const low = !step && walls(b.x + look + 0.35, b.y + 1.06);
  if (low) { out.y = e.downHeld ? 0 : -1; return out; }
  if (step) { out.a = out.aPressed = true; return out; }
  // An edge?
  const floor = solidAt(S, b.x + look, b.y - 0.15) || solidAt(S, b.x + look, b.y - 0.6);
  if (!floor) {
    const drop = g?.kind !== 'brick' && S.some((s) => !s.oneWay && b.x + look + 0.7 > s.x && b.x + look + 0.7 < s.x + s.w && top(s) < b.y && top(s) > b.y - 12 && b.x + look > s.x - 0.2); // just a step down
    const hook = scene.hooks.find((h) => h.x > b.x && h.x - b.x < 9.5 && h.y > b.y);
    const vent = scene.course.vents.find((v) => v.x > b.x && v.x - b.x < 7);
    const next = ahead.find((s) => top(s) - b.y < 2.6);
    if (drop) return out;
    if (S.some((s) => s.kind === 'awning' && s.y < -20 && s.x > b.x - 1 && s.x - b.x < 7)) { out.x = b.vx > 0.5 ? -0.6 : 0; return out; } // until the awning is back
    if (b.vx < 11 && Math.random() < (1 - e.skill) * 0.4 && !ai.paused) { ai.paused = true; ai.wait = 0.2 + Math.random() * 2 * (1 - e.skill) ** 2; out.x = 0; return out; } // thinks twice
    if (hook || vent || (next && !next.mv && reach(next, 5))) { ai.paused = false; if (next?.oneWay && !hook && !vent) ai.aim = next; out.a = out.aPressed = true; return out; }
    if (next?.mv && reach(next, -0.6) && (next.dy <= 0 || top(next) - b.y < 0.6)) { ai.paused = false; ai.aim = next; out.a = out.aPressed = true; return out; }
    out.x = b.vx > 0.5 ? -0.6 : 0; // the lift is on its way
    return out;
  }
  if (e.dashCd <= 0 && b.vx > 8 && Math.random() < dt * 1.6 * e.skill && solidAt(S, b.x + 6, b.y - 0.15) && !walls(b.x + 5, b.y + 0.6) && !walls(b.x + 2.5, b.y + 0.6)) out.bPressed = true;
  return out;
}
