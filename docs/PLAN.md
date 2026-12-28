# Plan: Couch as a cosy hub, games in their own repos

Status, 28 December 2026: the living room is built (on the development branch, not published). Lighthouse Caves and The
Aquarium stand on their own, ready for their first publishing. Nothing has been removed from Couch.

Decided by the owner: the games move to their own repos. Couch becomes a cosy hub to reach them from: **a living room, where
a child plays with toys, and the games are what the child imagines.** They share one profile. They do not need to look
alike. Losing old progress in the games that move is fine.

## 1. What Couch is, and what it is not

**Couch is the cosy place you choose a game from, and come home to.** You pick who you are, pick a game, and see what you
have done.

Couch is not a game to finish, a life sim, or a place where new minigames are added. A new idea is either a game (its own
repo) or something that makes choosing and coming home nicer. If it is neither, it is not built.

## 2. The hub: a living room

The player is a child in a living room. Each toy starts a game: walk up to it and play, and the room turns into what the
child imagines. A menu and the mouse do the same without walking.

- **Toys, not boxes or doors.** Toys are supposed to look different from each other, so the games can look however they like.
- **The aquarium** is where you dive.
- **The television** has the nine arcade classics.
- **The window** shows the time of day and the season. **The mirror** is where the child chooses how to look.
- **Photos on the wall**, one for each game that is won. Only a won game gives something.
- **The island** is a toy as well, with its farm, village, and fishing. It stays inside Couch until it moves.

Code: `src/scenes/room/` (`toys.js` has the list of toys and what each one starts). Tests: `tests/room/`.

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
| The Aquarium | the dive, as a game of its own | 6,000 | Medium: needed a start, a shop, and an ending |
| The Island | farm, village, fishing, café, building | about 35,000 | Hard: last |

- **The party games stay together.** The learning games use the party games' code, and choosing the next game as a group
  is part of the fun. Nineteen small repos would break that and be a lot of upkeep.
- **Sky Hop, Grumble Guides, and Laser Ducks** (2,100 to 2,400 lines each) are small. They go to Party first, and get
  repos of their own if they grow.
- **The arcade classics** (4,600 lines) stay in Couch.
- **Already in repos of their own:** Soulspire, Starhop, Foothold, Starlite, Beanopocene, and Tachyon. Only the link back
  changes. Tenning is linked as today.

**Overlap to decide later:** Pillow Keep Solo and Soulspire are both action role-playing games. Both can stay in the room,
but only one should be developed further.

**Repos so far** (made by the owner): `lighthousecaves`, `aquarium`, `puddingisland`, `beanbrigade`, `crystalcaves`, and
`pillowkeep`. **Not made yet:** Knights & Builders, Party, and The Island.

## 4. The shared profile

It works today: every page under `vonrotter.github.io` shares the browser's storage. What is needed is a written contract:

1. Couch owns the list of profiles (name, colour, hat, voice, language, and help settings). Games only read it.
2. A game is opened with the profile's id and the way home, and opens without them too.
3. Each game keeps its own save under `p.<profile>.<game>...` and never writes to another game's save.
4. A game tells Couch what was achieved through one small list of events, each with a date. Couch reads it and keeps it.
5. The same few button rules everywhere: the way home is always in the pause menu, and is easy to see.

Two things to know: progress is stored in the browser, so it does not follow a child to another computer. And a game on
another web address cannot share the profile, so all of them must stay on `vonrotter.github.io`.

**Old saves are not brought over.** A moved game starts afresh, with its save under `p.<profile>.<game>`. Couch's own save is
left as it is.

What a game may write besides its save: `p.<profile>.island.from.<game>` (`{ v: 1, done: { event: ms } }`, what was achieved)
and `p.<profile>.time.<game>` (`{ v: 1, days: { 'YYYY-MM-DD': seconds } }`, play time, for the parents' page).

## 5. How one game moves

1. Make the repo with the game, its tests, and a copy of the shared basics it uses (controls, sound, characters, texts;
   4,000 to 5,000 lines). A copy, not a shared package: games can then change freely, and one change cannot break ten games.
2. Give it its own start screen, pause menu, help settings, and way home.
3. Report achievements and play time to Couch.
4. Publish it, and check the live page.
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
