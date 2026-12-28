import fs from 'fs';
const here = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
export default {
  repo: 'lighthousecaves', title: 'Lighthouse Caves',
  key: 'lighthouse', entry: ['scenes/lighthouse.js'], extra: ['scenes/lighthouse/solver.js'], voices: ['lh.'],
  icon: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='#2b2340'/><path d='M4 14l22 6v6L4 34z' fill='#ffd84a'/><path d='M25 28h14l5 28H20z' fill='#fff'/><path d='M23.500 38h17l1.400 8H22z' fill='#ff5d73'/><rect x='25' y='17' width='14' height='11' rx='2' fill='#ffd84a'/><path d='M22 18l10-10 10 10z' fill='#ff5d73'/></svg>`,
  main: `import { Shell } from './core/shell.js';
import { LighthouseScene } from './scenes/lighthouse.js';

window.game = new Shell({ game: 'lighthousecaves', key: 'lighthouse', Scene: LighthouseScene });
`,
  tests: {
    'lighthouse.test.mjs': (s, must) => {
      s = must(s, "'../lively/helper.mjs'", "'./helper.mjs'", 't');
      s = must(s, "import { soloIsland } from './games.mjs';\n", '', 't').replaceAll("'../../src/", "'../src/");
      return must(s, /await soloIsland\(page\);\n[^\n]*startGame[^\n]*\n[^\n]*waitForFunction[^\n]*\n/, '', 't');
    },
  },
  files: { 'README.md': here('./lh-README.md'), 'tests/home.test.mjs': here('./lh-home.test.mjs') },
  patch: {
    'scenes/lighthouse.js': (s, must) => {
      s = must(s, '// Progress: game.roster.progress.lighthouse (per solo profile).', '// Progress: game.roster.progress.lighthouse (per profile, core/couch.js saveKey).', 'l');
      return must(s, "  dispose() {\n    if (this.engine.mode !== 'title') this.engine.persist();\n", `  /** Write the save now (the page is closing, or the child goes home). */
  saveNow() {
    if (this.engine.mode !== 'title') this.engine.persist();
  }

  dispose() {
    this.saveNow();
`, 'l');
    },
    'scenes/lighthouse/engine.js': (s, must) => {
      s = must(s, '    this.game.roster.save();\n  }\n', `    this.game.roster.save();
    this.tellHome();
  }

  /** What Couch may know of (core/couch.js): crystals brought home, the island saved, everything found. */
  tellHome() {
    const s = this.save;
    for (let i = 1; i <= Math.min(2, s.placed || 0); i++) this.game.tell(\`crystal\${i}\`);
    if (s.flags.beaten) this.game.tell('beaten');
    if (s.flags.beaten && this.allFound()) this.game.tell('all');
  }
`, 'e');
      s = must(s, /    const keep = this\.save\.rewarded[\s\S]*?(    this\.save = freshSave\(\);\n)[\s\S]*?(    this\.hasSave = true;)/, '$1$2', 'e');
      s = must(s, ' rewarded: 0,', '', 'e');
      return s.replace('(per solo profile)', '(per profile)');
    },
    'scenes/lighthouse/story.js': (s, must) => { // no stars here: they were the island's
      s = must(s, "    this.giveStars(3);\n", '', 's');
      s = must(s, 'a little bonus, once per profile.', 'said once.', 's');
      s = must(s, 'fullRewarded', 'fullTold', 's').replace('fullRewarded', 'fullTold');
      s = must(s, /      \/\/ stars for the island only[^\n]*\n[^\n]*giveStars\(2\)[^\n]*\n/, '      this.persist();\n', 's');
      s = must(s, /    \/\/ the part 1 ending stars[^\n]*\n[^\n]*\n/, '', 's');
      return must(s, /\n  giveStars\(n\) \{[\s\S]*?\n  \},\n/, '', 's');
    },
    'scenes/lighthouse/finale.js': (s, must) => must(must(s, /[^\n]*giveStars\(5\)[^\n]*\n/, '', 'f'), ' Stars once per profile.', '', 'f'),
    'scenes/lighthouse/strings.js': (s) => s.split('\n').filter((l) => !/^\s*'lh\.stars'/.test(l)).join('\n'),
  },
};
