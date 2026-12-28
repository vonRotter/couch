// The diving game (the aquarium in the living room). A first cut only: the dive leaned on the island (its save, shop,
// clock, and museum), so what stands round it was written new in the aquarium's own repo.
export default {
  repo: 'aquarium', title: 'The Aquarium', key: 'aquarium', entry: ['scenes/solo/dive.js'], voices: ['aq.'],
  icon: `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='14' fill='#1f7fb8'/><path d='M12 33c8-12 24-14 34-3l8-7v20l-8-7c-10 11-26 9-34-3z' fill='#ff8c42'/><circle cx='24' cy='30' r='3' fill='#2b2340'/><circle cx='50' cy='13' r='4' fill='#d8fbff'/><circle cx='42' cy='9' r='2.500' fill='#d8fbff'/></svg>`,
  main: `import { Shell } from './core/shell.js';
import { DiveScene } from './scenes/solo/dive.js';

window.game = new Shell({ game: 'aquarium', key: 'aquarium', Scene: DiveScene });
`,
  tests: {}, files: {}, patch: {},
};
