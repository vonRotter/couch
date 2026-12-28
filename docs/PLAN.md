# Plan: Couch as a cosy hub, games in their own repos

Status: **proposal, 28 December 2026. Nothing has been moved, and no repo has been made.**

Decided by the owner: the games move to their own repos. Couch becomes a cosy hub to reach them from. They share one
profile, as the guest games do today. They do not need to look alike.

## 1. What Couch is, and what it is not

**Couch is the cosy place you choose a game from, and come home to.** You pick who you are, pick a game, and see what you
have done.

Couch is not a game to finish, a life sim, or a place where new minigames are added. A new idea is either a game (its own
repo) or something that makes choosing and coming home nicer. If it is neither, it is not built.

## 2. The hub: a living room (proposal)

A small room with a couch, and a game shelf.

- **The shelf** holds every game as a box with its own cover art. Boxes on a shelf are *supposed* to look different, so
  the games can look however they like. On a map of an island they clash, which is what felt off.
- **Coming home:** winning a whole game puts one thing from it in the room (Soulspire's ember pup by the fire, and so
  on). The rule that only a won game gives something stays.
- **The couch:** friends sit down with their controllers, and that opens the party games.
- **The window:** the time of day and the season outside.
- **The old TV:** the nine arcade classics.

**The island becomes a game on the shelf**, with its farm, village, fishing, and diving. It is 40,000 lines, over a
quarter of all the code, and at the moment it has to be both the menu and the biggest game. As a game of its own it can be a
village life game without also carrying every other game.

The alternative is to keep the island as the hub and make it smaller. That keeps the walk to each game, but also the
problem of making many different games fit one place.

## 3. Where everything goes

Lines of code are today's, without tests and shared basics.

| New repo | What goes in | Lines | How hard |
| --- | --- | ---: | --- |
| Lighthouse Caves | the adventure game | 10,100 | Easy |
| Pudding Island | the point-and-click game | 8,900 | Easy |
| Bean Brigade | the tactics game | 5,100 | Easy |
| Pillow Keep | solo *and* co-op: they share monsters, rooms, and loot | 12,700 | Medium |
| Knights & Builders | Versus and the Golden Bean campaign | 7,200 | Medium |
| Crystal Caves | the co-op cave run | 3,600 | Easy |
| Party | the shared island, all the party games, the co-op story, and the learning games | about 49,000 | Medium |
| The Island | farm, village, fishing, diving, café, building | 39,800 | Hard: last |

- **The party games stay together.** The learning games use the party games' code, and choosing the next game as a group
  is part of the fun. Nineteen small repos would break that and be a lot of upkeep.
- **Sky Hop, Grumble Guides, and Laser Ducks** (2,100 to 2,400 lines each) are small. They go to Party first, and get
  repos of their own if they grow.
- **The arcade classics** (4,600 lines) stay in Couch.
- **Already in repos of their own:** Soulspire, Starhop, Foothold, Starlite, Beanopocene, and Tachyon. Only the link back
  changes. Tenning is linked as today.

**Overlap to decide later:** Pillow Keep Solo and Soulspire are both action role-playing games. Both can stay on the shelf,
but only one should be developed further.

## 4. The shared profile

It works today: every page under `vonrotter.github.io` shares the browser's storage. What is needed is a written contract:

1. Couch owns the list of profiles (name, colour, hat, voice, language, and help settings). Games only read it.
2. A game is opened with the profile's id and the way home, and opens without them too.
3. Each game keeps its own save under `p.<profile>.<game>...` and never writes to another game's save.
4. A game tells Couch what was achieved through one small list of events, each with a date. Couch reads it and keeps it.
5. The same few button rules everywhere: the way home is always in the pause menu, and is easy to see.

Two things to know: progress is stored in the browser, so it does not follow a child to another computer. And a game on
another web address cannot share the profile, so all of them must stay on `vonrotter.github.io`.

**No child loses progress.** Today every built-in game saves inside Couch's own save. The first time a moved game opens, it
copies its part of the old save, and leaves the original untouched. This gets a test with real old saves, for every game.

## 5. How one game moves

1. Make the repo with the game, its tests, and a copy of the shared basics it uses (controls, sound, characters, texts;
   4,000 to 5,000 lines). A copy, not a shared package: games can then change freely, and one change cannot break ten games.
2. Give it its own start screen, pause menu, help settings, and way home.
3. Bring over old saves, and report achievements to Couch.
4. Publish it, and check the live page with an old save.
5. Point Couch at the new address. **Only then** remove the old code from Couch, in a separate step that can be undone.

## 6. Order

| Step | What | Why then |
| --- | --- | --- |
| 1 | The contract, and **Lighthouse Caves** as the test case | Large and clean: the only tie is one character model the island borrows. What is learned shapes the rest |
| 2 | The new hub, next to today's island | Can be tried with the seven guest games and Lighthouse Caves before anything is replaced |
| 3 | Pudding Island, Bean Brigade, Crystal Caves | The other easy ones |
| 4 | Pillow Keep, Knights & Builders | Also played co-op from the shared island, so that link must move too |
| 5 | Party | Its rewards are written straight into Couch's save today, and must use the contract instead |
| 6 | The Island | Most tangled. The hub must already stand without it |
| 7 | Clean up Couch | What is left is the hub, the profiles, and the arcade |

The live Couch keeps working after every step. No new features are added to a game while it is being moved.

## 7. What it costs

- **Upkeep:** a fix in the shared basics has to be made in each repo that needs it.
- **Loading:** going to a game opens a new page, with a short wait and no smooth walk through a door.
- **Things that link games today go away or must be rebuilt:** the genre passport's skills across all games, daily tasks
  that point to other games, and villagers who talk about them. The hub needs only: played, won, and what came home.
- **For each new repo, the owner has to** create it and turn on GitHub Pages (Settings, Pages, GitHub Actions).
