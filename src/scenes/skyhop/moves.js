import { platformerControl } from '../../core/physics2d.js';

// How a bean moves in Sky Hop: the shared platformer controller plus three moves of this game's own.
// No three.js here, so tests/games/skyhop.test.mjs can search the levels with exactly the same rules.
//   wall jump     push against a wall in the air (you slide slowly) and press [A]; the same wall works again only
//                 after the ground or the wall across, so one wall is never a ladder, but two are
//   ground pound  press down in the air: a short hang, then straight down. Breaks blocks, stuns what stands near
//   updraft       wind columns ('~') carry you up

export const PHYS = {
  speed: 7.5, accel: 60, airAccel: 40, jump: 15.5, jump2: 12.5, doubleJump: true,
  gravity: 38, fallMul: 1.5, coyote: 0.14, buffer: 0.16, maxFall: -20,
};
export const SPRING = 24, SUPER_SPRING = 28;
const SLIDE = -3.6, WALL_UP = 14, WALL_OUT = 8.5;

/** One step of control (moveBody comes after). Returns 0, 1 jump, 2 double jump, 3 wall jump, 4 ground pound. */
export function skyControl(b, inp, dt, P, wind = false) {
  const down = inp.y < -0.6, press = down && !b.wasDown;
  b.wasDown = down;
  if (b.grounded) { b.lastWall = 0; b.wallT = 0; b.pound = 0; }
  if (b.wallHit && !b.grounded) { b.wallT = 0.13; b.wallSide = b.wallHit; }
  else b.wallT = (b.wallT || 0) - dt;

  if (b.pound) {
    b.vx = 0;
    if (b.pound > 0.001) { b.pound = Math.max(0.001, b.pound - dt); b.vy = b.pound > 0.001 ? 1.5 : -24; } else b.vy = -24;
    if (inp.aPressed && !(b.jumps > 0)) b.pound = 0; // (a double jump calls it off)
    else return 0;
  }
  if (press && !b.grounded && (b.coyote || 0) <= 0 && !wind) { b.pound = 0.14; b.vx = 0; return 4; }

  if (inp.aPressed && !b.grounded && (b.coyote || 0) <= 0 && b.wallT > 0 && b.wallSide !== b.lastWall) {
    b.lastWall = b.wallSide;
    b.wallT = 0;
    b.vy = WALL_UP;
    b.vx = -b.wallSide * WALL_OUT;
    b.lock = 0.17;
    b.jumps = 0;
    b.buffer = 0;
    return 3;
  }
  let ctrl = inp;
  if (b.lock > 0) { b.lock -= dt; ctrl = { ...inp, x: Math.sign(b.vx) }; }
  const j = platformerControl(b, ctrl, dt, P);
  if (wind) { b.vy = Math.min(9.5, Math.max(b.vy, -5) + 95 * dt); b.jumps = 0; }
  else if (!b.grounded && b.wallT > 0.1 && b.vy < SLIDE && b.wallSide !== b.lastWall) b.vy = SLIDE;
  return j;
}
