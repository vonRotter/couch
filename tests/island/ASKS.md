# Villagers' asks: work log

Brief: seasons swap for out-of-season crops in asks, one ask per villager (staggered first requests), spread the
radish asks. Work in the worktree on branch pond-fish, server :5176.

## Log
- Read npcs.js, island.js (allTasks, questText, hasNews, talkTo), play.js, story.js, village.js, social.js, odd.js.
- Findings: little tasks (play.js) fetch things (hen, cat...), no crops; social happenings' things to bring (party)
  are not crops; the only other crop ask is Rosa's cake drama (village.js: strawberry or carrot). Story asks no crops.
- Plan: new src/scenes/solo/asks.js (the arbiter + the crop swap), hooks in island.js, play.js, story.js, village.js.
- Before (untouched tree, asks.test.mjs's two fortnights, eager child, skips the farming steps): radishes asked 6 in
  the sim's talks + Hazel's 1 from the welcome = 7 (Rosa 3, Mumble 3, Hazel 1) in both starts; first requests: Rosa,
  Bram, Pip, Mumble all on day 0 (with Hazel's: 5 at once), Grumbleton day 1; most asks open for one villager 2
  (Grumbleton day 2: the fishing rivalry's news + his request); autumn: Hazel asked for lettuce on day 1.
- Next: write src/scenes/solo/asks.js and hook it in.
- Built: src/scenes/solo/asks.js (Asks: open/shown/mine/give/requestDue/fixOld; seasonNeed, standIn, askedBy),
  strings16.js; hooks in island.js (allTasks, questText, questReady, hasNews, talkTo, completeQuest, startIntro),
  play.js (asks, mine gates), story.js (asks), village.js (cakeCrops, asksWood, outcome 'fresh'), friends.js
  (askSoon), npcs.js (Rosa: 3 strawberries), strings.js (Rosa's lines).
- Before, re-measured with the island totals: radishes 7 (Hazel 1, Rosa 3, Mumble 3); per villager at once 2; on the
  island at once 8 (autumn) / 9 (spring); 5 first requests on day 0.
- After: radishes 4 (Hazel 1, Mumble 3); shown per villager 1 (open incl. waiting up to 3: Grumbleton day 4, story +
  rivalry news + request); first requests one a day days 1-5; no crop asked by more than two villagers.
- asks.test.mjs: 9/9 pass. Next: existing suites.
- Main session: a stand-in comes in a larger number to match the value (pumpkin 120 = 3 cabbages), said "3 × cabbage".
- Owner, after the first round: "swap when it can't grow" (a request given in season whose crop stops growing when the
  season turns changes, unless the bag holds it; a toast says so: asks.js seasonCheck, island.js secondTick) and "let it
  lapse" (a little task that waits behind another ask is gone at the day's end). asks.test.mjs: 11 tests.
