import * as THREE from 'three';

// The pictures on the Game Hall's cabinet screens: one small scene from each of the nine games, in big pixels (40 x 32),
// so the cabinets can be told apart from across the room. Drawn once, by code.

const W = 40, H = 32;

const PAINT = {
  snake(p) {
    p('#1f3a1c', 0, 0, W, H);
    for (let x = 0; x < W; x += 4) for (let y = (x / 4) % 2 ? 0 : 4; y < H; y += 8) p('#25451f', x, y, 4, 4);
    [[4, 24], [8, 24], [12, 24], [12, 20], [12, 16], [16, 16], [20, 16], [24, 16]].forEach(([x, y], i) => p(i % 2 ? '#8ac926' : '#a8e04a', x, y, 4, 4));
    p('#c8f06a', 24, 15, 5, 5); p('#1b1430', 27, 16, 1, 1); p('#1b1430', 27, 18, 1, 1); p('#ff5d73', 33, 15, 4, 4); p('#8ac926', 35, 13, 1, 2);
  },
  blocks(p) {
    p('#141a3a', 0, 0, W, H); p('#24306a', 8, 0, 24, H);
    const b = (c, ...xs) => xs.forEach(([x, y]) => { p(c, 8 + x * 4, y * 4, 4, 4); p('rgba(255,255,255,.35)', 8 + x * 4, y * 4, 3, 1); });
    b('#ff9f1c', [2, 1], [2, 2], [2, 3], [3, 3]); b('#4cc9f0', [0, 7], [1, 7], [0, 6], [1, 6]); b('#ff5d73', [3, 7], [4, 7], [4, 6], [5, 6]); b('#3ddc97', [2, 7], [2, 6], [3, 6], [5, 7]);
  },
  maze(p) {
    p('#3a2416', 0, 0, W, H);
    for (const [x, y, w, h] of [[2, 2, 24, 4], [22, 2, 4, 14], [8, 12, 18, 4], [8, 12, 4, 16], [8, 24, 30, 4], [32, 8, 4, 20]]) p('#c69a62', x, y, w, h);
    p('#ffd23f', 33, 9, 2, 3); p('#fff4b8', 32, 11, 4, 1); p('#ff8c42', 3, 2, 3, 4); p('#ffffff', 4, 3, 1, 1);
  },
  crates(p) {
    p('#5a7a4a', 0, 0, W, H); p('#8a93a8', 0, 0, W, 4); p('#8a93a8', 0, 28, W, 4); p('#8a93a8', 0, 0, 4, H); p('#8a93a8', 36, 0, 4, H);
    for (const [x, y] of [[14, 12], [22, 18]]) { p('#8a5a32', x, y, 7, 7); p('#c68a52', x + 1, y + 1, 5, 5); p('#8a5a32', x + 3, y + 1, 1, 5); }
    p('#3ddc97', 29, 13, 5, 5); p('#5a7a4a', 30, 14, 3, 3); p('#3ddc97', 29, 19, 5, 5); p('#5a7a4a', 30, 20, 3, 3); p('#ff5d73', 8, 12, 5, 7); p('#ffffff', 11, 14, 1, 1);
  },
  simon(p) {
    p('#241a3e', 0, 0, W, H);
    [['#ff5d73', 3], ['#ffc93c', 12], ['#3ddc97', 21], ['#4cc9f0', 30]].forEach(([c, x], i) => { const y = i === 1 ? 9 : 11; p(c, x + 2, y, 4, 3); p(c, x + 1, y + 3, 6, 6); p(c, x, y + 9, 8, 2); p('#fff4b8', x + 3, y + 11, 2, 2); });
    p('#fff4b8', 10, 6, 1, 4); p('#fff4b8', 21, 6, 1, 4); p('#fff4b8', 15, 3, 1, 3); p('#6a5a9a', 2, 5, 36, 1);
  },
  lights(p) {
    p('#101634', 0, 0, W, H);
    for (let x = 0; x < 4; x++) for (let y = 0; y < 3; y++) { const on = [1, 4, 5, 6, 9].includes(x + y * 4), X = 4 + x * 9, Y = 3 + y * 9; p(on ? '#7a5a1c' : '#1c2550', X - 1, Y - 1, 7, 8); p(on ? '#ffd23f' : '#34407a', X, Y, 5, 6); if (on) p('#fffbe0', X + 1, Y + 1, 3, 3); }
  },
  bonk(p) {
    p('#1a1836', 0, 0, W, H);
    ['#ff5d73', '#ff9f1c', '#ffd23f', '#3ddc97'].forEach((c, y) => { for (let x = 0; x < 6; x++) if (!(y === 3 && x > 2 && x < 5) && !(y === 2 && x === 4)) p(c, 2 + x * 6, 3 + y * 4, 5, 3); });
    p('#ffffff', 26, 20, 2, 2); p('rgba(255,255,255,.4)', 24, 23, 1, 1); p('#4cc9f0', 14, 27, 10, 2);
  },
  pong(p) {
    p('#12402f', 0, 0, W, H); for (let y = 1; y < H; y += 4) p('#3a7a5e', 19, y, 2, 2);
    p('#ff5d73', 3, 8, 3, 10); p('#4cc9f0', 34, 15, 3, 10); p('#ffffff', 26, 14, 3, 3); p('rgba(255,255,255,.35)', 22, 12, 2, 2);
    p('#c8f0dc', 13, 2, 3, 5); p('#12402f', 14, 3, 1, 3); p('#c8f0dc', 25, 2, 1, 5);
  },
  rocks(p) {
    p('#0c0e28', 0, 0, W, H); for (const [x, y] of [[4, 5], [17, 3], [36, 12], [9, 27], [30, 28], [22, 10]]) p('#8a93d8', x, y, 1, 1);
    for (const [x, y, s] of [[26, 3, 9], [3, 12, 7], [31, 19, 5]]) { p('#7a6a9a', x + 1, y, s - 2, s); p('#7a6a9a', x, y + 1, s, s - 2); p('#a898c8', x + 1, y + 1, s >> 1, s >> 1); }
    p('#ffffff', 18, 18, 2, 3); p('#ffffff', 16, 21, 6, 3); p('#ffffff', 15, 24, 2, 2); p('#ffffff', 21, 24, 2, 2); p('#ff9f1c', 18, 25, 2, 3); p('#ffd23f', 18, 12, 2, 2); p('#ffd23f', 18, 7, 2, 2);
  },
};

/** The picture on this game's screen (a canvas in big pixels), or null. */
export function paintScreen(key) {
  if (!PAINT[key]) return null;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  PAINT[key]((col, x, y, w, h) => { c.fillStyle = col; c.fillRect(x, y, w, h); });
  return cv;
}

/** A material that shows it (lit from inside, the same day and night). */
export function screenMaterial(key) {
  const cv = paintScreen(key);
  if (!cv) return null;
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace; map.magFilter = THREE.NearestFilter; map.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map });
}
