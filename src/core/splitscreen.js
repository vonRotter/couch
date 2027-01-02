/** The window shared out among n players, a cell each (pixels, from the top left): two halves, a 2 x 2 grid, or 3 x 2. */
export function splitCells(n) {
  const W = window.innerWidth, H = window.innerHeight;
  const cols = n <= 2 ? 1 : n <= 4 ? 2 : 3;
  const rows = n === 1 ? 1 : 2;
  const cells = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = Math.round((c * W) / cols), y = Math.round((r * H) / rows);
      cells.push({ x, y, w: Math.round(((c + 1) * W) / cols) - x, h: Math.round(((r + 1) * H) / rows) - y });
    }
  }
  return cells;
}

/** How big the map in the middle of the screen is (core/racecup.js). */
export const mapSize = () => Math.min(window.innerHeight * 0.24, 230);

/** One player's numbers over their cell. In a 2 x 2 grid whatever is in the corner by the middle moves out from under the map. */
export function placeHud(el, cells, i) {
  const c = cells[i], grid = cells.length === 4, low = i > 1, right = i % 2 === 1, away = `${Math.round(mapSize() / 2 + 8)}px`;
  el.style.transform = `translate(${c.x}px, ${c.y}px)`;
  el.style.width = `${c.w}px`;
  el.style.height = `${c.h}px`;
  el.classList.toggle('by-right', grid && right && !low);
  el.style.setProperty('--in-l', grid && right && low ? away : '12px');
  el.style.setProperty('--in-r', grid && !right && low ? away : '12px');
}
