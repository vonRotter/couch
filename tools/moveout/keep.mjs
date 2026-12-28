import fs from 'fs';
const here = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const swap = (s, must, w, list) => list.reduce((a, [x, y]) => must(a, x, y, w), s);
// Pillow Keep Solo. The co-op keep (scenes/keep.js) comes along because it lends its floors, foes, and bosses; it cannot
// be started here, and stays with the party games in Couch.
export default {
  repo: 'pillowkeep', title: 'Pillow Keep',
  key: 'keepsolo', entry: ['scenes/keepsolo.js'], voices: ['ks.'],
  icon: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='#5a4a9c'/><path d='M12 26h8v5h6v-5h12v5h6v-5h8v30H12z' fill='#ffb3c9'/><path d='M26 56V44a6 6 0 0112 0v12z' fill='#5a4a9c'/><path d='M31 25V8h2v17z' fill='#fff'/><path d='M33 8l14 5-14 5z' fill='#ffd23f'/><circle cx='19' cy='38' r='3' fill='#fff1d6'/><circle cx='45' cy='38' r='3' fill='#fff1d6'/></svg>`,
  main: `import { Shell } from './core/shell.js';
import { KeepSoloScene } from './scenes/keepsolo.js';

window.game = new Shell({ game: 'pillowkeep', key: 'keepsolo', Scene: KeepSoloScene });
`,
  testsFrom: { 'keep.test.mjs': 'keepsolo/keepsolo.test.mjs', 'more.test.mjs': 'games/keepmore.test.mjs' },
  tests: {
    'keep.test.mjs': (s, must) => swap(s, must, 't', [
      [/^[\s\S]*?const K = /, `// Pillow Keep: the hero picker, the town of Pillowby, the first floor's step-by-step tutorial (the card, then one control
// at a time), the bag (pick up gear and potions, wear, drink, drag and drop), the starting kit and Bolster's forge, rooms
// with a locked door and a key, a fight, fainting (the bag drops and waits), and the save after a page reload.
import { open, close, ready, sim, test, assert, done, press } from './helper.mjs';

const page = await open();
const hold = async (page, code, s) => {
  const send = (type) => page.evaluate(([type, code]) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })), [type, code]);
  await send('keydown'); await sim(page, s); await send('keyup'); await sim(page, 1 / 30);
};
/** Run fn(K, hs, e, G, arg) in the page with K the keep scene, hs the hero's save, e the hero. */
const K = `],
      [/const inKeep = [^\n]*\n/, ''],
      [/await test\('the keep door on the island[\s\S]*?await inKeep\(\);\n  await sim\(page, 0\.5\);\n/, "await test('the hero picker; Space picks; Pillowby', async () => {\n"],
      [/  const id = await page\.evaluate\(\(\) => window\.__testProfile\.id\);\n/, ''],
      [/  await page\.waitForFunction\(\(\) => !!window\.game && !!window\.game\.current[\s\S]*?await inKeep\(\);\n/, '  await ready(page);\n'],
      ['back through the keep door, the same hero', 'the same hero'],
      [/await test\('the pause menu\\'s End goes back[\s\S]*?\n\}\);\n\n/, `await test('Esc closes the open bag first, and then pauses; "To the title" is the hero picker again', async () => {
  await K((k) => k.openPanel('bag'));
  await sim(page, 0.2);
  await press(page, 'Escape');
  assert(await page.evaluate(() => !window.game.pause && !window.game.current.panel), 'the bag did not just close');
  await press(page, 'Escape');
  assert(await page.evaluate(() => !!window.game.pause), 'no pause');
  await page.evaluate(() => { window.game.pause.index = window.game.pauseItems().indexOf('title'); window.game.renderPause(); });
  await press(page, 'KeyE');
  await page.waitForFunction(() => window.game.current.mode === 'pick' && !window.game.switching, null, { timeout: 30000 });
});

`],
    ]).replace(/ *await shot\(page[^\n]*\n/g, ''),
    'more.test.mjs': (s, must) => swap(s, must, 't', [
      ["'../lively/helper.mjs'", "'./helper.mjs'"], ["import { soloIsland } from './games.mjs';\n", ''],
      [/await soloIsland\(page\);\n[^\n]*startGame[^\n]*\n[^\n]*waitForFunction[^\n]*\n/, ''],
    ]),
  },
  files: { 'README.md': here('./keep/README.md'), 'tests/home.test.mjs': here('./keep/home.test.mjs') },
  patch: {
    'scenes/keepsolo.js': (s, must) => swap(s, must, 'k', [
      ['// Pillow Keep Solo: a single-player Diablo-like for the solo island (the keep tower on the west\n// bank). Pick', '// Pillow Keep: a single-player action role-playing game. Pick'],
      ['(per solo profile)', '(per profile, core/couch.js saveKey)'],
      ["    saveKeepSolo(this.game.roster, this.data);\n  }\n", `    saveKeepSolo(this.game.roster, this.data);
  }

  /**
   * An act boss is beaten: what Couch may know of (core/couch.js). An act whose boss was let off with "Help me play" does
   * not count until it is fought and won (progress.skipped, core/assist.js); beaten: all four, on any difficulty.
   */
  tellHome() {
    const skipped = this.game.roster.progress.skipped?.keepsolo || [];
    const won = this.hs.bosses.map((b, i) => b && !skipped.includes(\`act\${i}\`));
    won.slice(0, 3).forEach((w, i) => { if (w) this.game.tell(\`act\${i + 1}\`); });
    if (this.hs.bosses[3]) this.game.tell('finished');
    if (!won.every(Boolean)) return;
    this.game.tell('beaten');
    if (this.hs.diff) this.game.tell(this.hs.diff > 1 ? 'hell' : 'nightmare');
  }
`],
    ]),
    'scenes/keepsolo/save.js': (s, must) => swap(s, must, 's', [
      ['// Pillow Keep Solo progress, per solo profile in', '// Pillow Keep progress, per profile in'],
      [/\/\*\* Normal-difficulty progress of a hero[\s\S]*?(?=\/\*\* Switch a hero)/, ''],
      ["  out.summary = summary(data); // for the island (place text and letters)\n", ''],
    ]),
    'scenes/keepsolo/world.js': (s, must) => must(s, "if (first) this.later(2.2,", "this.tellHome();\n      if (first) this.later(2.2,", 'w'),
  },
};
