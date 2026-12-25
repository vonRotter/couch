// The three courses of Rooftop Rush, in tiles. The first teaches one move at a time (runner.js signs name them); the
// harbour adds lifts, awnings that give way, and drones; the night express adds a train whose signals come at you,
// steam vents, and a chimney in two steps. A rival with the same body runs them all (rival.js), so they can be done.

/** Everything a course is made of; the builders below fill it in. */
function kit(theme) {
  const c = { theme, solids: [], hooks: [], pads: [], springs: [], signs: [], drones: [], gates: [], vents: [], feathers: [] };
  c.roof = (x0, x1, top, color = 0, kind = 'roof') => c.solids.push({ x: x0, y: -10, w: x1 - x0, h: top + 10, kind, color });
  c.block = (x0, x1, y0, y1, kind = 'block') => c.solids.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, kind });
  c.lift = (x, w, y, dx, dy, period, phase = 0) => c.solids.push({ x, y: y - 0.5, w, h: 0.5, oneWay: true, kind: 'lift', mv: { x, y: y - 0.5, dx, dy, period, phase }, dx: 0, dy: 0 });
  c.awning = (x0, x1, top) => c.solids.push({ x: x0, y: top - 0.4, w: x1 - x0, h: 0.4, oneWay: true, kind: 'awning', home: top - 0.4, t: 0 });
  return c;
}

function rooftops() {
  const c = kit('day');
  const { roof, block, hooks, pads, springs, signs } = c;
  // Warm-up run with a speed pad, then a small gap and a step.
  roof(-6, 30, 2, 0);
  pads.push({ x: 14, y: 2 });
  signs.push({ x: 6, y: 2, key: 'runner.sign.run' });
  roof(34, 52, 2, 1);
  block(44, 52, 2, 4, 'crate');
  // Slide under the billboard.
  roof(52, 68, 4, 2);
  block(56, 64, 5, 8, 'billboard'); // 1 tile of headroom: slide under
  signs.push({ x: 53.5, y: 4, key: 'runner.sign.slide' });
  // Wall-jump chimney: run under the left wall into the shaft, kick up between the walls.
  roof(68, 82, 2, 3);
  block(71, 72, 4.2, 13.5, 'brick');
  block(74, 75, 2, 13, 'brick');
  signs.push({ x: 69, y: 2, key: 'runner.sign.wall' });
  roof(75, 86, 13, 4);
  // Drop down, then a wide gap with hook balloons.
  roof(86, 98, 3, 5);
  signs.push({ x: 95.5, y: 3, key: 'runner.sign.hook' });
  hooks.push({ x: 103, y: 9.5 }, { x: 110, y: 9.5 });
  roof(116, 132, 3, 0);
  pads.push({ x: 125, y: 3 });
  // Air-dash gap.
  signs.push({ x: 130, y: 3, key: 'runner.sign.dash' });
  roof(143, 162, 3, 1);
  // Two routes: a spring to the high road, or slide through the low one.
  springs.push({ x: 160, y: 3 });
  roof(162, 192, 3, 2);
  block(166, 184, 9, 9.6, 'ledge');
  block(170, 180, 4, 7.5, 'billboard');
  pads.push({ x: 176, y: 9.6 });
  // Hop the gaps, one more hook, then a chimney and the final sprint.
  roof(195, 203, 4, 3);
  roof(206, 214, 5, 4);
  hooks.push({ x: 220, y: 10.5 });
  roof(226, 237, 4, 5);
  block(233, 234, 6.2, 13.5, 'brick');
  block(236, 237, 4, 12.5, 'brick');
  roof(237, 270, 12.5, 0);
  pads.push({ x: 246, y: 12.5 });
  c.feathers.push({ x: 60, y: 9.6 }, { x: 81, y: 16 }, { x: 175, y: 12.6 });
  c.flag = { x: 262, y: 12.5 };
  c.width = 272;
  return c;
}

