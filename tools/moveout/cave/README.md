# Crystal Caves

Dig, climb, and jump down through three caves that are never the same twice, take the Crystal Heart at the bottom, and get
out before the goo does. There is a rope for a long way down, a pop bomb for a wall in the way, a lost puppy, and a mole
who sells umbrellas. A trip takes one sitting; the lamp decides how many mistakes there is room for. English and Norwegian
(bokmål).

It is one of the games a child can start from the living room in [Couch](https://vonrotter.github.io/couch/), by playing
with the toy crystals. It can also be opened on its own. One player: the co-op trip is among Couch's party games.

Address: **https://vonrotter.github.io/crystalcaves/** (GitHub Actions deploys `dist` on every push to `main`; Pages must
use **Settings, Pages, Source: GitHub Actions**).

## Controls

| | Keyboard | Gamepad (Xbox names) |
|---|---|---|
| Walk, climb | WASD or arrows | Left stick or D-pad |
| Jump | Space / Enter | A |
| Rope; buy in the camp | E / right Shift | B |
| Pop bomb | Q / right Ctrl | X |
| Pause | Esc | Start |

The first other device that is pressed takes over. The pause menu has "Help me play", sound, read-aloud, language, the
title, and the way back to Couch.

## A trip

Three caves with a camp before the second and the third, then the way up. All hearts lost, or too long in one cave: a
light in the lamp goes out. No lights left: the trip is over, and another can start from the last camp. Getting out with
the Heart opens the next of five levels, each with something harder in it (`src/scenes/cavesave.js`). Only a trip made in
one go sets a record.

## Development

```
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
npm test         # every test in headless Chromium; npm test -- cave for one file
```

- `src/scenes/title.js` is the title. `cave.js` makes the caves and runs a trip, `cavemore.js` has the camp, the gear, and
  the way up, `cavelamp.js` the lamp and losing, `cavesave.js` what is kept and what each level asks.
- Every cave is checked with a model of how an explorer moves before anybody sees it: it can always be finished.
- `src/core/shell.js` is what stands round the game: drawing, input, the pause menu, saving. `src/core/couch.js` is the
  link with Couch. The rest of `src/core/` are the shared basics. They came from Couch and are this game's own copy now.

## The link with Couch

Both sites are on the same origin, so they share the browser's storage.

- Couch opens `?profile=<id>&name=<name>&return=<url>&lang=en|no`. The child's name, colour, hat, read-aloud, and help
  settings are read from Couch's profile list. The only things written there are read-aloud and the help settings.
- The save is `p.<id>.crystalcaves` (`crystalcaves` for a guest).
- `p.<id>.island.from.crystalcaves` = `{ v: 1, done: { <event>: <ms> } }` tells Couch what is done, each event once:
  `cave1`, `cave2` (a cave cleared), `beaten` (out with the Heart), `onego` (in one trip), `all` (on level 5).
- `p.<id>.time.crystalcaves` = `{ v: 1, days: { 'YYYY-MM-DD': seconds } }`, for the parents' page.
