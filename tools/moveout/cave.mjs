import fs from 'fs';
const here = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const swap = (s, must, w, list) => list.reduce((a, [x, y]) => must(a, x, y, w), s);
// One player: the co-op run stays with the party games. The scene can still hold several explorers, and the tests use two.
export default {
  repo: 'crystalcaves', title: 'Crystal Caves',
  key: 'cave', entry: ['scenes/title.js'], voices: ['cave.'],
  icon: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='#3a2a5c'/><path d='M0 64V44l12-8 10 10 10-6 12 8 8-12 12 8v20z' fill='#6a4a8a'/><path d='M32 8l12 14-12 24-12-24z' fill='#ff7eb6'/><path d='M32 8l12 14H20z' fill='#ffc2dc'/><path d='M32 46l-6-24h12z' fill='#ff5d9b'/></svg>`,
  main: `import { Shell } from './core/shell.js';
import { CaveTitle } from './scenes/title.js';

window.game = new Shell({ game: 'crystalcaves', key: 'cave', Scene: CaveTitle });
`,
  testsFrom: { 'cave.test.mjs': 'games/cave.test.mjs' },
  tests: {
    'cave.test.mjs': (s, must) => swap(s, must, 't', [
      ["'../lively/helper.mjs'", "'./helper.mjs'"],
      ["import { hub } from './games.mjs';\n", ''],
      ['await hub(page, 2);\n', `// two explorers (the scene can hold more than the game gives it), and a way to start a trip from anywhere
await page.evaluate(async () => {
  const { CaveScene } = await import('/src/scenes/cave.js'), G = window.game;
  G.roster.maxPlayers = 2;
  G.roster.join(G.input.get('kb1'));
  G.startGame = (key, opts = {}) => G.transition(() => new CaveScene(G, { key, ...opts }));
});
`],
      ["await until(() => window.game.current?.key === 'cave' && !window.game.switching);", "await until(() => window.game.current?.kind === 'cave' && !window.game.switching);"],
      ["window.game.current?.key === 'cave' && !window.game.switching && window.game.current.state !== 'results'", "window.game.current?.key === 'cave' && !window.game.switching && window.game.current.state !== 'title' && window.game.current.state !== 'results'"],
      ["const stars = () => page.evaluate(() => window.game.roster.stars);", "const wins = () => page.evaluate(() => { const c = window.game.roster.progress.cave || {}; return [c.wins || 0, c.gems || 0].join(); });"],
      ['says where and why, and gives no star; winning gives three', 'says where and why, and is no win'],
      ['const s0 = await stars();', 'const s0 = await wins();'], ['const s1 = await stars();', 'const s1 = await wins();'],
      ['that win is worth one star, the whole trip three', 'that win counts, but only a whole trip sets a record'],
      ['const win = async () => { const a = await stars(); await S((s) => { s.state = \'play\'; s.end(); }); return (await stars()) - a; };', 'const win = async (n) => { await S((s, n) => { s.state = \'play\'; s.teamGems = n; s.end(); }, n); return wins(); };\n  const [n0, g0] = (await wins()).split(\',\').map(Number);'],
      ['const part = await win();', 'const part = await win(g0 + 9);'], ['const whole = await win();', 'const whole = await win(g0 + 5);'],
      ['assert(part === 1 && whole === 3 &&', 'assert(part === `${n0 + 1},${g0}` && whole === `${n0 + 2},${g0 + 5}` &&'],
    ]),
  },
  own: { 'scenes/title.js': here('./cave/title.js'), 'scenes/cavesave.js': here('./cave/cavesave.js') },
  files: { 'README.md': here('./cave/README.md'), 'tests/home.test.mjs': here('./cave/home.test.mjs') },
  patch: {
    'scenes/cave.js': (s, must) => swap(s, must, 'c', [
      ["import { CaveLamp, LIGHTS, CAMP_PURSE } from './cavelamp.js';\n", "import { CaveLamp, CAMP_PURSE } from './cavelamp.js';\nimport { caveSave, keepCave, levelRules, LEVELS } from './cavesave.js';\n"],
      ["'Dig down to the glowing door together! [A] jump · up/down climb · [B] rope · [C] pop bomb · 3 hearts each: mind the spikes!'", "'Dig down to the glowing door! [A] jump · up/down climb · [B] rope · [C] pop bomb · Three hearts: mind the spikes!'"],
      ["'Dig down to the glowing door together! The", "'Dig down to the glowing door! The"],
      ["'3 hearts each: spikes", "'Three hearts: spikes"],
      ["'Team gems',", "'Gems',"], ["'Team gems: {gems}", "'Gems: {gems}"],
      ["'Cave explorers!'", "'Out with the Crystal Heart!'"],
      ["'Grav dere ned til den lysende døra sammen! [A] hopp · opp/ned klatre · [B] tau · [C] poppbombe · 3 hjerter hver: pass dere for piggene!'", "'Grav deg ned til den lysende døra! [A] hopp · opp/ned klatre · [B] tau · [C] poppbombe · Tre hjerter: pass deg for piggene!'"],
      ["'Grav dere ned til den lysende døra sammen! Knappene", "'Grav deg ned til den lysende døra! Knappene"],
      ["'3 hjerter hver: pigger", "'Tre hjerter: pigger"],
      ["'Lagets edelsteiner',", "'Edelsteiner',"], ["'Lagets edelsteiner: {gems}", "'Edelsteiner: {gems}"], ["'Grotteforskere!'", "'Ute med Krystallhjertet!'"],
      ["    'cave.pup1': 'rescued a puppy'", "    'cave.newLevel': 'Level {n} is open!', 'cave.record': 'A new record!',\n    'cave.pup1': 'rescued a puppy'"],
      [/    'cave\.pup1': '(?!rescued)/, "    'cave.newLevel': 'Nivå {n} er åpent!', 'cave.record': 'Ny rekord!',\n$&"],
      ["    this.lights = LIGHTS;\n", "    this.level = opts.level || 1;\n    this.rules = levelRules(this.level);\n    this.maxLights = this.rules.lights;\n    this.lights = this.maxLights;\n"],
      ["    this.rescueTime = RESCUE_TIME;\n", "    this.rescueTime = RESCUE_TIME * this.rules.late;\n"],
      ['generateCave(seed, d, this.players.length)', 'generateCave(seed, d, this.players.length + this.rules.crowd)'],
      ["  buildDepth(d, kind = 'cave') {\n", "  buildDepth(d, kind = 'cave') {\n    this.noteDepth(d, kind);\n"],
      ["    if (this.kind === 'cave') this.depthsDone = this.depth + 1;\n", "    if (this.kind === 'cave') { this.depthsDone = this.depth + 1; if (this.depthsDone < 3) this.game.tell(`cave${this.depthsDone}`); }\n"],
      ["    this.runDone();\n", "    this.runDone();\n    const news = this.keepWin();\n"],
      ["pups: this.puppiesSaved }),\n", "pups: this.puppiesSaved }) + news,\n"],
      [/      stars: this\.startDepth[^\n]*\n/, ''],
      ["  /** Story campaign hook: how the team did. */\n", `  /** A camp reached is where the title can go on from, until a trip is finished. */
  noteDepth(d, kind) {
    const from = kind === 'escape' ? 3 : d;
    if (from) keepCave(this.game.roster, { from, fromLevel: this.level });
  }

  /** Out with the Heart: what is kept, what Couch may know of, and what to say about it. */
  keepWin() {
    const S = caveSave(this.game.roster), whole = !this.startDepth, time = Math.max(1, Math.round(this.time - (this.playStart ?? 0)));
    const open = Math.max(S.open, Math.min(LEVELS, this.level + 1));
    const record = whole && S.gems > 0 && this.teamGems > S.gems;
    keepCave(this.game.roster, {
      from: 0, fromLevel: 1, open, wins: S.wins + 1, pups: S.pups + this.puppiesSaved,
      gems: whole ? Math.max(S.gems, this.teamGems) : S.gems, time: whole && (!S.time || time < S.time) ? time : S.time,
    });
    this.game.tell('beaten');
    if (whole) this.game.tell('onego');
    if (this.level >= LEVELS) this.game.tell('all');
    return (open > S.open ? \` · \${t('cave.newLevel', { n: open })}\` : '') + (record ? \` · \${t('cave.record')}\` : '');
  }

`],
      [/  campaignStats\(\) \{[\s\S]*?\n  \}\n\n/, ''],
    ]),
    'scenes/cavemore.js': (s, must) => swap(s, must, 'm', [
      ["import { LIGHTS, OIL_PRICE, makeOil }", 'import { OIL_PRICE, makeOil }'], ['this.lights >= LIGHTS', 'this.lights >= this.maxLights'],
      ['(gap > 9 ? 2.2 : 1) * dt', '(gap > 9 ? 2.2 : 1) * this.rules.tide * dt'],
      ["'Bruk edelsteinene, og gå så videre ned'", "'Bruk edelsteinene, og gå så videre ned'"], ['til dere er ute', 'til du er ute'], ["'Dere fikk Krystallhjertet ut!'", "'Du fikk Krystallhjertet ut!'"],
    ]),
    'scenes/cavelamp.js': (s, must) => swap(s, must, 'l', [
      ["export const LIGHTS = 3, OIL_PRICE", 'export const OIL_PRICE'], ['Array.from({ length: LIGHTS }', 'Array.from({ length: this.maxLights }'], ['this.lights >= LIGHTS', 'this.lights >= this.maxLights'],
      ["for the team\\'s lamp", 'for your lamp'], ["'Ett lys til i lagets lykt'", "'Ett lys til i lykta di'"],
      ['Feene bærer dere', 'Feene bærer deg'], ['Digby låner dere', 'Digby låner deg'], ['Slimet tok dere igjen', 'Slimet tok deg igjen'],
      [/\[B\]: island/g, '[B]: title'], [/\[B\]: øya/g, '[B]: forsiden'],
      ["value: t('cave.gems', { n: e.gems }),\n      detail: ", "value: `${e.gems}`,\n      detail: `${t('cave.team')} · ` + "],
      ["      stars: 0, won: false,\n", "      won: false,\n"], ["{ key: this.key, retry: true,", "{ key: this.key, retry: true, level: this.level,"],
      [/\n  passportStats\(\)[^\n]*/, ''], [', [B] back to the island.', ', [B] to the title.'],
    ]),
  },
};
