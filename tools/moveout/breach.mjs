import fs from 'fs';
const here = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
export default {
  repo: 'beanbrigade', title: 'Bean Brigade',
  key: 'breach', entry: ['scenes/breach.js'], extra: ['scenes/breach/auto.js'], voices: ['breach.'],
  icon: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='#5fbf6a'/><path d='M32 12l22 12v16L32 52 10 40V24z' fill='#a8e06c'/><path d='M10 24l22 12 22-12v16L32 52 10 40z' fill='#8a5a34'/><rect x='22' y='14' width='20' height='18' rx='6' fill='#ff5d73'/><rect x='26' y='18' width='12' height='7' rx='3' fill='#d8fbff'/><rect x='17' y='20' width='5' height='10' rx='2.500' fill='#ffd23f'/><rect x='42' y='20' width='5' height='10' rx='2.500' fill='#ffd23f'/></svg>`,
  main: `import { Shell } from './core/shell.js';
import { BreachScene } from './scenes/breach.js';

window.game = new Shell({ game: 'beanbrigade', key: 'breach', Scene: BreachScene });
`,
  testsFrom: { 'battle.test.mjs': 'games/breach.test.mjs' },
  tests: {
    'battle.test.mjs': (s, must) => {
      s = must(s, "'../lively/helper.mjs'", "'./helper.mjs'", 't');
      s = must(s, "import { soloIsland } from './games.mjs';\n", '', 't').replaceAll("'../../src/", "'../src/");
      return must(s, /await soloIsland\(page\);\n[^\n]*startGame[^\n]*\n[^\n]*waitForFunction[^\n]*\n/, '', 't');
    },
  },
  files: { 'README.md': here('./bb-README.md'), 'tests/home.test.mjs': here('./bb-home.test.mjs') },
  patch: {
    'scenes/breach.js': (s, must) => {
      s = must(s, "import { report as passportReport } from '../core/passport.js';\n", '', 'b');
      s = must(s, /    \/\/ the genre passport: [^\n]*\n[^\n]*passportReport[^\n]*\n/, '', 'b');
      s = must(s, '(per solo profile)', '(per profile, core/couch.js saveKey)', 'b');
      s = must(s, "opts.push('new', 'leave');", "opts.push('new');", 'b');
      s = must(s, "t(o === 'continue' ? 'breach.continue' : o === 'new' ? 'breach.new' : 'breach.leave')", "t(o === 'continue' ? 'breach.continue' : 'breach.new')", 'b');
      s = must(s, "    else if (o === 'new') this.showDiff();\n    else this.leave();\n", '    else this.showDiff();\n', 'b');
      s = must(s, /  leave\(\) \{[\s\S]*?\n  \}\n\n/, `  /** What Couch may know of (core/couch.js): islands saved, the campaign over, and won (no battle skipped; on Hard too). */
  tellHome(event) { this.game.tell(event); }

  /** Write the save now (the page is closing, or the child goes home). */
  saveNow() { this.persist(); }

`, 'b');
      s = must(s, "    if (next && next.island !== cur.island) {\n", "    if (next && next.island !== cur.island) {\n      if (!run.skipped.some((i) => ORDER[i].island === cur.island)) this.tellHome(`isle${cur.island + 1}`);\n", 'b');
      s = must(s, '[...(run.skipped || []), run.step]', '[...run.skipped, run.step]', 'b');
      s = must(s, "    this.save.done = true;\n", "    const skipped = run.skipped.length; // (a campaign with skipped battles is finished, but not won)\n    this.save.done = true;\n    this.tellHome('finished');\n    if (!skipped) { this.tellHome('beaten'); if (run.diff === 'hard') this.tellHome('hard'); }\n", 'b');
      s = must(s, "      subtitle: t('breach.end.sub'),\n", "      subtitle: skipped ? `${t('breach.end.sub')} ${t('breach.end.skipped', { n: skipped })}` : t('breach.end.sub'),\n", 'b');
      s = must(s, 'this.leave()', 'this.showTitle()', 'b');
      return must(s, "      stars: 5,\n", '', 'b');
    },
    'scenes/breach/save.js': (s, must) => {
      s = must(s, 'per solo profile in', 'per profile in', 's');
      s = must(s, "shop (upgrade screen due) }", "shop (upgrade screen due),\n//       skipped: [steps skipped with help] }", 's');
      return must(s, "    shop: !!r.shop,\n", "    shop: !!r.shop,\n    skipped: Array.isArray(r.skipped) ? r.skipped.filter((n) => ORDER[n]) : [],\n", 's');
    },
    'scenes/breach/strings.js': (s, must) => {
      s = s.split('\n').filter((l) => !/^\s*'breach\.leave'/.test(l)).join('\n');
      s = must(s, '[B] back to the island', '[B] to the title', 's');
      s = must(s, /('breach\.map\.leave': ')[^']*/g, (m, a) => (m.includes('title') ? m : `${a}[B] til forsiden`), 's');
      s = must(s, "    'breach.end.battles': 'battles won'", "    'breach.end.skipped': 'Battles skipped: {n}. Win every one in a new campaign to win it all.',\n    'breach.end.battles': 'battles won'", 's');
      return must(s, "    'breach.end.battles': 'slag vunnet'", "    'breach.end.skipped': 'Slag hoppet over: {n}. Vinn alle i et nytt felttog for å vinne alt.',\n    'breach.end.battles': 'slag vunnet'", 's');
    },
  },
};
