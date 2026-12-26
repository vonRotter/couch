# Tests

Browser tests for the game, run with headless Chromium through playwright against the Vite dev server.
They are plain Node scripts (no test framework) and are not part of the Vite build.

## Run them

1. Start the dev server from the repo root: `npx vite --port 5173 --strictPort`
2. In another terminal, run a file: `node tests/smoke.mjs`, or one part of the solo island:
   `node tests/lively/today.test.mjs`. All of the solo island's "livelier island" tests:
   `for f in tests/lively/*.test.mjs; do node "$f" || break; done`; the classic games: `for f in tests/arcade/*.test.mjs; do node "$f" || break; done`.
   The same for each suite folder: `tests/island`, `tests/keepsolo`, `tests/games`, `tests/pad`; and the missing-string
   check: `node tests/strings.mjs`. Everything (about 40 minutes):
   `node tests/smoke.mjs; node tests/strings.mjs; for f in tests/{island,keepsolo,pad,lively,arcade,lba2,playtest,graphics,games}/*.test.mjs; do node "$f"; done`
3. Run tests on a tree nobody edits meanwhile: the dev server reloads a page when a source file changes, and the test
   in that page then fails for no reason. (After a source file changed, a test's own `import('/src/...')` can get a
   second copy of a module, without the game's state: read state through `window.game`, the scene, or behaviour.)

Each file prints `PASS name` / `FAIL name: why` per test and exits with 1 if any failed.

- `ISLAND_URL` sets another address (default `http://localhost:5173/`).
- `SHOTS_DIR=/some/folder` saves screenshots (named `lively-*.png`) there.
- Every page opens with the default graphics look pinned by address (`?gfx=glow,life,light`); `GFX=none` runs with
  simple graphics (`GFX=all`, or any list, also works), and a test's own `?gfx=` wins.
- playwright is taken from `require('playwright')` (a global install), else the repo's `playwright-core`.

## What is where

- `tests/smoke.mjs`: the start screen, the shared island, a few games and a solo island open with no console errors.
- `tests/lively/helper.mjs`: the shared helper. `open()` a page, `startIsland(page, { time, save, raw })` makes
  a new profile and opens its solo island at a date (the island clock is moved with `window.__islandTimeOffset`;
  `save` is a function run on a fresh island save first, `raw` is a whole save, an old one say),
  `setTime(page, ms)`, `sim(page, seconds, dt)` (runs `window.game.simulate()`: game time without rendering),
  `island(page, (I, S, G, arg) => ...)` reads or changes the island scene `I`, its save `S` and the game `G`,
  `at(y, m, d, h)` makes a local date, plus a tiny `test` / `assert` / `done` runner.
- `tests/arcade/*.test.mjs`: the classic games round: `games` (each of the Game Hall's nine games starts, its
  controls work, it scores or reaches its goal, its card retries at once, the high score is saved for the profile,
  its assists), `puzzles` (the puzzle locks' pace over 8 simulated weeks, one at a time, solve and skip rewards,
  the trophy, old saves), `hall` (the cabinets, Coach's lines, the board and the passport, the hall's low camera),
  `guesthouse` (the Guest House: its doors, its camera and roof, nothing standing in it, and the page for games from other sites)
  and `fixes` (Rock Patrol's clipped wrap-around edge, Echo Bells' first tune and its tutorial, and a fake
  gamepad's Start pausing a hall game, a puzzle lock, a hop trail's run, fishing and the dive); `arcade.mjs` is
  their helper (startArcade, R: the runner and its game, setAssist, answerOffer, screenOf for mouse clicks).
- `tests/island/*.test.mjs`: the solo island core (the safety round), with `isl.mjs` (hold, tp: stand somewhere,
  toWalk: close what is open, useText / use: what [E] does, rawKeys: raw text keys on screen). `core`: a new
  profile's welcome with real key presses, walking, a hop, a wall, the cottage door, and a 2 m grid over the whole
  island (new and with everything unlocked) where the bean must walk away from every free spot and get out of every
  prop it is put inside. `farm`: the welcome's farming steps (till, plant, water, ripe, harvest, ship), growth over
  a night and days and dry soil, weeds, the bag (move, stack, quick move, hotbar keys), a full bag into the cottage
  chest, Rosa's shop (buy, sell, too few coins), the workbench (craft, missing materials, a sprinkler on the field)
  and decorating (place, turn, take back; furniture only inside). `life`: villagers asleep at home at night,
  knocking, the closed store, a locked game door, mornings, friendship (a chat an hour, a loved gift, a heart), the
  journal's eight tabs and the map (no raw keys), fishing, the café (cook, serve, the summary), a hop trail (the
  countdown, a fall, the bell), the museum, the trophy shelf, a winter week and the sled. `save`: the round trip over
  a page reload, a minimal old save, a profile with no island yet, and every panel in English and Norwegian with no
  raw text keys. `asks` (the villagers' asks, `solo/asks.js`): two simulated fortnights (an autumn and a spring start,
  an eager child who talks to everyone every day and brings what can be grown) print the radishes asked and the most
  asks one villager had at once; an autumn start never asks for lettuce outdoors and the stand-in holds in winter, one
  ask shown per villager (never a request and a little task at once), first requests one a day in the first week, at
  most 4 radishes and no crop asked by more than two villagers, an old save's open lettuce request fixed on load, the
  task list and the "!" (a story step first, a little task waits for a request), Rosa's in-season ask in English and
  Norwegian with no raw keys. `ASKS.md` is its work log.
