# Lighthouse Caves

The light in the lighthouse has gone out, and its three crystals are somewhere under the island. A top-down adventure
with a sword and a lantern: one connected island of 13 outdoor screens, three dungeons, and caves, where every new item
opens ways in places you have already been. English and Norwegian (bokmål), with optional read-aloud.

It is one of the games a child can start from the living room in [Couch](https://vonrotter.github.io/couch/), by playing
with the toy lighthouse. It can also be opened on its own.

Address: **https://vonrotter.github.io/lighthousecaves/** (GitHub Actions deploys `dist` on every push to `main`; Pages
must use **Settings, Pages, Source: GitHub Actions**).

## Controls

| | Keyboard | Gamepad (Xbox names) |
|---|---|---|
| Walk | WASD or arrows | Left stick or D-pad |
| Sword (hold, then let go: spin) | Space / Enter | A |
| Talk, open, lift, throw; roll while running | E / right Shift | B |
| Use the item; hold for items and map | Q / right Ctrl | X |
| Pause | Esc | Start |

The first other device that is pressed takes over. The pause menu has "Help me play" (game speed, forgiving timing, aim
help, hold to toggle, remapping, text size, outlines, less flashing), sound, read-aloud, language, the title, and the way
back to Couch.

## Development

```
npm install
npm run dev      # http://localhost:5173
npm run build    # dist/
npm test         # every test in headless Chromium; npm test -- shell for one file
```

- `src/main.js` starts the game. `src/scenes/lighthouse.js` and `src/scenes/lighthouse/` are the game (its first lines
  say what is where); `solver.js` checks that the maps can always be finished.
- `src/core/shell.js` is what stands round it: drawing, input, the pause menu, saving. `src/core/couch.js` is the link
  with Couch. The rest of `src/core/` are the shared basics (sound, characters, texts, help settings). They came from
  Couch and are this game's own copy now: a change here changes nothing elsewhere.

## The link with Couch

Both sites are on the same origin, so they share the browser's storage.

- Couch opens `?profile=<id>&name=<name>&return=<url>&lang=en|no`. The child's name, colour, hat, read-aloud, and help
  settings are read from Couch's profile list. The only things written there are read-aloud and the help settings.
- The save is `p.<id>.lighthousecaves` (`lighthousecaves` for a guest).
- `p.<id>.island.from.lighthousecaves` = `{ v: 1, done: { <event>: <ms> } }` tells Couch what is done, each event once:
  `crystal1`, `crystal2`, `beaten` (the game is won), `all` (every heart piece and golden shell too).
- `p.<id>.time.lighthousecaves` = `{ v: 1, days: { 'YYYY-MM-DD': seconds } }`, for the parents' page.
