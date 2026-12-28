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