- `tests/keepsolo/keepsolo.test.mjs`: Pillow Keep Solo from the island's keep door: the hero picker and the starting
  kit, the gate and the first floor, the tutorial's card and all five steps each at its moment, a fight, the bag
  (pick up, wear, drag and drop with the mouse, a potion onto the belt, drinking), a locked door and its key,
  fainting (the bag drops and comes back), Bolster's forge, save and resume over a page reload, and End back to the
  island at the keep door.
- `tests/games/*.test.mjs` (with `games.mjs`): every game in main.js `GAMES`, one file per family (`coop1`-`coop4`,
  `learning`, `story`, `solo`): from the shared island with one and two keyboard players (the games that only live
  on a profile's island from there, one player), 20 s of random-ish keys with no console errors (tutorial cards
  answered "I know how to play", the tutorial then off), and the pause menu (Esc opens and closes it, Retry restarts,
  End goes back). Titles and countdowns run on the real clock, so each game takes a few real seconds.
- `tests/games/mastertest.test.mjs`: the last acts of Klokka, Pengebutikken and Rimord (`learn/finale.js`): the makers (asked
  times, shopping trips, rivers) checked in the thousands, a walking player wins at every level and grade, random buttons
  do not, what a mistake costs, wins and older saves, another try after a loss, four players, and Quizløpet's pass mark.
- `tests/pad/gamepad.test.mjs`: a fake standard gamepad: Start pauses, A picks and B never picks in the pause menu of
  a co-op game, a Game Hall game, a puzzle lock, a hop trail's run, the dive and Pillow Keep Solo; on the island
  Start opens its own menu (B closes it), View opens the map and closes it again.
- `tests/strings.mjs`: every text key written out in the code has English and Norwegian, and both languages have the
  same keys (from `window.game.stringKeys()`).
