# Bean Brigade

Three beans in walking machines keep the little islands safe from grumpy bugs. A tactics game on an 8 by 8 board: the bugs
show what they are about to do, and there is a turn to spoil it. Shove them into the water, into each other, or out of the
way of the houses. Fifteen battles on five islands, four squads, upgrades, and two levels of difficulty. English and
Norwegian (bokmål), with optional read-aloud.

It is one of the games a child can start from the living room in [Couch](https://vonrotter.github.io/couch/), by playing
with the toy robots. It can also be opened on its own.

Address: **https://vonrotter.github.io/beanbrigade/** (GitHub Actions deploys `dist` on every push to `main`; Pages must
use **Settings, Pages, Source: GitHub Actions**).

## Controls

| | Keyboard | Gamepad (Xbox names) |
|---|---|---|
| Move the cursor, choose | WASD or arrows | Left stick or D-pad |
| Pick, move, attack | Space / Enter | A |
| Back, take a move back | E / right Shift | B |
| Battle menu; hold: end the turn | Q / right Ctrl | X |
| Pause | Esc | Start |

The first other device that is pressed takes over. The pause menu has "Help me play", sound, read-aloud, language, the
title, and the way back to Couch.

## Development

```
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
npm test         # every test in headless Chromium; npm test -- battle for one file
```

- `src/main.js` starts the game. `src/scenes/breach.js` and `src/scenes/breach/` are the game (its first lines say what is
  where). `rules.js` is the whole board game without any drawing, and `auto.js` plays it: the tests use it to show that
  every battle can be won with every squad.
- `src/core/shell.js` is what stands round it: drawing, input, the pause menu, saving. `src/core/couch.js` is the link
  with Couch. The rest of `src/core/` are the shared basics. They came from Couch and are this game's own copy now.

## The link with Couch

Both sites are on the same origin, so they share the browser's storage.

- Couch opens `?profile=<id>&name=<name>&return=<url>&lang=en|no`. The child's name, colour, hat, read-aloud, and help
  settings are read from Couch's profile list. The only things written there are read-aloud and the help settings.
- The save is `p.<id>.beanbrigade` (`beanbrigade` for a guest). It is written between battles.
- `p.<id>.island.from.beanbrigade` = `{ v: 1, done: { <event>: <ms> } }` tells Couch what is done, each event once:
  `isle1` to `isle4` (an island saved with every battle on it won), `finished` (the campaign is over), `beaten` (over, and
  no battle was skipped with help), and `hard` (beaten on Hard).
- `p.<id>.time.beanbrigade` = `{ v: 1, days: { 'YYYY-MM-DD': seconds } }`, for the parents' page.
