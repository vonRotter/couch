# Tests

```
npm test                    # everything, three files at a time, with its own dev server
npm test -- room links      # only the files that start so
AT_ONCE=2 npm test          # fewer at a time, on a busy machine
```

One file against a dev server that is already running: `GAME_URL=http://localhost:5173/ node tests/room.test.mjs`. Run on a
tree nobody edits meanwhile: that server reloads the page when a source file changes. Each file prints `PASS name` or
`FAIL name: why` and exits with 1 if anything failed. `SHOTS_DIR=/some/folder` saves screenshots.

Playwright comes from `require('playwright')` (a global install), else the repo's `playwright-core`.

## What is where

- `helper.mjs`: `open()` a page, `child(page)` (one child at home in the living room), `sim(page, seconds)`, `press`,
  `setTime`, and the little test runner. `games.mjs`: the couch with n players, playing a game with random-ish keys.
- `smoke`, `strings`: every place opens; every text has English and Norwegian.
- `room`: the living room: walking, every toy, coming home, the menu, television, mirror, cat, and photos.
- `links`: the addresses that lead into Couch and out of it, gifts for playing together, and the page for Tenning.
- `menus`, `gamepad`: the couch's menu, simple graphics, and that a gamepad's B never picks anything.
- `night`: sitting down, the shelf, and a whole game night; every big game starts without a vote. `story`: the campaign and its bosses.
- `coop1` to `coop4`, `learning`: every game from the couch with one and two players, 20 s of random-ish keys, and
  its pause menu.
- The rest are one game each. `keepbot`, `cookbot`, and `portal-solver` are players and solvers they use.

All numbers about difficulty come from simulated players, not people.

A test that fails because something is not fixed yet stays as it is, never skipped or weakened. None right now.