- `tests/lba2/*.test.mjs` (with `lba2.mjs`: hold a key, stand somewhere, talk a dialog through, answer a tutorial's card):
  the odd-adventure round (`solo/odd.js` and its parts): `modes` (Coach's Sporty and Mumble's Sneaky mode, [MODE] on a
  keyboard and a gamepad, the badge, the tutorials, the modes' effects), `ball` (the magic ball: the letter, the
  tutorial, bounces and returns, the aim line by aim help, the switch door, the bells and the one-throw trial, apples,
  the lost things it knocks down), `wizard` (Wendeline's lessons, the rune, the rain and sun spells and their daily
  limits), `inventor` (Tinka's chats, the teleport booths and their misfire spots, the joke robot, the talking lighthouse),
  `creatures` (Old Morel's and the cloud whale's days over two years, the whale's moment and photo, the tea game, the moss
  creature in Sneaky mode), `social` (the five social happenings: the turn order over six months, each one's beats and
  ending), `folk` (the Ollo folk's weeks of moving in, their corner never traps the bean, their words two a day and the
  greeting, the word book in English and Norwegian, Pebble Day), `pace` (four months of arrivals for an eager child and
  for one who takes nothing up: one at a time, nine days apart, only on quiet days, each after what it builds on; and a
  child who only comes at weekends: an overdue one, 20 days on, on the next visited day that is not a festival) and
  `oldsave` (saves from before the round, a half-made one, and a page reload). `tests/lively/density.test.mjs` also
  checks the round: arrivals never on a special day, creatures only take surprises, its places spread over the map.
- `tests/playtest/decisions.test.mjs`: the owner's six decisions after the play-test (the Today board's save row, late
  big moments, a new island's quiet first three days, Grumbleton's tournament "!", a late torn page's three extra days,
  overdue odd-adventure arrivals for weekend visitors).
- `tests/playtest/pass2.test.mjs`: fixes from the second play-test pass (months 2 to 5: the vote's marker at the
  ballot box, the language kept between visits, Tinka's lines only about what is there, Shelby's weekend visits named
  in tasks, Norwegian in-sentence names on the Today board).
- `tests/playtest/playtest.test.mjs`: fixes from the play-test pass over a simulated month (its day-by-day log and the
  owner decisions are in `tests/playtest/LOG.md`): toasts one at a time and clear of the task list and the hall's
  cabinet tags, no puzzle lock on a new island's festival day, the farming step first, the egg basket before the
  shipping bin, the ghost ship clear of the hotbar, cards that fit the screen with big text, the map's arrow off the
  task list, the tournament pill under the top pills, the pause menu hiding a card or a tutorial step under it, and
  the Today board not announcing what is already over.
- `tests/graphics/switches.test.mjs`: the graphics trial (core/gfx.js, solo/gfxlook.js): each look on and off on the
  island with no console errors (and drawn as before when off), simple graphics turns every one off and back, Reduce
  flashing stops the glow's breath and the fireflies' twinkle, name tags stay page text and the tilt-shift is off in a
  dialog and with Strong outlines, the Help me play Graphics page in English and Norwegian, the automatic step-down
  (only from the defaults, with a toast), and with every look on a puzzle lock, Rock Patrol (clipping), a game and the
  shared island still draw. Its screenshots pause the game loop (a frame with the looks on takes about a second in
  software rendering). `tests/graphics/compare.mjs` is not a test: the before/after screenshots for the owner
  (`GFX_DIR`, `--cost`, `--cost-only`, `ONLY`, `LOOKS`; see tests/graphics/LOG.md).
- `tests/underwater/dive.test.mjs`: the underwater round (see tests/underwater/LOG.md): every crab type seen on the
  sea floor, the swim stroke, rock at both ends, the cave roof and the surface, Reduce flashing, simple graphics and
  each look in the dive, the Game Hall's and the cottage's looks. `tests/underwater/edges.test.mjs`: no invisible
  stops on the island (edges.mjs walks round every obstacle; `DETAIL=1 node tests/underwater/edges.mjs` lists them).
  `compare.mjs` and `cost.mjs` are not tests: the owner's before/after shots and the dive's drawing cost.
- `tests/guests/sites.test.mjs`: the guest games' own places (solo/sites.js): you can walk to each and go in, nothing
  else has its spot there, what each does when you come, and the climb onto Starhop's little planet with real jumps.
- `tests/guests/worlds.test.mjs`: what the guest games tell the island (core/guestlink.js, solo/worlds.js): broken and
  unknown data, everything at once (one letter, one look), never twice, home from a guest game, every thing's place
  (reached on foot without the bridge, clear of paths and doors, not on your yard pieces), what each does over the days,
  save and reload, and the passport. Each guest game tests its own side (`tests/island.*` in its repository).
- `tests/lively/*.test.mjs`: the "livelier island" round (Today board and tomorrow hooks, villagers' own lives,
  rare events and the mystery, music and ambience, Pip's robot, old saves, and the density budget, with a weekend-only
  visitor's overdue arrivals).

## KNOWN

Tests that fail on purpose because what they test is not fixed yet (never skipped or weakened; fix the code, then
the test passes). None right now.
