# Pillow Keep

The town of Pillowby cannot sleep: something in the keep under it is keeping everybody up. Pick a Pillow Knight, a Feather
Archer, or a Bubble Wizard, and go down through four acts of floors that are never the same twice, with a boss at the end
of each and gear worth carrying home. Whoever faints wakes up in town, and the bag waits where it fell. Three levels of
difficulty, and an endless keep below the last. English and Norwegian (bokmål), with optional read-aloud.

It is one of the games a child can start from the living room in [Couch](https://vonrotter.github.io/couch/), by playing
in the pillow fort. It can also be opened on its own. One player: the co-op keep is among Couch's party games.

Address: **https://vonrotter.github.io/pillowkeep/** (GitHub Actions deploys `dist` on every push to `main`; Pages must use
**Settings, Pages, Source: GitHub Actions**).

## Controls

| | Keyboard | Gamepad (Xbox names) | Keyboard and mouse |
|---|---|---|---|
| Walk | WASD or arrows | Left stick or D-pad | Click the ground |
| Attack; talk in town | Space / Enter | A | Left button |
| The hero's own move (block, roll, hop) | E / right Shift | B | |
| Tap: skill, or pick up; hold: menu | Q / right Ctrl | X | Right button: skill |
| Skills, belt | 1 to 4, 5 to 8 | | |
| Bag; hero; skill tree | I; C; T | hold X: menu | |
| Emotes (in town) | G | Y | |
| Pause (closes an open panel first) | Esc | Start | |

The first other device that is pressed takes over. The pause menu has "Help me play", sound, read-aloud, language, the hero
picker (To the title), and the way back to Couch.

## Development

```
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
npm test         # every test in headless Chromium; npm test -- keep for one file
```

- `src/main.js` starts the game. `src/scenes/keepsolo.js` and `src/scenes/keepsolo/` are the game (its first lines say what
  is where). `src/scenes/keep.js` and `src/scenes/keep/` are the co-op keep it grew out of: the floors, the grumbles, and
  two of the bosses are used from there, and it cannot be started here.
- `src/core/shell.js` is what stands round it: drawing, input, the pause menu, saving. `src/core/couch.js` is the link with
  Couch. The rest of `src/core/` are the shared basics. They came from Couch and are this game's own copy now.

## The link with Couch

Both sites are on the same origin, so they share the browser's storage.

- Couch opens `?profile=<id>&name=<name>&return=<url>&lang=en|no`. The child's name, colour, hat, read-aloud, and help
  settings are read from Couch's profile list. The only things written there are read-aloud and the help settings.
- The save is `p.<id>.pillowkeep` (`pillowkeep` for a guest).
- `p.<id>.island.from.pillowkeep` = `{ v: 1, done: { <event>: <ms> } }` tells Couch what is done, each event once: `act1`
  to `act3` (the act's boss beaten), `finished` (the Sleepy Sheep is asleep), `beaten` (all four bosses beaten by one
  hero, none let off with help), `nightmare`, and `hell` (the same on those levels).
- `p.<id>.time.pillowkeep` = `{ v: 1, days: { 'YYYY-MM-DD': seconds } }`, for the parents' page.
