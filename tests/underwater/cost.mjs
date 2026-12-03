// The dive's relative cost (tests/underwater/LOG.md): ms per frame in software rendering (SwiftShader, 1280x720,
// scale 1), the loop stopped, the same frozen moment per look; only the ratios mean anything (as tests/graphics).
//   ISLAND_URL=http://localhost:5177/ node tests/underwater/cost.mjs    (an old tree: only "now")
import { open, close, startIsland, island, sim, at } from '../lively/helper.mjs';

const GEAR = (S) => { S.sea.suit = true; S.sea.flippers = true; S.sea.tank = true; S.sea.seaLamp = true; };
const LOOKS = [['simple', []], ['glow', ['glow']], ['life', ['life']], ['light', ['light']], ['mini', ['mini']], ['default', ['glow', 'life', 'light']], ['all', ['glow', 'life', 'light', 'mini']]];
const SPOTS = [['shallows', 11, -27, -5.5], ['deep', 11, 1, -28], ['night', 22.5, -24, -6]];

const out = {};
for (const [id, hour, x, y] of SPOTS) {
  const page = await open({ width: 1280, height: 720 });
  await startIsland(page, { time: at(2026, 11, 18, Math.floor(hour), Math.round((hour % 1) * 60)), save: GEAR });
  await island(page, (I) => { I.today?.close?.(); if (I.mode !== 'walk') { I.hud.setDialog?.(null); I.hud.setPanel?.(null); I.dlg = null; I.mode = 'walk'; } I.startDive(); });
  await page.waitForFunction(() => window.game.current?.constructor?.name === 'DiveScene' && !window.game.switching, null, { timeout: 30000 });
  await sim(page, 2);
  await page.evaluate(([x, y]) => {
    const G = window.game, C = G.current, D = C.diver;
    G.loop = () => {};
    D.x = x; D.y = y; D.vx = 0; D.vy = 0;
    C.camPos.set(x, Math.min(-0.3, y + 0.8), 14);
    G.simulate(1, 1 / 30);
  }, [x, y]);
  out[id] = {};
  const looks = await page.evaluate(() => !!window.game.current.look) ? LOOKS : [['now', []]];
  for (const [k, list] of looks) {
    out[id][k] = await page.evaluate(async ([list, n]) => {
      const G = window.game, C = G.current, gl = G.renderer.getContext(), px = new Uint8Array(4);
      G.gfx?.trial?.(list);
      G.simulate(1 / 60, 1 / 60); // (one step, so the sea and the looks take up the look: frame() alone does not update them)
      const frame = (dt) => { C.look?.update(dt); if (C.render) C.render(G.renderer); else G.renderer.render(C.scene, C.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
      for (let i = 0; i < 4; i++) frame(1 / 60);
      const t0 = performance.now();
      for (let i = 0; i < n; i++) frame(1 / 60);
      return (performance.now() - t0) / n;
    }, [list, 10]);
  }
  console.log(id, Object.entries(out[id]).map(([k, v]) => `${k} ${v.toFixed(0)} ms`).join(', '));
  if (page.errors.length) console.log('errors', page.errors.slice(0, 3));
  await close(page);
}
console.log(JSON.stringify(out));
