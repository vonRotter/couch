// Plays The Secret of Pudding Island in the page: window.adv drives the engine the way a player does (point at a
// thing, a verb or an item, pick a line), and speech is clicked away.
export async function openPudding(page, save = null) {
  await page.evaluate((sv) => {
    const g = window.game;
    window.old = g.current;
    if (sv) g.roster.progress.adventure = sv; else delete g.roster.progress.adventure;
    g.startGame('adventure');
  }, save);
  await page.waitForFunction(() => window.game.current?.key === 'adventure' && window.game.current !== window.old && !window.game.switching, null, { timeout: 60000 });
  await page.evaluate(() => {
    const g = window.game, k = g.current, e = k.engine;
    g.ui.wipe = (fn) => { fn?.(); return Promise.resolve(); };
    g.askTutorial = async () => 'skip';
    const said = [];
    const say = e.startSay.bind(e);
    e.startSay = (c) => { said.push(`${c.who}:${c.key}`); return say(c); };
    let press = false;
    e.readInput = () => ({ x: 0, y: 0, a: press, b: false, c: false, sx: 0, sy: 0, click: false, right: false });
    const tick = () => { k.time += 1 / 30; for (const l of [...(k.timers || [])]) { l.t -= 1 / 30; if (l.t <= 0) { k.timers.splice(k.timers.indexOf(l), 1); l.fn(); } } k.update(1 / 30); };
    // Run until the script is over; picks = lines to say, in order (then "bye", or the first line that is left)
    const settle = async (picks = [], duel = null) => {
      picks = [...picks];
      for (let i = 0; i < 30000; i++) {
        const c = e.script?.cmd;
        press = false;
        if (e.mode === 'end' ? k.state !== 'play' : e.mode !== 'script' && !e.walker && !e.pending) return true;
        if (c?.type === 'choose' && c.t > 0.2) {
          const keys = c.options.map((o) => o.text), bye = keys.indexOf('adv.dock.o.bye');
          let j = duel ? duel(said.at(-1), keys) : -1;
          if (j < 0 && picks.length) { j = keys.indexOf(picks[0]); if (j >= 0) picks.shift(); else if (bye < 0) j = 0; else throw new Error(`no line ${picks[0]} in ${keys}`); }
          if (j < 0) j = bye >= 0 ? bye : 0;
          c.index = j; press = true;
        } else if (c?.type === 'say' && c.t > 0.31) press = true;
        tick();
        if (i % 40 === 0 || c?.type === 'room') await new Promise((r) => setTimeout(r, 0));
      }
      throw new Error(`stuck: ${e.mode} ${JSON.stringify(e.script?.cmd?.type)} ${said.at(-1)}`);
    };
    // The right comeback for the boast just heard, if it is on offer
    const duel = (last, keys) => keys.indexOf(String(last).split(':')[1].replace('.duel.b.', '.duel.c.'));
    const act = async (id, verb, item, picks = [], d = duel) => {
      const h = e.hotspots().find((x) => x.id === id);
      if (!h) throw new Error(`no ${id} in ${e.room.id}`);
      if (item && !e.has(item)) throw new Error(`no item ${item}`);
      const n = said.length;
      e.interact(h, item ? 'useOn' : verb || e.verbFor(h), item);
      await settle(picks, d);
      return said.slice(n);
    };
    window.adv = { e, k, said, settle, act, tick, duel,
      start: async (which) => { e.updateTitle({ sy: 0, a: false }); e.time = 1; e.title.index = e.title.options.findIndex((o) => o.id === which); e.updateTitle({ sy: 0, a: true }); await new Promise((r) => setTimeout(r, 30)); e.ui.setTitle(null); await settle(); },
      flag: (f) => !!e.flag(f), items: () => [...e.save.inventory].sort().join() };
  });
}

/** A save with scenes 1 and 2 finished. */
export const doneTwo = (extra = {}) => ({ v: 1, scene: 2, room: 'deck', inventory: ['spoon', 'gull'], comebacks: ['cheetah', 'whale', 'laugh', 'knees', 'statue', 'shiver'], pos: [-1.25, -0.6], done: true, done2: true, starsGiven: true, starsGiven2: true,
  flags: { barrelOpen: true, gullOnHead: true, duelWon: true, 's2.hole': true, 's2.sail': true, 's2.sailGone': true, 's2.pants': true, 's2.wob': true, 's2.claw': true, 's2.townOpen': true, 'sq.coin': true }, ...extra });
