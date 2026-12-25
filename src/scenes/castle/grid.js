// The Versus map of Knights & Builders: its size, its tile types, and how cells and world positions belong together.
export const COLS = 56, ROWS = 24;
export const X0 = -COLS / 2; // world x of column 0
export const G = 7; // ground level at the forts (players stand at y = 7)
export const TILE = { EMPTY: 0, DIRT: 1, STONE: 2, CASTLE: 3, WOOD: 4, DOOR: 5, LADDER: 6, PAD: 7, BEDROCK: 8, BARRIER: 9, BASE: 10 };
export const idx = (c, r) => c * ROWS + r;
export const colOf = (x) => Math.floor(x - X0);
export const cellX = (c) => c + X0;
export const mirror = (c) => COLS - 1 - c;
