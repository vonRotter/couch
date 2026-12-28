import fs from 'fs';
const here = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
export default {
  repo: 'puddingisland', title: 'The Secret of Pudding Island',
  key: 'adventure', entry: ['scenes/adventure.js'], voices: ['adv.'],
  icon: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='#4cc9f0'/><path d='M0 46q8-6 16 0t16 0 16 0 16 0v18H0z' fill='#1f7fb8'/><path d='M14 40h36l-6 12H20z' fill='#8a4b2a'/><path d='M31 10v28h3V10z' fill='#5a3420'/><path d='M35 12c10 4 12 14 11 22H35z' fill='#fff'/><path d='M30 14c-8 5-11 13-11 20h11z' fill='#ff5d73'/></svg>`,
  main: `import { Shell } from './core/shell.js';
import { AdventureScene } from './scenes/adventure.js';

window.game = new Shell({ game: 'puddingisland', key: 'adventure', Scene: AdventureScene });
`,
  testsFrom: { 'story.test.mjs': 'games/pudding.test.mjs', 'puddingbot.mjs': 'games/puddingbot.mjs' },
  tests: {
    'story.test.mjs': (s, must) => {
      s = must(s, "'../lively/helper.mjs'", "'./helper.mjs'", 't');
      s = must(s, "import { hub } from './games.mjs';\n", '', 't');
      s = must(s, 'await hub(page, 1);\n', '', 't');
      s = must(s, 'p.room, p.starsGiven3, adv', 'p.room, adv', 't');
      return must(s, "'true,3,back,true,true'", "'true,3,back,true'", 't');
    },
    'puddingbot.mjs': (s, must) => {
      s = must(s, "    g.startGame('adventure');\n", '    window.old.engine.mode = \'title\'; // (its own save is not wanted any more)\n    g.goHub(); // (its title, with that save)\n', 't');
      return must(s, /, starsGiven: true, starsGiven2: true/, '', 't');
    },
  },
  files: { 'README.md': here('./pi-README.md'), 'tests/home.test.mjs': here('./pi-home.test.mjs') },
  patch: {
    'scenes/adventure.js': (s, must) => {
      s = must(s, '(per solo profile)', '(per profile, core/couch.js saveKey)', 'a');
      s = must(s, '// A gentle seafaring tune (registered once next to the built-in songs).\n\n', '', 'a');
      s = must(s, "import { SONGS } from '../core/audio.js';\n", '', 'a');
      s = must(s, "  /** End of a scene: \"To be continued...\" (or \"The End\") then the results card and back to the island.\n   *  3 stars the first time each scene is finished, 1 on replays. */", '  /** End of a scene: "To be continued..." (or "The End"), then the results card and the title, where Continue goes on. */', 'a');
      s = must(s, /    const first = [^\n]*\n[^\n]*\n/, '', 'a');
      s = must(s, "    e.ui.hideTbc();\n", "    this.tellHome(n);\n    e.ui.hideTbc();\n    const helped = n >= 3 ? e.save.helped || 0 : 0;\n", 'a');
      s = must(s, 'subtitle: t(`adv.tbcSub${sfx}`),', "subtitle: t(`adv.tbcSub${sfx}`) + (helped ? ` ${t('adv.helped', { n: helped })}` : ''),", 'a');
      s = must(s, "      stars: first ? 3 : 1,\n", '', 'a');
      return must(s, '  dispose() {\n', `  /** What Couch may know of (core/couch.js). beaten: the whole story, with every puzzle and duel solved by the player. */
  tellHome(n) {
    this.game.tell(n >= 3 ? 'finished' : \`scene\${n}\`);
    if (n >= 3 && !this.engine.save.helped) this.game.tell('beaten');
  }

  /** Write the save now (the page is closing, or the child goes home). */
  saveNow() {
    if (this.state === 'play' && this.engine.mode === 'play') this.engine.persist();
  }

  dispose() {
    this.saveNow();
`, 'a');
    },
    'scenes/adventure/engine.js': (s, must) => must(s, /      \/\/ Starting over keeps only[^\n]*\n[^\n]*\n([^\n]*\n)[^\n]*\n[^\n]*\n[^\n]*\n/, '$1', 'e'),
    'scenes/adventure/skip.js': (s, must) => {
      s = must(s, "// Skipped puzzles are marked in progress.skipped.adventure; a New game plays them again.", "// Skipped puzzles are marked in progress.skipped.adventure, and counted in the save (helped): a story with help in it\n// is finished, but only one without is won (adventure.js tellHome). A New game plays them again.", 's');
      s = must(s, "    'adv.duel.giveUp': 'Hee", "    'adv.helped': 'Puzzles skipped: {n}. Solve every one in a new game to win it.',\n    'adv.duel.giveUp': 'Hee", 's');
      s = must(s, "    'adv.duel.giveUp': 'Hi", "    'adv.helped': 'Gåter hoppet over: {n}. Løs alle i et nytt spill for å vinne det.',\n    'adv.duel.giveUp': 'Hi", 's');
      s = must(s, "skip: () => { s.duelGiveUp = true;", "skip: () => { s.duelGiveUp = true; s.save.helped = (s.save.helped || 0) + 1;", 's');
      return must(s, "  markSkipped(s.game.roster.progress, 'adventure', pz.id);\n", "  s.save.helped = (s.save.helped || 0) + 1;\n  markSkipped(s.game.roster.progress, 'adventure', pz.id);\n", 's');
    },
  },
};