function harbour() {
  const c = kit('harbour');
  const { roof, block, lift, awning, hooks, pads, springs, drones, signs, feathers } = c;
  roof(-6, 26, 2, 0);
  block(11, 14, 2, 4, 'crate');
  block(14, 17, 2, 6, 'crate');
  pads.push({ x: 21, y: 2 });
  feathers.push({ x: 15.5, y: 9.4 }); // from the top of the crates
  roof(31, 41, 3, 1);
  signs.push({ x: 38, y: 3, key: 'runner.sign.lift' });
  lift(42.5, 4, 4.6, 0, 3.9, 4.4); // up to the container stack
  roof(49, 62, 8, 2);
  block(53, 58, 9, 12, 'billboard');
  // Awnings that give way.
  signs.push({ x: 60, y: 8, key: 'runner.sign.awning' });
  awning(64.5, 68, 8);
  awning(70.5, 74, 7.4);
  awning(76.5, 80, 8);
  roof(82, 98, 6, 3);
  drones.push({ x0: 87, x1: 93, y: 6.7, period: 3.2 });
  signs.push({ x: 84, y: 6, key: 'runner.sign.drone' });
  // Cranes over the open water.
  hooks.push({ x: 104, y: 12.5 }, { x: 111, y: 12.8 }, { x: 118, y: 12.2 });
  roof(124, 136, 4, 4);
  springs.push({ x: 134, y: 4 });
  block(138, 152, 10.5, 11.1, 'ledge'); // the high road
  pads.push({ x: 145, y: 11.1 });
  feathers.push({ x: 149, y: 13.4 });
  lift(138, 5, 4, 5, 0, 5.2); // the ferry, the low road
  roof(152, 168, 4, 5);
  block(159, 160, 6.2, 14.5, 'brick');
  block(162, 163, 4, 14, 'brick');
  roof(163, 188, 14, 0);
  drones.push({ x0: 168, x1: 173, y: 14.7, period: 2.6 });
  block(177, 182, 15, 18, 'billboard');
  feathers.push({ x: 179.5, y: 19.6 });
  roof(192, 200, 8, 1);
  roof(204, 232, 4, 2);
  pads.push({ x: 209, y: 4 });
  c.flag = { x: 224, y: 4 };
  c.width = 234;
  return c;
}

function express() {
  const c = kit('night');
  const { roof, block, awning, lift, hooks, pads, springs, drones, gates, vents, signs, feathers } = c;
  roof(-6, 18, 3, 0);
  pads.push({ x: 9, y: 3 });
  // The train: its signals come at you.
  signs.push({ x: 15.5, y: 3, key: 'runner.sign.train' });
  for (const [a, b] of [[21, 42], [44, 65], [67, 88]]) roof(a, b, 4, 1, 'wagon');
  gates.push({ x0: 21, x1: 90, y: 4, every: 2.5, speed: 6 });
  // A steam vent up to the clock tower.
  roof(91, 101, 5, 2);
  signs.push({ x: 97.5, y: 5, key: 'runner.sign.vent' });
  vents.push({ x: 104, w: 3.4, y0: -4, y1: 14 });
  roof(108, 122, 12, 3);
  drones.push({ x0: 112, x1: 118, y: 12.7, period: 2.4 });
  // Down over the awnings, and up a chimney in two steps.
  awning(125, 128, 10.4);
  awning(131, 134, 8.6);
  roof(137, 148, 5, 4);
  block(142, 143, 7.2, 13, 'brick');
  block(145, 146, 5, 12, 'brick');
  roof(146, 158, 12, 4);
  feathers.push({ x: 144, y: 14.6 });
  block(152, 153, 14.2, 21, 'brick');
  block(155, 156, 12, 20.5, 'brick');
  roof(156, 166, 20.5, 5);
  // The long swing over the station.
  hooks.push({ x: 172, y: 24 }, { x: 179, y: 22.4 }, { x: 186, y: 20 });
  feathers.push({ x: 182.5, y: 13.4 });
  roof(192, 204, 10, 0);
  springs.push({ x: 203, y: 10 });
  block(207, 219, 16.5, 17.1, 'ledge');
  feathers.push({ x: 214, y: 19.6 });
  lift(206.5, 4.5, 10, 7, 0, 5);
  roof(219, 252, 10, 1);
  drones.push({ x0: 224, x1: 229, y: 10.7, period: 2.2 });
  block(232, 237, 11, 14, 'billboard');
  pads.push({ x: 240, y: 10 });
  c.flag = { x: 247, y: 10 };
  c.width = 254;
  return c;
}

export const COURSES = [rooftops, harbour, express];
export const THEMES = {
  day: { sky: ['#ffb7d5', '#ffe9c2'], roofs: [0xff9fd0, 0x8fd8ff, 0xffe47a, 0x9ff0c8, 0xc9a8ff, 0xffb38a], rim: 0xffffff, lit: 0.3, dark: 0x6b8fd6, line: [0xf6c6dc, 0xd7c4f2, 0xc6e3f6, 0xf6e0c6] },
  harbour: { sky: ['#5ec6e8', '#ffd9a0'], roofs: [0xf27c5a, 0x3fa7a0, 0xf2c14e, 0x4f86c6, 0xe0667a, 0x7fb069], rim: 0xfff3dc, lit: 0.12, dark: 0x3c5a78, line: [0x8fd0d8, 0xa7dcd2, 0xf3c9a2, 0x9cc4e2], sea: 0x2f8fc4 },
  night: { sky: ['#1b1f4f', '#a0528f'], roofs: [0x5b57a6, 0x3f4f8f, 0x7a4f9a, 0x4a6fa8, 0x8a4a80, 0x54489c], rim: 0xcfc8f2, lit: 0.62, dark: 0x2b2f63, line: [0x343878, 0x44407f, 0x523f7e, 0x2f3d73], night: true },
};
