# Couch Party Island

A game that teaches children to play video games, built with three.js: platformers, adventures,
tactics, action RPGs, racing, puzzles, party games and more, each a small game of its genre with
real challenges. Accessible, not necessarily easy: everything is forgiving (nobody is ever knocked
out), but there are learning curves and opposition to beat.

- **Your own island is the main game.** Each child has a profile and an island of their own (a
  small farming town where every game is a place you walk into, see Solo island). Progress, coins,
  rewards and read-aloud settings are saved per profile in this browser.
- **Play together is the extra.** The Party Pier ferry (or *Play together* in the menu) goes to the
  shared island, where 1–6 players on one screen join with their own controllers or keyboards, roam
  a little island, collect stars for hats, and walk onto a game pad together to start a game. Players
  who join as their profile get rewards back on their own island.

### How it starts

Opening the game shows **Who is playing?**: the player picker, with the last player already chosen.
Any keyboard or gamepad steers it: [A] on a player goes straight to that player's own island, **New
player** makes a profile (name on a letter grid with the stick, then a color), [C] switches a
profile's read-aloud (on, babble, off). **Play together** goes straight to the shared island for a
group, without a profile: the device that chose it picks who it is there (a profile or Guest).
Links: `#solo` (the guest games link back with it) opens the picker with that profile chosen;
`#together` opens the shared island directly.


## Accessible, not simple (the owner's rule for Couch and the guest games)

Easy to pick up, hard to master, for a 6-year-old and an 80-year-old who have never held a controller. Two kinds of
difficulty, kept apart:

- **Kept low, for everyone:** holding the controller, reading the screen, knowing what to do next, and why you lost.
- **Kept real:** timing, planning, reading an opponent, and learning from a loss. A fight or a puzzle is never made weak
  to help a beginner; help is a setting the player chooses (Gentle, "Help me play").

Clear boundaries: a win is a win and a loss is a loss, and a reward is for what was won, not for having played. No
streaks to keep, no daily pressure, nothing made to hook anyone.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

### Deploy to GitHub Pages

`.github/workflows/pages.yml` builds and deploys on every push to `main`.
Enable it once under **Settings → Pages → Source: GitHub Actions**. The `github-pages`
environment only accepts deploys from allowed branches, so `main` must be the default
branch (Settings → General) or be listed under Settings → Environments → github-pages.
The Vite `base` is relative, so the site works from any sub-path.

## Controls

Every player has a stick and three buttons: **A** (jump, confirm), **B** (the "use" button) and
**C** (the third button: switch tool, next piece, rope and the like). No key counts as two buttons.
On-screen text always names the buttons the current players actually press: keyboard keys,
Xbox letters (A, B, X), PlayStation symbols (✕, ○, □) or Nintendo letters.
Each game shows its own controls before it starts.

| Device | Move | A (jump) | B (use) | C (third) |
| --- | --- | --- | --- | --- |
| Gamepad 1–4 | Left stick / D-pad | A / Y (✕ / △; Y opens the emote wheel where you walk about) | B, RB, RT (○) | X, LB, LT (□) |
| Keyboard 1 | W A S D | Space | E | Q |
| Keyboard 2 | Arrow keys | Enter | Right Shift | Right Ctrl |
| Keyboard 3 | I J K L | U | O | P |
| Keyboard 4 | Numpad 8 4 5 6 | Numpad 0 | Numpad . | Numpad Enter |

**Menus (every game):** A picks, B goes back. A gamepad's B never picks anything: not in the pause
menu, the shared island's menu, the player picker, the join card, the School House, shops, questions in dialogs, item and skill panels, quest
boards, the gate, map, level, squad and difficulty pickers, votes or result screens (it closes or goes
back, or does nothing where there is nowhere to go back to). Start opens and closes the pause menu.
Keyboards pick as before: the jump key, and in most menus also the use key (E), which is how the pause
menu picks; `Esc` closes it. The solo island has its own gamepad layout (A jump, X use, B back,
D-pad for the hotbar, bag and journal, Start for the menu, Y for the emote wheel): see Solo island, Controls. Hints name
the buttons of every kind of pad (Xbox A/B/X/Y, LB/RB, Start; PlayStation ✕/○/□/△, L1/R1, Options;
Nintendo B/A/Y/X, L/R, +).

| Menu | Gamepad | Keyboard 1 |
| --- | --- | --- |
| move | stick or D-pad | W A S D |
| pick | A (✕) | Space, or E where it picked before (pause menu, the shared island's menu) |
| back / close | B (○) | the menu's back key (E in game menus that already went back with E, Q or `Esc` on the solo island, `Esc` for the pause menu) |
| pause menu | Start (Options / +) | `Esc` |

**Emotes (everywhere you walk about):** on your own island and Shell Isle, on the shared island and in
Pillow Keep Solo's town, **Y** on a gamepad (△ on a PlayStation pad, X on a Nintendo one) opens a small
wheel over your bean with four emotes: **heart** (up: hearts float up), **wave** (right: a little white
mitten waves), **dance** (down: hops, a wiggle and a spin, with notes) and **laugh** (left: "ha ha"
bubbles and a giggly bounce). The D-pad or the stick plays one at once; Y or B closes the wheel. On a
keyboard **G** opens it (G again closes it), and the arrow keys, your own walk keys or **1–4** (heart,
wave, dance, laugh) pick. While the wheel is open nothing else moves: the stick, the D-pad (on your
island: not the hotbar, bag or journal), the hotbar keys and the buttons only pick an emote. Each emote
has its own short sound; nothing is read aloud. Villagers, farm animals, Mitten the cat and crab friends
near you react (they wave back, dance along, send little hearts, giggle, cluck or moo), and so do the
townsfolk of Pillowby. On the shared island every player has their own wheel and emote (wheels of players
standing close slide apart); G belongs to the keyboard player who moved last, and the arrow keys pick
only when nobody else walks with them. There Y is no longer a second A (menus pick with A); in every
game Y is still A as before. Emotes never blink or shake; with reduce flashing on they are a little
softer and have no sparkles. A pad remap ("Help me play", Buttons) moves the emote button like any other,
and the hints say so ([EMOTE] in text: G / Y). Code: `core/emotes.js` (`Emotes`: the wheels, the moves and
`onEmote` for reactions).

- On the shared island, press A on any device to join (up to 6 players). With profiles in this
  browser a small card asks **Who are you?** next to the others: a profile (each profile only once at a
  time; taken ones are marked *playing*) or **Guest**; A picks, B goes back. Profiles bring their name,
  hat and color (if nobody has that color yet, else a free one); guests get a free color. Without any
  profiles, A joins as a guest right away. Color pots, swap pads and the hat stand work for everyone and
  last for the visit (a profile's own look is kept on its island). Press C for the menu: **Keep
  playing**, **Story** or **Home** (the ferry home, below). Y (G on a keyboard) opens your own emote
  wheel (see Emotes above); here Y does not join or pick (A does).

**Paint Pilots** (side-view biplane dogfight, inspired by Triplane Turmoil and Luftrausers). Vote
on Free for all, Teams, or Sky Patrol (co-op).
The stick points the nose, A boosts, B fires paint pellets and C does a barrel roll that dodges
paint. Climb too steeply or too slowly and you stall: the engine sputters and the nose drops until
you pick up speed again. Three paint hits and you parachute down in confetti and are back in the air
3 seconds later; crashing is just a puff. Land gently on the runway to wash the paint off.
`src/scenes/dogfight/patrol.js` holds three places (the airfield, the windy peaks with solid rocks and columns of rising wind, and the stormy
night, where a cloud crackles before lightning strikes below it and stops an engine), presents under balloons (shoot the balloon, then fly through
the present: triple paint, big blobs, a shield, or a wash), and **Sky Patrol**: defend the airfield, bring the mail balloon across the peaks, and
pop the King Blimp, who cannot be hurt while his guard balloons fly. The team shares a few spare planes in each part; the ones left at the end
decide the stars. The other modes get a new place each match. `src/core/travel.js` is the card between parts (also used by the Food Tour).

**Laser Ducks** (classic Duck Hunt with laser guns; on both islands). Vote Game A (one duck), Game B
(two ducks) or Clay Shooting, and with 2+ players Team or Versus. Every player has a crosshair in
their color (stick, with a little aim assist) and fires a laser with A; on a computer the mouse aims
and clicks for player 1, like a light gun. Three shots per flight, ten ducks per round, and each round
needs a rising number of hits (4, 5, 6, 7, 8 and 8; 9 on a faster hunt). The first three rounds also climb in speed (0.7, 0.9, 1.1 of
the ducks' own pace, then 1.3 and up as before), and a near miss says whether the shot went behind the duck or too far ahead. A round that falls short is flown again; the third time the hunt is over. The dog fetches
what you hit and laughs when everyone misses. The best score is saved (per profile on the solo island).
Every round has its own sky (day, sunset, night, mist, blossom, snow). Hits without a miss build a streak (points x2, x3, x4).
The white pigeon carries the mail and must not be shot; gift balloons give a wide beam, sleepy ducks, or a fourth shot; the golden
goose turns a miss into a hit. After every third round **Baron Quack** arrives in his balloon basket: pop the balloons, shoot his
pies down before they reach the screen, then hit the Baron himself (`duckhunt/more.js`).
A hunt is six rounds and then a **last act** (`duckhunt/finale.js`): the Baron's airship has all the eggs, on ropes that are wound in
at different paces. The dog runs to where you aim, so shoot an egg loose when he is below it, and keep the pies off him (cream
stops him). Last the Baron flees with the golden egg. Two eggs may be lost, the third loses the hunt. Only a won hunt pays stars
(3, one more with every egg home, one more on a faster hunt); after a win "Again" is that faster hunt, with skies and rounds from there on.
Simulated players, Game A, 6 to 8 hunts each. The mouse: practised won 8 of 8, a newcomer got to round 2.6 on average (1.1 when round one
asked for 6 of 10 at full pace). The keys: practised got to round 4.3 without aim help (2.3 before), won 4 of 6 with a little and 6 of 6
with a lot; a newcomer stayed in round 1, and got to 1.5 and 2.7 with a little and a lot. Only a very quick player wins with the keys and
no help (6 of 6, measured before the first rounds were changed).

**The Secret of Pudding Island** (solo island; a Monkey Island-style point-and-click adventure in
three scenes). Pip, a small bean with a wooden spoon and a lot of confidence, wants to be a pirate.
Scene 1, The Dock: a seagull for a hat and pet, and Tickle Fencing against Harbor Master Grumbleton.
Scene 2, All Hands on Deck: raise the half-sunk ship, find a sail and recruit a crew, in any order;
lose to Granny Grumbleton, learn her comebacks from her giggly pupil, then beat her.
Scene 3, The Back: a ship that only sails sideways goes round, so it lands on the back of the same island,
and something in there rumbles. A captain who cannot stop laughing sits in front of the way in, Granny's scarf
hangs over the edge, and behind a door that says KNOCK the secret finally comes out. The last Tickle Fencing
duel can be lost: its four comebacks are things people on the beach tell you, or that you can see for yourself.
Finishing the whole story sends a small Big Pudding to the trophy shelf. Move the pointer
with the stick (or the mouse): A does the obvious thing (talk, take, use, walk), B looks, and C opens
the inventory to use an item on something. Dialog choices, speech bubbles read aloud, progress saved
per profile; the title card offers Continue or New game. Rooms, characters, items and dialog are data
in `scenes/adventure/` (`scene2.js`, `scene3.js`), so more islands can be added without changing the engine.
`tests/games/pudding.test.mjs` plays the whole story from the dock to The End (player in `puddingbot.mjs`), and
tries every verb and item on everything in scene 3.

**Lighthouse Caves** (solo island; a top-down Zelda-style adventure with metroidvania structure, the
whole first act). The old keeper's lighthouse went dark and its three lamp crystals were taken into
the caves. Explore the island (13 screens, a village with a shop, caves and side quests), then the
Lantern Cellar (Lantern), the Tidepool Grotto (Grapple Rope), the Old Well (Strong Gloves) and the
Stormcliff Ruins (Wind Bow, with fire arrows through lit torches), plus Bombs and Swim Fins from the
island. Each dungeon has keys, a map, a compass, a big key, a mini-boss and a boss with telegraphed
phases; the finale is a fight against the Gloom at the top of the lighthouse, then an ending and
credits, and the island stays open: 12 heart pieces and 10 golden shells to find. Stick to walk, A
sword (hold for a spin), B talk/lift/throw/open, C use the item (hold C for the item and map screen,
with "restart room"). Beacon stones save; fainting puts you back at the last beacon stone, hearts full, items kept.
On the run, with nothing to talk to or lift, B is a roll that slips through any hit; the third quick swing is a lunge (double);
pebbles met by the sword fly back at whoever spat them. **Runa's Ring** (a cave on North Cove) has three trials of enemy waves,
then an endless one with a record. From the second trial on there are four pots by the walls in every wave: a thrown pot goes past a
shield, turns a beetle over and pops a wisp, so the sword is all you need to bring; and a cleared wave gives a heart back. Losing
costs nothing, and Runa says in which wave, who took the last heart and how to meet them. The third trial's prize is the Bright
Blade (with full hearts, every swing sends out a light). Outdoors you see the neighbouring screens and the open sea (`lighthouse/more.js`).
Progress is saved per profile (part-1 saves carry over).

**Bean Brigade** (solo island; an Into the Breach-style tactics game, the mech garage on the east hill).
Three toy bean mechs keep island villages safe from big goofy bug-grumbles on an 8x8 board. The bugs
move first and show exactly what they will hit next turn (red marks and arrows); your turn comes
before their attacks, so push them off their mark, into water (they sink), into each other (bonk!),
block a spitter's goo, smoke them, or stand on a dirt mound to stop a new bug from coming up. Every
weapon shows a full preview first: damage, push arrows, what pops and where the bugs will attack
afterwards. Houses that get hit cost grid power, shared over the whole campaign. Pick Easy (every
bug plan shown, unlimited move undo, one rewind per battle, +2 grid power for every battle won, a lost
battle is just tried again) or Hard (one undo per turn, no rewind, +1 grid power for every battle won,
an empty grid restarts the campaign); on both, clearing an island gives +2 grid power and a battery
kept safe gives +1. Then pick a squad: the Bonk Squad (punch, cannon, mortar), the Twisty
Squad (hook, swap, laser; the Grabby Mech has 4 hearts and the Switcheroo Mech's first upgrade swaps
3 tiles away), the Bubble Squad (bubble shields, smoke dash, boulders) or, once a whole campaign has been
won, the Weather Squad (a wind that blows a whole line away, a snow lob that freezes a bug so it skips its
attack and turns water to ice, and lightning that jumps along everyone standing side by side). Clover Isle, Sandy Isle, Frosty Isle and
Toy Works have 3 or 4 battles each (sand makes smoke, ice cracks into water, forests burn, and conveyor
belts carry whoever stands on them one tile along after the bugs' attacks), then the Grumble Queen waits at the
Grumble Hive. Eight bug types: beetles, goo spitters, diggers, fire flies, boom bugs, shell snails (every
hit does 1 less, but bonks, water, and fire count in full), knitting spiders (a mech next to one is tied up and
can not walk, only act) and the queen. Every island has its own big things standing around the board
(`breach/decor.js`). `tests/games/breach.test.mjs` lets the helper bean win every battle with every squad.
Stars from battles and bonus objectives buy upgrades between islands (+hearts, +steps, better
weapons). Before every battle except the first (First Day keeps fixed tiles) comes a deploy step:
the bugs already show their first attacks and the spawn mounds are out, and you land each mech on a
glowing tile of the map's landing zone (6-8 tiles; stick moves the cursor, A lands the next mech or
picks a landed one up again, B takes the last one back, then A on Start! or hold C). The suggested
tiles are the old fixed ones (a retry suggests last time's), so A three times and Start! always
works. Stick moves the cursor, A picks, walks, aims and confirms, B goes back or undoes a move,
tap C for the battle menu (rewind, a helper-bean hint, tips), hold C to end the turn. The first
battle has a short read-aloud tutorial ([C] on its first tip: "I know how to play"), and the first deploy
step is explained aloud once. Progress
is saved per profile between battles: leaving in the middle of a battle (pause menu, End game)
starts that same battle again next time, with the grid power you had before it.

**Pillow Keep Solo** (solo island; a single-player Diablo-like, the keep tower on the west bank). Pick
a hero, each with its own save: the **Pillow Knight** (melee, lots of health; main stat Strength), the
**Feather Archer** (arrows from afar; Dexterity) or the **Bubble Wizard** (bubbles that trap, spells,
lots of mana; Magic). It plays with mouse and keyboard like Diablo (the gamepad still works). On the
first floors the controls come one at a time, each when it is useful, for the input in use (skippable; see
*Onboarding (tutorials)*):

Each act has its own look (patchwork walls, hedges, foam, clouds), its own trap (a circle on the floor first;
it hurts grumbles too, so lure them in), and its own grumble: the *Balloon Grumble* pops and takes its friends
along, the *Nurse Grumble* mends the others, the *Soap Skater* bounces off the walls, and the *Dreamer* hides
between two echoes (the real one has the star). Floors can hold two **wishing stones** (stand on one for 45
seconds of its blessing; the other goes out), **jars** to smash, a **coin thief** to corner, a **grumpy chest**
(three waves, then treasure), and a **secret closet** behind a cracked, glittering wall (bonk it three times).
The first floor stays plain. Code: `src/scenes/keepsolo/more.js`; test: `tests/games/keepmore.test.mjs`.

| Mouse and keyboard | |
|---|---|
| Left click the floor (hold to keep walking) | walk there, on a path around walls |
| Left click a grumble, nest or boss (hold to keep going) | walk up and attack it; held, it stays your target even when the pointer slides off it (the whole grumble and a little around it is clickable) |
| Left click an item name, chest, locked door, portal, person or shop | walk there and use it |
| Shift + left click | attack in place toward the pointer (at the grumble under it) |
| Right click | the skill on the right button, cast at the pointer (at the grumble under it; shots lead a walking grumble) |
| 1 2 3 4 | the four hotbar skills, cast at the pointer |
| Walking with the keys and clicking a grumble | it stays your target: the attack comes as soon as it is in reach |
| 5 6 7 8 | drink / read from the belt column (a belt worn gives a second row) |
| Alt (hold) | names of everything on the floor (rare and better always show) |
| I / C / T | bag / hero page (stat points) / skill tree; Esc closes |
| Mouse wheel | zoom out a little (never closer than the normal view) |
| The keyboard player's own keys (WASD, Space, E, Q) | still walk, attack, class move and skill like the gamepad; with the mouse in use, Space attacks toward the grumble under the pointer |

| Gamepad | |
|---|---|
| Stick | walk (aim help on attacks) |
| A | attack (talk and use in town) |
| Y (town) | the emote wheel (G on a keyboard; see Controls, Emotes): the townsfolk nearby join in. In the keep, panels and menus Y is A as before |
| B | the class move: block (hold), dodge roll, bubble hop |
| tap C / hold C | the skill on C (picks up gear you stand on) / menu: skills (choosing one puts it on C and the right button), potions, Town Portal, bag, hero page, skill tree |
| In panels | the stick moves a hand pointer, A clicks, C right-clicks, B closes |

The HUD has a red health orb and a blue mana orb with the belt, the mouse buttons and keys 1-4
between them, and badges for unspent points. Skills cost mana (it comes back slowly; blue potions
refill it) and big ones have a short recharge. Every level gives 5 stat points (Strength, Dexterity,
Magic, Vitality: +1% damage per point of the main stat, +2 health per Vitality, mana from Magic,
attack speed from Dexterity, armor from Strength) and a skill point; each class has a tree of ten
skills with ranks 1-5 (Knight: Cushion Block, Big Bonk, Pillow Spin, Pillow Rush, Thick Stuffing,
Feather Quake, Pillow Leap, Pillow Power, Brave Cheer, Pillow Avalanche; Archer: Dodge Roll, Snooze
Arrow, Feather Fan, Big Arrow, Sharp Eye, Feather Rain, Feather Trap, Light Feet, Owl Friend, Star
Arrow; Wizard: Bubble Hop, Soap Bolt, Bubble Ring, Bubble Bomb, Deep Thoughts, Snooze Cloud, Bubble
Shield, Soapy Power, Bubble Storm, Big Splash). Gear can need stats ("Needs 25 Strength", red when not
met). The bag is a Diablo grid (10x4; charms and potions 1x1, helmets, gloves, boots and orbs 2x2,
belts 2x1, armor, bows, quivers, big pillows, staves and big shields 2x3, pillows and wands 1x3):
drag and drop or click to pick up and put down (swapping with the item under it), right click to
wear or drink, Ctrl+click to the stash or to sell at a shop, and a tooltip that compares with what you
wear (green ▲ = better). Gold is just a number (walk over coins). Magic and better items drop
unidentified: Old Snorewell the sage identifies them for coins (and resets stat and skill points for
coins), or read an Identify scroll and click the item. Town Portal scrolls (Auntie Fizz sells them,
grumbles and chests drop them) open the portal home and back to the same spot.

Pillowby has Bolster's forge (upgrade gear up to +5 with coins and fluff, salvage into fluff), Auntie
Fizz's shop (red and blue potions, scrolls, a potion belt, mystery boxes; sell here), the 14x10 stash
shared by the profile's three heroes, the quest board, the sage and four more townsfolk with jokes;
everything they say is read aloud. The gate leads to any floor reached: four acts of three random
floors (Pillow Fort Cellars, Feather Forest, Bubble Bath Grotto, the Dream Keep) ending in Big Teddy,
Honk the Goose, Captain Quack and the Sleepy Sheep (every boss attack is painted on the floor first),
then the endless Deep Keep. Dungeons are dark with a warm light circle around the hero (bigger with
"+light radius" gear and next to torches); town stays bright. Champion packs (blue names, shared
modifiers, a sure item from the last one), unique grumbles (gold names, followers, 1-2 better items)
and twelve hand-made named uniques (three per act, such as Sir Snorts-a-Lot and Admiral Rubberducky)
have modifiers: fast, extra tough, jelly trail, bubble shield, blinking, sleepy aura, splitter. Gear is
rarer than in co-op (about 3-4 items per floor: most drops are coins, potions and scrolls). Beating the
Sleepy Sheep opens **Nightmare**, and on Nightmare **Hell**: all four acts again (and their own Deep
Keep) with stronger grumbles, more modifiers and higher item levels (marked ☾ and ✹). At zero health
you faint and wake up in town; your bag (not what you wear, not the belt, never the stash) waits where
you fainted until you walk over it, and only the newest dropped bag is kept. Old saves load into the
new bag (what does not fit goes to the stash, then a lost-and-found chest in town) with their points
to spend. Progress is saved per profile.

**Story** (the co-op campaign): the big book on the meadow south-west of the playground on the shared
island (or Story in the C menu); leaving the Story returns to the shared island at the book.
- On the island: tap B next to a ball to pick it up; hold B and let go to throw (longer hold, further throw). Hold B when you are not carrying anything to leave.
- In a game, `Esc` (or Start on a gamepad) opens the menu: Resume, Retry (same game, same Sky Hop level, with a quick title and countdown), Help me play or End game (back to the island). Pick with A (on a keyboard also E); a gamepad's B, `Esc` or Start closes it. On both islands too `Esc` and Start open the menu (help is in it), and `Esc` closes a panel you opened.
  **Start always pauses** (`main.js`): every game, and on your own island anything that runs on its own (an activity
  or mini-game, a puzzle lock, a panel, a hop trail's run) and the dive freeze under a short pause menu (Resume,
  Help me play, characters); out walking the island Start and `Esc` open the island's menu instead (a hop trail's clock
  waits there too), and in the bag, a shop, the journal and the like `Esc` is one step back (`ESC_BACK`, `island.js`). In the dive `Esc` and Start pause, [C] goes up early. `M` toggles sound (on your own island `M` is the map; Sound is in its menu).
- `N` switches between English and Norwegian (bokmål), or jump on the flag on the island. The choice is saved.
- Jump on the green book button to show or hide the learning games (`G` opens the emote wheel here now).

### Help me play (accessibility)

The game teaches children to play games: accessible, not necessarily easy. The assists widen access and
leave the challenge alone; they are separate from any game's difficulty. All are off by default, except
the snowball fight's aim help, which starts at "a little" (its old built-in help) until a profile picks a level.

- **Where:** "Help me play" in every game's pause menu, in your own island's menu and in the shared
  island's menu (Esc / Start). Stick up/down picks a row, left/right or OK changes it, Back (Esc / B) closes it.
  Every row is read aloud with what it does.
- **Whose settings:** saved per profile (`profile.assist`, the same in every game; old profiles get the
  defaults). Guests, the start screen and the shared island use the device default ("Everyone (guests)",
  editable from the shared island's menu; its first row switches between the device default and every
  profile playing). Per player: forgiving timing, aim help, hold to toggle, buttons. For the whole screen
  (one shared screen): game speed, text size, outlines and reduce flashing and shake, which on the shared
  island take the most help anyone playing asked for (the slowest speed, the biggest text, calm if anyone
  asked).
- **Game speed:** 100 / 90 / 75 / 60 / 50 %. Slows every game's time and the island's activities (hop trail
  runs, fishing, the island mini-games, sledding), not menus, banners, music or voices.
- **Forgiving timing:** later jumps after an edge and earlier presses before landing (Sky Hop, the island),
  wider green zones (fishing, skipping stones) and a longer bite, more time to answer (Mattejakt,
  Bokstavballonger, the learning rounds, the quiz, Spot the Difference, votes), longer floor warnings
  (Pillow Keep and Pillow Keep Solo) and slime wind-ups (Lighthouse Caves).
- **Aim help:** off / a little / a lot. The snowball fight's auto-aim (off: face the target, it finds the
  distance; a little: the old help, its default for profiles that never picked a level, and for guests; a
  lot: wide and tight; a level picked on purpose is kept, and so is a little / a lot saved before), Laser Ducks (crosshair pull and hit size),
  Spacefall (aim snap, curving missiles), Paint Pilots (pellets bend), Pillow Keep (both) and Lighthouse
  Caves (shots curve toward enemies, never toward switches).
- **Hold to toggle:** a held button becomes tap on, tap off where a game marks it as a hold (Space Race
  boost and slide, Spacefall thrust, Hockey charge, Rooftop Rush swing, Grumble Guides fast-forward, Kitchen
  chopping, Golf power and fine aim, Splash throws, Party Mix digging and paint by numbers, Portal Pals'
  reset: hold C, or both portal buttons as before). Where a button is both tapped and held, the taps stay
  and a quick double tap holds it, the next tap lets go: Snowball Fort's scoop, Castle (versus and campaign:
  big slash, bow, take down, shield), Lighthouse Caves' spin attack and item screen / map, the shared
  island's "hold B to leave", decorating's "hold A: next thing", the Story map's back and leave, the frost
  boss's snowball, Pillow Keep Solo's block and menu. A chip under the top bar says who holds what (and, for
  a while after a game starts, how to double tap). Bean Brigade's "hold C to end the turn" is also in its
  battle menu (tap C).
- **Buttons:** remap the three buttons per keyboard scheme (keys other schemes, the stick and the game's
  shortcuts M, N, V, B, G, F, Tab, 1-9, Esc stay free; picking another of your keys swaps them) and the pad
  buttons (A, B, X, Y, LB, RB swap with each other). Every on-screen [A] / [B] / [C] / [OK] follows, and so
  does the emote button ([EMOTE]: Y moved to LB opens the wheel with LB, and the hints say LB).
- **Reduce flashing and shake:** beans that cannot be hit glow softly instead of blinking at 5-10 Hz (Sky
  Hop, Bonk Brawl, Bubble Buddies, Snowball Fort, Castle versus and campaign, Cave, Pillow Keep and Pillow
  Keep Solo, Lighthouse Caves, the Story bosses); every other fast blink slows to a pulse under 3 Hz
  (Spacefall and Paint Pilots ships, grumbles, warnings, fuses, burning-out torches, Laser Ducks' sky and
  zaps, Party Mix boats and trails, Kart's item roll); no camera shake (Snowball Fort, Hockey, Football,
  Bonk Brawl, Castle versus and campaign, Spacefall, Lighthouse Caves), and Lighthouse Caves' white screen
  flash is a third as strong. Helpers: `blinkOn`, `invulnBlink`, `shakeScale` in `core/assist.js`.
- **Symbols for players and teams:** every player colour has its own shape (Coral ●, Sunny ▲, Mint ■,
  Sky ◆, Grape ★, Tangerine ✚) and the teams theirs (Sun ☀, Sea ≈), always shown next to the colour: the
  player chips, results, name tags (the island, Snowball Fort, Castle, Paint Pilots, Laser Ducks, Hide &
  Seek, Pillow Keep, Bonk Brawl), Paint Party's score bars, the team picker, votes and pickers, and the
  team scoreboards (`symbolOf()` / `symHtml()` in `core/palette.js`).
- **Text size:** normal / big / huge for every overlay, label and panel. **Strong outlines:** thick dark
  outlines on enemies and targets (grumbles everywhere, ducks, aliens), white ones on players, and menus
  mark the picked item with an arrow and a dashed ring as well as colour.
- **Offers:** after a few tries at the same part (`struggle()` in `core/assist.js`) the game gently offers
  the matching help on a small card, read aloud: 3 tries: forgiving timing (falls, missed windows) or aim
  help (missed throws and shots); 5 tries: a slower game (75 %); 7 tries: skip this part (where the game
  can). At least 2 tries between offers, each offer once per game visit; level games that take long to try
  ask sooner (Grumble Guides and the Golden Bean campaign: speed after 2 lost tries, skip after 3; Bean
  Brigade Easy: skip after 3). "Yes please" turns it on for that player's profile (or the device default),
  "No thanks" closes the card, "Don't ask again" is saved; "Offer help" in the page turns it all off (and
  on again resets every "don't ask").
- **Skip a hard part:** Sky Hop levels, Grumble Guides levels, the Golden Bean campaign's levels and Bean
  Brigade Easy battles (not the Queen) can be skipped from the offer: marked as skipped (↷ on the level
  picker or the map, `progress.skipped`), the next one opens, and the skipped one stays playable.
  Story games skip with a short "solved" moment, and whatever gates the story is still given:
  Lighthouse Caves puzzle and boss rooms (tries: faints, "Restart room", torches burning out; you are back
  at the door and watch it solve itself or the boss give up, with its doors, chest, heart and lamp crystal;
  "Restart room" plays it again), the Story's Grumble King fights (a fight that runs out of time is a try;
  the second offers speed, the third a skip: he gives up, one star, ↷ on the map until beaten), Pillow
  Keep Solo's act bosses (a faint at the boss is a try; you wake up and the boss gives up with all its
  loot; the act counts as cleared) and The Secret of Pudding Island (things used where they do nothing and
  wrong comebacks are tries: Pip has a brilliant idea and does the right thing himself, a needed item turns
  up in his pocket, or the duel opponent giggles until she gives up; a New game plays them again).
- **Checkpoints and instant retry:** Sky Hop levels have three checkpoint posts (a fall never floats you
  back behind the last one); on a hop trail every top you reach is a checkpoint (land off the trail any way
  and you pop back on the last top); Lighthouse Caves wakes you at the last beacon stone (the menu's
  "restart room" tries the room again from its door).
- The audit against the Game Accessibility Guidelines and the Xbox Accessibility Guidelines, with its
  findings for the owner: `ACCESSIBILITY.md`.
- **Tutorials and tips:** the row in Help me play (per profile like the rest; guests and the shared island:
  the device default). On: each game's tutorial shows the first time; off: every tutorial and first-time tip
  is skipped; turning it on again brings back every tutorial that was done or skipped. Every tutorial is
  skippable and never forced: its first card ("Show me how" / "I know how to play", read aloud) or the pause
  menu's **Skip the tutorial** while one runs. On the card every player who still needs the tutorial votes
  with their own buttons (a mark with their colour and symbol); it closes when everyone has voted, or after
  30 s (no vote counts as "Show me how"). If anyone wants it, it plays, with the steps only for those who
  chose "Show me how"; the others are marked skipped (a guest's choice marks the device default only when no
  guest wants it). Done or skipped, it
  is not shown again to that profile (`profile.assist.tutorials`, `tutSeen`, `tutSkipped`; old saves get
  "on, nothing seen"). Skipping never holds anything back. See *Onboarding* below for the list.
- **Genres, skills and onboarding:** the genre passport's table of every game's genre, skills and trials is
  [GENRES.md](GENRES.md); an audit of every game's first minutes against "teach one action at a time before
  combining them" is [ONBOARDING.md](ONBOARDING.md) (with what has been fixed since).

### Onboarding (tutorials)

One action at a time, a short moment to try it, then the next (`core/tutorial.js`). Prompts use the button
tokens, so they name what each player presses (their device, their remapping) and are read aloud.

- **Sky Hop level 1 (Sunny Meadow)** teaches one thing per stretch: a low block and a small gap (jump), a
  wall 4 tiles high that only a double jump climbs, a 6-high wall with the spring alone (hold [A] while
  bouncing, or jump again in the air), one grumble in a little pen (stomp it or hop over), pits, then a pit,
  a double-jump wall and a grumble together, and clouds last. No moving platforms or crumbly blocks in level
  1. A sign names each new thing (shown as you come near, read aloud once). Same checkpoints; each later level
  has a sign for its new thing (blocks and the ground pound, wind, wall jumps). Skipped: no signs. Done when someone reaches the flag.
- **Crystal Caves:** the card names the goal; each player then gets one prompt above their bean: jump, throw
  a rope (free), climb it, a pop bomb (free), then the hearts. Each moves on when that player does it (a
  wrong button does not count), with a short "Nice!".
- **Pillow Keep:** after the class picker, each player's class buttons one at a time: [A] (swing, dart,
  bubble, note), [B] (the special), then [C] (chests, doors, waking friends).
- **Pillow Keep Solo:** from the first floor (per profile), one control at a time in a box above the HUD,
  each when it is useful: attack when a grumble is near, your move ([B]; the knight holds it to block) when a
  charger or a thrower is near, a red potion when health first drops to half, picking up when an item first
  drops, your skill when one is first ready. The text is for the input in use: gamepad or keys (hold [C] for
  potions and skills, tap [C] picks up) or the mouse once it is used (click, 1 or [B], key 5, I). A step whose
  moment does not come waits for a later floor or visit (remembered per profile); shown for 20 s without being
  used, it counts as shown.
- **Skipping, everywhere:** the solo island's farming steps (Aunt Hazel asks after her welcome; the menu has
  "Skip the farming steps"; skipping goes straight to step 8, which the story, Pip's camera and decorating
  wait for; the Zip-Zap, the seeds and her radish job are given as before), Sky Hop level 1, Crystal Caves,
  Pillow Keep, Pillow Keep Solo, Bean Brigade's first-battle tips ([C] "I know how to play" on the first tip;
  the deploy explanation in the next battle goes too), Lighthouse Caves' welcome (the keeper only says where
  the sword is, then is off to the lighthouse), Pudding Island's hello (Pip is already on the dock) and
  Læringsmiks' how-to cards (quick: shown a few seconds, nobody has to press). First-time tips follow the
  Tutorials and tips row: Grumble Guides' level tips, Spacefall's ship tips, Snowball Fort's tips, Paint
  Pilots' stall tip and Rooftop Rush's signs. The farming steps and Bean Brigade's tips are once per save:
  turning tutorials on again does not replay them (Bean Brigade's battle menu has "Tips").

### Graphics

Four looks that can each be switched on, on the solo island first (the other scenes draw as before). The owner's
choice after the trial (`DEFAULT_LOOK` in `src/core/gfx.js`): glow and colour, living world, and softer light are on
for a new device; the miniature look is an option, off until chosen:

- **Glow and colour**: lamps, lanterns, lit windows, the lighthouse lamp and beam, arcade screens and fireflies
  glow softly at night (the magic ball always), and a gentle colour grade follows the hour (warm morning, neutral
  day, golden evening, cool blue night) and the season. Only marked glowing things bloom, never a bright wall.
- **Living world**: trees, bushes and grass sway in the wind (more on rainy days and after a storm), foam along the
  shore and a few slow glints on the sea, fireflies glow on and off. The seasons' own petals, leaves and snow stay
  as they are: nothing is added.
- **Softer light**: softer shadow edges, a faint rim of light on the beans and villagers, and a soft dark patch
  under trees, bushes, rocks, houses, lamps, the bean and the villagers, so things stand on the ground.
- **Miniature look**: tilt-shift, the top and bottom of the screen a little blurred and the band around the bean
  sharp. Off in menus, panels and dialogs, in the Game Hall and the cottage, and with Strong outlines.

Switches: Help me play > **Graphics…** (this device's choice: Simple graphics turns every look off), or the
address (never saved): `?gfx=glow,life,light,mini` (any of them), `?gfx=all`, `?gfx=none`. A device that starts
with looks on from the defaults and runs slowly in its first seconds on the island steps down to simple graphics
by itself (once, with a toast). The tests pin the default look by address (`tests/lively/helper.mjs`; `GFX=none`
for simple graphics), so the step-down never changes a test. Reduce flashing stops the glow's slow breath and the fireflies' twinkle; name tags,
the HUD and every panel are page text and never blurred or tinted. `node tests/graphics/compare.mjs` takes the
before/after screenshots (tests/graphics/LOG.md has what each look does and costs).

### Colors

Walk into (or jump into) a paint pot near the plaza to take that color, if nobody has it.
To trade colors with someone, each of you stands on one of the two swap pads and both tap B.

Chromium-based browsers report at most 4 gamepads, so 5–6 players need at least one
keyboard scheme. Two keyboard players fit comfortably on one keyboard. The schemes use
different keys, so a second USB keyboard spreads players out. Some keyboards drop key
presses when many keys are held at once (ghosting).

## The games

**Island hub** (the shared island). The game pads sit in a ring along the shore, each with a floating 3D icon
of its game. A game starts when at least half the players stand on its pad. Two more pads stand
off the ring: the **Story** (a golden book pad on the meadow) and the **Ferry home** on the south
beach, with the Party Pier ferry waiting at its dock: it takes player 1 (who joined first) home to
their own island, landing at the Party Pier, or back to the player picker when player 1 is a guest.
Arriving by ferry, you appear just up the beach from it. The middle of the island is a playground:

- four throwable balls, a basketball hoop (baskets are counted and saved) and a bowling lane
  with six pins (knock them all down within 3 seconds for a strike);
- a trampoline, a bouncy mushroom, a stump staircase and two swings (walk onto a seat to
  ride, A to let go and fly);
- a kickable beach ball and 16 stars to hunt. Each island star can be collected once; collected
  stars are saved and never come back (more stars come from finishing games).

**Together on the shared island** (`src/scenes/hub/`, never on the solo island). What the group does with each other:

- **Towers and lifting** (`together.js`): land on a friend's head and you ride along; the one below jumps and tosses
  everybody up. Tap B by a friend to lift them, let go of B to throw. The one held is always free to jump out. A throw
  toward the trampoline or another head finds it. The tallest tower is saved.
- **Answered emotes**: do the same emote as a friend within five seconds and they become one thing: a high five, a hug,
  a ring dance (more can join), a giggle fit.
- **Our place** (`place.js`, `core/place.js`, saved as `progress.place`): a game *won* by two or more gives one crate of
  materials (`finish({ won })`; Story chapters need two stars). It waits north of the plaza. Two carry it at full speed, one alone is slow.
  Where it is set down decides what is built, and then everybody hammers (B). Nothing is lost and nothing has a deadline.
  - **Campfire** (`fire.js`, 1 crate): when all the players sit, evening falls and the fire tells what the group has
    really done (from the saved log). Marshmallows: hold B, golden for a moment, then burnt; B toward a friend gives it.
  - **Stage** (`stage.js`, 2 crates): six instruments, the stick picks the note, every note fits. Two or more playing fill
    the meadow with listeners; hammering away does not.
  - **Treehouse** (`treehouse.js`, 3 crates): a friend winds the lift up; water balloons, and a rope slide to the trampoline.
  - **Bridge** (`cannon.js`, 3 crates): to an islet with a cannon. One sits in it, one aims; the flyer steers a little.
  When all four stand, a crate is a party crate: fireworks. `tests/games/together.test.mjs`.

**Post between the children** (`core/post.js`, `solo/post.js`). With two or more profiles on the device, an empty mailbox
on the solo island offers to write a letter: who, up to three ready-made lines (no typing; some carry true news from the
island), and maybe one thing in the envelope: up to five of something from the bag, a photo, or a challenge (a Game Hall
high score the other has not beaten). It is written into the other profile's save under `progress.post` only, and lands in
their mailbox the next time they are home. An open challenge stands in the task list; beating it sends word back by itself.
At most five unopened letters from one child; the last twelve read letters are kept. `tests/island/post.test.mjs`.

**Your part in the villagers' conversations** (`solo/smalltalk.js`, texts `solo/strings18.js`, saved as `island.talk`). They
ask about you (ten questions, each once, at most one every other day), remember the answer, and come back to it days
later. They ask for your news: true things only (a game won or a place built on the shared island, a letter, a new fish, a
high score, a big harvest, a trophy); each cares about their own things, and the day after somebody else has heard it,
grown if Grumbleton passed it on. Every third day one of the overheard conversations is a disagreement that stops and waits for
your word; walking by costs nothing, and no answer is wrong. `tests/lively/smalltalk.test.mjs`.

The settings corner south of the plaza has the paint pots, the color swap pads, the hat
stand, the learning-games button and the language flag. Stars (from the island and from
finishing games) unlock hats: party hat, flower, bunny ears, propeller cap, top hat and
crown. Stand by the hat stand and press B to try on the next unlocked hat (bumping into it also
changes hat once).

**Votes before a game.** Several games start with a quick vote: everyone moves to an option
with the stick and taps jump. Most votes wins; a tie, or a winning "Random", picks at random.
Space Race and Kart Party vote on laps (1, 2, 3 or 5), Mega Ball, Ice Hockey and Snowball Fort
on match length (1:30, 2:30 or 4:00), Party Mix on rounds (3, 5 or 7) and Bean Golf on the course.
Retry from the pause menu keeps the choice.

**Bubble Buddies** (co-op arena, Bubble Bobble style). Blow bubbles (B) to trap the
grumbles, then pop the bubbles for fruit. Jump on empty bubbles to bounce higher. Popping
trapped bubbles near each other sets off a chain. If a grumble touches you, you float in
a bubble for a moment. Mash buttons to escape, or a friend can touch you to free you.
The gaps in the floor wrap you to the top. Free play is the **Bubble Tower** (`src/scenes/bubble/tower.js`): eight floors in
four rooms (the Candy Kitchen, the Treehouse, the slippery Ice Cellar, and the Starry Roof). New grumbles come along the way: hoppers
crouch before they leap, flyers bounce off the walls, chargers shake before they rush, and pot heads need two bubbles. Magic bubbles
(bolt, flood, starburst) drift in, and popping several grumbles at once drops a treat (long bubbles, quick bubbles, fast shoes) that
lasts until you are hit. The team shares hearts: a friend who frees you before your bubble bursts saves the heart. Dawdle, and
the grumbles get angry and a storm cloud hunts you. On the roof you fill the Grumble King with bubbles and pop him three times. After a
loss you can start from the last room you reached. The story stage keeps its 3 plain waves, where slow waves fall asleep. Tests:
`tests/games/bubbletower.test.mjs`.

**Sky Hop** (co-op platformer, 6 levels). Sunny Meadow, Candy Clouds, Autumn Woods,
Sunset Castle, Starlight Cliffs, and Thunder Run, picked from a level select (finish one to unlock the next). Double jump,
springy mushrooms, moving platforms, lifts, crumbling blocks and clouds you can jump up
through (down + A drops through). Stand on friends' heads. If you fall or get left behind,
you float back to the group in a bubble (never behind the last of the level's three checkpoint posts). Bump into a grumble and you are only pushed back;
stomp it for gems. Once someone reaches the flag, everyone else has 12 seconds. After a
level: A for the next level, B for the island. Level 1 teaches one new thing at a time with signs (see
*Onboarding (tutorials)*); moving platforms, lifts and crumbling blocks start in level 2.
Moves: double jump, **wall jump** (each wall once until you touch the ground or the wall across), and **ground pound** (down in the
air; breaks brick blocks, knocks out what stands beside you). Winds carry you up; there are winged, hopping, and spiky grumbles.
In Thunder Run a storm, Stormhead, chases you to his nest and turns to fight there (he waits while you float back in a bubble, and gives you a head start). Every level has three medals: all the big stars,
nine of ten gems, and no falls. Files: `skyhop/moves.js` (movement rules, also used by the search in `tests/games/skyhop.test.mjs`
that proves each level can be finished), `skyhop/more.js`, `skyhop/storm.js`.

**Paint Party** (free-for-all). Walk to paint the floor. A dashes (and shoves),
B lobs a paint bomb. Grab the golden paint can for a Mega Brush. Most floor wins. Grumble painters smear grey mud over the floor (yours too), and mud has to be painted over again. Dash into a grumble or hit it with a paint bomb to make it dizzy and drop its brush. There are more grumbles with more players, and more join during the match.
Free play is the **Paint Cup** (`src/scenes/paint/cup.js`): three rounds of 45 seconds, added up, with rival painters in the empty places
(two when you are alone) who get better each round. Paint a closed loop and everything inside it becomes yours, rival paint and mud
included. The floors: the Bumper Garden, the Conveyor Hall (belts that carry you, fountains that spray your colour), and the
slippery Ice Rink, where a broom sweeps the paint away. Pickups: the Mega Brush, the Turbo Roller, and the Paint Cloud. The story stage
keeps its one minute on the first floor. Tests: `tests/games/paintcup.test.mjs`.

**Spacefall** (TowerFall-style arena shooter with tiny spaceships; it replaces Balloon Archers and
the separate Spacefall repo). Vote a mode: Last ship standing (first to 3, 5 or 7 round wins),
Free-for-all frenzy (1:30, 2:30 or 4:00 with quick respawns) or Co-op vs aliens (7 waves ending with
the Hive Queen). Then vote one of seven maps: three single-screen arenas whose edges wrap (Derelict
Hub, Ice Drift, Treetop Grove) and four big stations in split screen (Cargo Bay 7, Kessler Belt, Hive
Hulk, Gravity Failure: halves for 2, quarters for 3–4, a 3x2 grid for 5–6, with a map overview in a
spare cell). The stick flies and aims (a gamepad's right stick can aim freely), A thrusts on gravity
maps and boosts in zero-g, B fires a missile and C dashes, which makes you untouchable for a moment
and catches missiles out of the air. Missiles stick in walls: fly over them to pick them up (an empty
rack reloads one after 5 seconds). On gravity maps you can stomp ships and aliens by landing on them.
Crates hold missiles, a shield or triple shots. Popped ships burst into a cartoon explosion and the
pilot floats away in an escape bubble. In co-op, a teammate out of lives floats in a bubble until
someone flies into it. One or two players get grumble bot pilots; a solo co-op pilot gets a Grumble
Buddy.

**Bonk Brawl** (platform fighting). Tap B to punch, up+B for an uppercut, down+B to spin, hold B to charge a big one; C rolls
out of the way (nothing hits you while you roll, once per jump in the air). The higher your number, the further you fly. With two or
more players you vote: everyone for themselves on a stage of your choice (Sky Meadow, Twin Rocks with a lift in the gap,
or the Cloud Ship, where another ship fires across the deck after a red warning stripe), or together in the **Grumble Cup**:
three fights on the three stages against the Beginner, the Bumble Twins, and the Champion. Alone it is always the cup. The grumbles
draw their fist back before they hit, so you can see it coming (`brawl/bot.js`). A squeaky hammer (three huge swings), a
confetti bomb, and a heart float down on balloons (`brawl/items.js`). Out of tries you become a bubble ghost that can still push people, and
in the cup you come back when your friends win the fight. In the last 30 seconds everything bounces further. Tests:
`tests/games/brawl.test.mjs`.

**Kart Party** (split-screen racing; `src/scenes/kart.js` and `src/scenes/kart/`). Vote on the **Kart Cup** (three tracks, three laps each) or one
track: Party Park (hills and crossing sheep), Red Canyon (a gorge to jump and rolling boulders), and Starlight Road (a road in the sky, partly
without railings, with comets). Six karts are always on the grid: grumbles take the empty places and drive with the same input as the players.
Each player gets their own chase camera (up to a 3x2 grid). The kart drives forward on its own: steer with the stick, stick down to brake, A to
hop, hold A while steering to drift for a mini boost, and press A in the air off a ramp for a trick that boosts on landing. A right on "go"
gives a zoom start. Item boxes (B): Zoom, Banana, Bubble (floats a rival), Shield (takes one hit), and Honk (pushes everybody near away and
clears peels). The front gets more peels and shields, the back more speed. Falling off costs about two seconds in a bubble. Points are 10, 7,
5, 3, 2, and 1, and the leader starts the next race at the back. Tests: `tests/games/kartcup.test.mjs`.

**Mega Ball** (team football, Rocket League spirit). A giant ball and two teams, Team Sun
and Team Sea. Players are split automatically; before kickoff anyone can switch side with the
stick, and everyone taps jump when ready. B kicks the ball when you are close (otherwise it
is a dash), A jumps so you can head it. If the teams are uneven, the smaller side gets a helper
keeper, a friendly one that reacts late and leaves the corners open. The ball is a big striped
play ball. Match length by vote; a draw goes to "next goal wins".
When nobody plays on one of the teams (always when you are alone), that team is grumbles and the game is a **cup**
of three shorter matches against the Sleepyheads, the Speedsters, and the Thunder Grumbles, with a keeper and a buddy on your
own side. Stars on the pitch make your next shot a super shot, and twice a minute or so there is a surprise: bouncy mushrooms, moon jumps, wind,
or a rain of stars. One against one, each side has a keeper. Ice Hockey shares all of this (`src/scenes/ball/cup.js`). Tests:
`tests/games/ballgames.test.mjs`.

**Ice Hockey** (team hockey on a rounded rink). Same team picker as Mega Ball. Skate into
the puck and it sticks to your stick. Hold B to wind up and let go to shoot; shots aimed
roughly at the goal get a little help. A dashes, and dashing into the puck carrier steals
the puck (a fresh carrier is safe for half a second). Without the puck, B pokes it away from
someone close by. The puck bounces off the boards, and you can skate behind the goals. An
uneven team gets a Goalie Bot that saves about half the hard shots. Match length by vote,
with golden-goal overtime. Against grumbles it is a cup, as in Mega Ball; the story stage is one match against goalies only.

**Snow Slalom** (race, shared camera). Everyone skis down the same steep, rolling hill at once, through red and blue gates: each gate is
a point, every fifth in a row one more, and a row makes you faster. The course has three parts (`slalom/more.js`): the
forest with snowmen and ramps; the ice canyon with blue ice you slide on, logs to jump, and penguins on their way across; and the
avalanche, which comes down behind you with big snowballs bounding ahead of it (their lane turns red first). B in the air is a trick
(stick left/right: spin, up: front flip, down: back flip, still: star jump): it counts if you finish it before you land, otherwise you
tumble. Rings hang over the ramps. Finishing earns a bonus (1st place most). Stick up to tuck (faster), down
to brake, A to jump, B on the snow to push off. Anyone who falls far behind, or is caught by the snow, floats back in a
bubble. Alone you race Rasmus Rush, a grumble in goggles. The story stage keeps the short course (470 m) without the
new parts. Tests: `tests/games/slalom.test.mjs`.

**Portal Pals** (co-op puzzle, 12 rooms in three wings; vote for all of them or one wing). Top-down rooms. A and B shoot your two portals onto
white walls; walk into one to come out of the other. Anyone can use anyone's portals.
Buttons open doors while someone (or a box) stands on them. Push boxes, even through
portals. Everyone has to reach the gold exit. Hold C (or A+B) to reset a room. Each player's portal pair has its own symbol as well as a color (star, heart, moon, drop, lightning bolt, diamond), also drawn on the floor in front of the portal; standing next to a portal shows a trail of symbols to its partner.
The Light Lab adds light beams that go through portals and light the lamps that open doors, and hot beams that send you back to the start; a
crate stops both. The Old Tower adds bars that shots, light, and portals reach through but you do not. A room done with as few portals as it takes
earns a gold star. The maps are in `src/scenes/portal/rooms.js`, beams and bars in `portal/light.js`. `tests/games/portal-solver.mjs` solves every
room for one player and finds the fewest portals; `tests/games/portalwings.test.mjs` walks those solutions in the real game. The story uses the
first two rooms.

**Space Race** (split-screen 3D; `src/scenes/space.js` and `src/scenes/space/`). Vote on the **Star Cup** (three courses of 14 rings, two laps
each) or one course: the Candy Belt, the Black Hole (its pull slings you if you dare to pass close, and swallows you if you go closer), and the
Old Station (tunnels, turning bars, and rings that move). Six rockets fly: grumble pilots take the empty places. The flight model borrows the feel
of arcade flight: turn rates ease in and out with a little inertia, the velocity chases the nose, and holding **B** slides, which keeps your
momentum while the nose swings freely. Hold **A** to boost from a tank that refills on its own; flying cleanly through a ring tops it up, and the
gold ring in the middle fills it and gives a push. **C** fires a star shot, which costs a little of the tank: it breaks small asteroids (and pays
the tank back) and makes a rival tumble; nobody can be hit again for five seconds. Star streams beside the course carry you faster. The cup's
points, grid, results, and map are shared with Kart Party (`src/core/racecup.js`). The story's flight is the plain first course, alone or with
your friends. Tests: `tests/games/spacecup.test.mjs`.
Pitch is limited and the ship never rolls upside down, so nobody gets lost. A small arrow
(only on your own screen) points to your next ring. Asteroids bounce you off gently, and if you
drift too far from the course you float back to the last ring in a bubble. Players further back
get slightly more top speed.

**Rooftop Rush** (side-scrolling speedrun race, shared camera). Race over the rooftops to the
flag. **A** jumps, and also kicks off walls (wall jump). Stick **down** slides, which keeps your speed
and gets you under billboards. **B** dashes (once per jump in the air). **C** near a balloon hook
grabs it: hold C to swing, let go (or press A) to fly off. Signs name each move the first time it is needed: slide tunnel, wall-jump chimney, hook
gap, dash gap, then a spring to a high road or a slide through the low road, and a final hook and
chimney. Speed pads push you to 18 m/s. The camera follows the leader; anyone who falls or drops
off the left edge floats forward in a bubble to just behind the leader (it takes at least 1.5 s),
so nobody gets stuck. After the first finisher, the others have 12 seconds, and the race ends
after 150 seconds regardless. In free play you vote on the **Rooftop Cup** (`src/scenes/runner/`): the Rooftops, the Harbour
(lifts, awnings that give way, drones, a ferry), and the Night Express (a train whose signals come at you, a steam vent, and a chimney in two
steps), or just one of them. Swift and Dawdle, two grumbles with the same body and moves as the players, run along (Dawdle only when you are alone).
Points: 5, 3, 2, and 1 by finish, and one for each golden feather on the risky routes. The story stage is the first course without rivals.
Tests: `tests/games/runnercup.test.mjs`, where the rivals prove that every course can be finished.

**Cook-Off** (co-op kitchen, 3 minutes, Overcooked style but forgiving). Every match picks 3–4 random
ingredients (from 12) and a menu of 2–4 dishes made from them (from 36), in a random kitchen. A recipe
card at the start shows each dish and its steps as pictures: raw, chopping board, frying pan or pot.
A picks up, puts down and serves; hold B at a board to chop. You start with the easiest dish and
the others unlock during the match. Pots and pans never burn, and an expired order just walks
away. Order speed and dish difficulty grow with the number of players.
Free play (`src/scenes/cook/tour.js`) votes on one kitchen or the **Food Tour**: the garden kitchen, a ship at sea, where big waves push
everyone sideways and a gull steals food left lying on a counter (walk up to it to chase it off), and a space station, where the floor along the
walls moves and now and then turns around. One star is needed to travel on; three stops with eight stars or more give five. C throws food to a
board, a pan, a pot, a plate, or a friend in the direction you face, golden guests pay double but wait a shorter time, and serving without letting
anyone leave builds a streak. The story's kitchen has none of these. `tests/games/cooktour.test.mjs` lets a robot cook (`cookbot.mjs`) win every stop.

**Bean Golf** (mini golf: 3 easy holes, the Candy Course, the Adventure Course, or all 12, by vote). Everyone putts on the same hole at once: the stick
aims, hold B for fine aim, hold A to charge and let go to putt. Six candy holes: warm-up, bumper
bend, windmill, big jump, sliding blocks and a loop. Falling off costs a stroke, 8 strokes puts the
ball in for you, and once the first ball drops the others get 25 seconds. Obstacles such as the windmill turn see-through when a ball is behind them, and balls show through walls as an outline.
The Adventure Course (`src/scenes/golf/back.js`) has ice and sand, see-through pipes, a carousel, a chocolate volcano with the cup in its crater,
fans that blow in turns, and a finale with a boost pad, a jump, and a shortcut. In free play each hole has a star off the easy way: roll over it and
the hole counts one stroke less. Six holes at par or better give four stars, all twelve give five. The story plays the first three holes, without
stars. `tests/games/golfcourse.test.mjs` checks each new thing and that every hole can be done in par.

**Snowball Fort** (two teams; vote on mode, map and length). Modes: Snow Targets (hit the other
team's bells, flags and snowman heads; a gold target is worth 3), King of the Hill (score while only
your team stands in the ring; on some maps the hill moves) and Capture the Flag (carry their flag
to your home pad; first to 3). Maps: Fort Meadow (a gentle hill, rocks and ice blocks), Frosty Creek
(a creek with two bridges and a see-through ice tunnel) and Glacier Peaks (a central peak, ice walls
and slippery lanes). Tap B to throw (auto-aim as wide as each player's aim help), hold B to scoop snow, A builds a snow wall,
and C uses a gift: giant snowball, triple throw, speed boots, instant fort or freeze bomb. A hit
makes a player slip for a moment and drop a flag they carry; nobody is knocked out. Helper bots
even out the teams and play each objective.
The fourth mode, **Hold the Fort** (`src/scenes/snowball/siege.js`), is for everyone together: guard ten cups of cocoa against six waves while the
evening falls, with a pause between the waves to scoop and build. Walkers chew on walls, sledges crash through them, throwers throw back,
door carriers must be hit from the side, diggers go under the walls, and last comes the Snow Giant. A wave that is held brings back a cup.
Eight cups left give five stars; whoever loses in the second half may start again from wave four, for three stars.
`tests/games/siege.test.mjs`.

**Hide & Seek** (one seeker per round, a new place each round). While the seeker looks away from the screen for
9 seconds, everyone else turns into a prop next to identical decoys. Then the seeker has 45 seconds to check props with A;
a wrong one says boing and costs two seconds. B listens: hot, warm, or cold. Hidden players wobble when they move, now and then
one giggles, and C whistles for a point but gives away roughly where. A found player can shake a prop to fool the seeker.
The places (`src/scenes/hideseek/places.js`): the garden, the toy room, where a train shakes everything beside its track (a good
moment to move) and bumps whoever stands on it, and the museum at night, where the seeker carries the only light. Everyone seeks
once (two players twice, up to 4 rounds); with 5–6 players the final score evens out who got to seek. Alone you take turns with
Detective Grumble (`hideseek/tricks.js`), who goes by what he sees and hears: props that shuffle, whistles, and what he has not
checked yet. Five stars alone for finding everybody in both your rounds and staying hidden in both of his.
`tests/games/hideplaces.test.mjs`.

**Knights & Builders** (two teams, match length by vote; a kid-friendly take on King Arthur's
Gold). A side-view map with terrain you can dig and build, and a stone fort with a flag for each team.
After the team pick, everyone chooses a class: Builder (B builds wood blocks, doors, ladders and
bounce pads where you aim, hold B to take a block down, C picks the next piece), Knight (B swings a
foam sword, hold for a big slash, C raises a shield that also glides) or Archer (hold B to draw
suction-cup arrows, C shoots a rope arrow to climb). The first 45 seconds are a build phase behind a
magic wall. Then grab the other team's flag and carry it to yours. Foam hits only push and wobble;
three hits (or one big slash) floats you home in a bubble for 3 seconds. Helper bots even out the
teams. A builder sees a preview of the piece in their color where it will go; name tags show each player's own keys until they get the hang of it.
**Playing alone** (one player and bots) there is no class to pick: you are the **Knight-Builder** and fight
and build at the same time: B swings the foam sword (hold for a big slash), C builds where you aim (hold C to
keep building, or on a block to take it down), stick down + B picks the next piece (no shield). With two or
more players the classes stay as above.

Three battlefields by vote (`castle/fields.js`): Green Hills, River Gorge (a bridge over deep water: whoever falls in floats home, and so
does a flag), and the Old Watchtower (a tower to climb and a tunnel under it). A balloon drops boom berries in the middle: [B] throws one, it
takes walls down, bonks foes, and lifts friends high into the air. For the last minute the Big Grumble marches on the castle of the team in
the lead; that team can hit him until he turns round, and if he gets to the flag he throws it out onto the field. Alone you get four or five
stars for winning. `tests/games/castlefields.test.mjs`.

**Knights & Builders: The Golden Bean** (co-op campaign; vote Campaign on the Knights & Builders pad).
All players on one team, each with a class. Bean troopers march toward the Golden Bean Princess on
their own: build bridges and ladders, pull gate levers, break cages to free captured troopers, stop
pillow catapults and bonk the grumble knights, archers and builders (builders repair their walls and
take your ladders apart). Enough troopers must get home, more with more players. Seven levels on a
level map, each introducing something new: Bridge Meadow, Ladder Cliffs, The Gatehouse, Pillow
Towers, Busy Builders, The Grand Siege and Castle Grumblegrump, where the princess waits. Up to 3
stars per level (goal, every trooper home, within par time); progress is saved. Bonked grumbles
float home and, after a few times, turn friendly; in the end everyone goes to the princess's party.
Every level is a land of its own (`castle/looks.js`): a morning meadow, golden autumn, pines in the evening sun, snow, a misty
marsh, a night under the stars with torches, and dusk below the castle. Bonks fill the team's **horn**; a knight blows it with
up + B, and for nine seconds the troopers run, hit hard, and stand their ground. Before the keep the **Grumble Duke** holds the
road in his Grumpwagon (`castle/duke.js`): swords bounce off it, but it cannot stop when it charges, so a wall of blocks (two
high once he is angry) or his own gatehouse makes it crash, and then it can be hit.
Alone you are the Knight-Builder here too (B sword, C build, stick down + B next piece; no class pick, the
sword smashes grumble doors and the hammer still bonks); a tent turns you into the archer and back.

**Pillow Keep** (co-op dungeon crawl on the shared island, Gauntlet and Diablo style, five random
floors; the solo island's keep tower starts Pillow Keep Solo instead). Everyone picks
a class: Knight, Archer, Wizard or Bard (the first time, each player's [A], [B] and [C] then come one at a
time above their bean; skippable). Every run builds new floors with rooms, keys and doors,
pillow nests, chests and elite grumbles: Cushion Hall, Blanket Vaults, Toy Attic (Big Teddy guards
the stairs), Moonlit Library and the Sheep's Bedroom (Sleepy Sheep). Loot (weapon, hat, slippers,
cape; white, blue or gold) is put on automatically, and only when it is better. The team shares XP,
levels up together and learns skills at levels 3, 5 and 8. Grumbles come as chargers, throwers,
shields and named elites. Every boss attack is drawn on the floor in pink before it lands, so it can
be dodged. A grumble touch fills your yawn meter; a full meter means a nap until a teammate taps you
(C) or a few seconds pass.
In free play the team votes on the stairs (`src/scenes/keep/dares.js`): two **dares** or a calm night. Lights Out, Sleepover (twice the
grumbles), Thick Pajamas, the Bedtime Bell (a time limit), and Pillow Fall each make the next floor harder and give a reward that lasts for
the rest of the run. If everybody naps at once, you wake at the start of the floor with half of your coins gone. The whole keep is three
stars, one more for two dares, and one for never napping all together. `tests/games/keepdares.test.mjs`, robot team in `keepbot.mjs`.

**Grumble Guides** (co-op puzzle, Lemmings style, 12 levels). Grumbles pop out of a hot-air balloon
and march along; guide enough of them home. Every player has a cursor ring: A gives the grumble under
it the current job, C switches job, and holding B runs the game at triple speed. Jobs: Stopper (A
again lets it go), Bridge, Stairs, Dig down, Tunnel, Umbrella, Climber (straight up any wall), and Gum pop (a bubble that bursts
and takes the dirt around it along; the grumble floats back to the start; pink shows beforehand which dirt will go); the job bar shows what is left, and a job
that did nothing goes back into it. A level whose jobs are all used with nobody able to get home ends by itself and says so; a lost level gives no stars. Levels 6 to 12 add
mushrooms that throw grumbles up, pipes, and a bell that opens the gates (`guides/levels2.js`, `guides/more.js`; worked solutions
for every level in `tests/games/guides.test.mjs`).
Grumbles never get hurt: a long fall bounces them back up dizzy, and water floats them back to the
start in a bubble. 1 to 3 stars per level (goal, halfway to everyone, everyone home); levels unlock in
order and progress is saved.

**Splash Squad** (two teams, turn based, Worms style). Beans on a cookie-and-cake island over the
sea take turns: 20 seconds to walk (stick), jump (A), pick a tool (C) and hold B to charge a throw.
Tools: water balloon (blown by the wind, which changes every turn), bouncy ball (three bounces), candy
plank (build a bridge or a wall) and big bubble (floats a bean gently away). Splashes bite craters
out of the island and push beans; the wetter a bean, the further it slides. A bean that falls in
the sea gives the other team 2 points and floats straight back home in a bubble, and walking never
takes you into the water. Grumble bots even out the teams; solo is you against two bots. Walking climbs small steps on its own and hops onto low walls; jump goes forward when you hold a direction. The active bean glows and the top bar shows that player's keys.
Three islands by vote (`src/scenes/splash/islands.js`): Cookie Hills, Cake Towers (steps, a bridge, and two tunnels), and Flying Donuts (little
ground, much sea). Soda barrels burst when a splash reaches them and set each other off. Presents come down under parachutes: a mega balloon, a
shower balloon that bursts into five, a towel that dries you, and an umbrella that takes the next splash. The last two turns count double.
`tests/games/splashisles.test.mjs`.

**Crystal Caves** (co-op cave run, Spelunky style: three depths, camps between them, and a climb out). Every run is a new cave stitched
from hand-made rooms, and each one is checked to be passable without ropes or bombs before you see it.
Run, jump (A) and climb ladders, vines and ropes. B shoots a rope up (down+B hangs it over a ledge),
and C drops a pop bomb that breaks dirt and only bounces players. Collect gold and gems, and carry
the lost puppy on your head to the exit for a team bonus. Hazards are soft: bouncy mushrooms, mud,
sticky honey and rolling snowballs; a long fall only makes you dizzy. Stragglers float to the leader
in a bubble, and sparkles show the way after a while. The first time, the buttons come
one at a time above each bean (jump, rope, climb, bomb, hearts; skippable). The entrance is a safe start: no
snowball rolls at it, no stalactite hangs over it and bats roost out of swooping reach. Dangers: spikes, hot goo (icy water in the frost cave), crumbly floors, falling stalactites (they shake first), swooping bats, patrolling grumbles, pea plants and rolling boulders. Each player has 3 hearts; jumping on a bat or grumble makes it dizzy instead. At zero hearts you become a ghost who floats along with the others until the next depth, where you come back with 3 hearts. 
What is at stake is the team's **lamp** (`src/scenes/cavelamp.js`): three lights, shown at the top. When everyone is a ghost one goes out, the depth
restarts with a new layout, and half of the gems each of you carried are gone. Five and a half minutes in one cave also costs a light (with a
warning a minute before): the fairies carry you to the door. No lights left, and the run is lost, with no stars; the card says where, and
what took the last heart and how to meet it. A lost run can go on from where it ended (the camp before that cave with 30 borrowed gems, or the
Crystal Heart) with a full lamp: getting out that way gives one star, the whole trip in one go three. Between the caves lies **Digby's camp** (`src/scenes/cavemore.js`): the mole sells three of seven pieces of
gear (frog boots, an umbrella to float with, climbing gloves for clinging to walls, a magnet, a hard hat, a fourth heart,
bigger bombs), bundles of ropes and bombs, and a new light for the lamp (a light or gear: you can rarely pay for both), paid with the gems you carried out yourself; gear lasts for the run. Every cave
hides a key and, well away from it, a locked chest with a piece of gear in it. Under the third cave lies the Crystal Heart:
take it, and the goo rises. The way up is a shaft put together from hand-made pieces (every pair is tested to fit), with
rocks coming down and the goo at your heels.

**Story** (co-op campaign, a place on the shared island: the golden book pad). A map of four floating lands
(Sunny Meadow, Frosty Peaks, Castle Kitchen and Starry Space). Each land has three stages built from
the island games with a co-op goal (for example "together, paint a share of the floor" or "everyone reaches the flag") and
one to three stars, then a Grumble King boss: bounce on him when he is dizzy, ring the bells on his
snow fort, serve him the right cakes, and fly through his bubble rings. He always ends up dizzy and
giggling, never hurt. Stick left/right picks any unlocked node, A starts it, and hold B to go back
to the island. Progress is saved; retry from the pause menu keeps the stage settings.

**Party Mix** (3, 5 or 7 short rounds by vote, from a pool of 20). A running scoreboard follows
each round. Before each round a card explains it and everyone taps jump when ready.
Each round gives placement points (4, 3, 2, then 1 for everyone else, ties share the higher
number). Nobody is ever knocked out of a round.
In free play whoever is in last place picks the next round from three, the last ordinary round is golden (double points), and the party
ends with the **Cake Dash** (`src/scenes/party/finale.js`): a race along the top of a cake (jump the rolls, duck under the arches, go around
the cream) where the points are a head start and the first one at the candle wins. Alone you race two grumbles for up to five stars.
The story and the school keep their fixed rounds and have no finale. `tests/games/partyfinale.test.mjs`.

- **Count the Critters**: grumbles run past; count only the color on the sign, then dial in
  your guess with the stick. Closest wins.
- **Statue Stop**: walk toward the owl while it looks away and freeze when it turns. Moving
  while it watches only hops you back a few steps.
- **Musical Cushions**: dance while the music plays; when it stops, cushions pop up at new spots
  (one fewer than players). Five songs, a point per cushion.
- **Fruit Catch**: catch falling fruit in the basket on your head (golden fruit is worth 3);
  rotten apples slow you down for a moment.
- **Copy Dance**: watch the teacher's arrow dance, then repeat it with the stick. Four dances,
  3 to 6 moves long.
- **Tug of War**: two auto-split teams mash jump to pull the rope; the losing team slides into
  the paint pool. Team pull is averaged, so uneven teams are fair. Solo play adds a Tug Bot.
- **Bean Tower**: take turns dropping a sliding block onto the tower. Overhangs are trimmed off,
  a perfect drop snaps into place and widens the block a little, and a miss only costs the turn.
- **Hot Potato Picnic**: pass the ticking cream pie by bumping into someone; when it goes off,
  everyone else gets a point.
- **Lily Pad Hop**: hop across a pond on logs and lily pads (some sink for a moment); a splash
  just sends you back to the bank.
- **Bumper Boats**: bump each other out of a shrinking pool; falling out costs a point, bumping
  someone out earns one.
- **Keepy-Uppy**: co-op, keep the balloons in the air by jumping into them.
- **Treasure Dig**: hold A to dig; sparkles get warmer near buried treasure (chest 3, coin 1, boot 0).
- **Rhythm Drums**: hit A and B notes on the beat in your own lane.
- **Balloon Pump**: pump with A, bank with B; every balloon pops at a secret size.
- **Mirror Maze**: race to the star; colored floors flip your controls while you stand on them.
- **Spot the Difference**: two dioramas side by side; mark the differences with your cursor.
- **Paint by Numbers**: calm co-op, load a numbered paint and paint the matching cells. A wrong color sticks (with a red frame) until someone paints the right one over it, and costs a point.
- **Follow the Leader**: stay on the leader's glowing trail; everyone leads in turn.
- **Quiz Run**: run to the right answer zone. Players first vote on the kind of quiz: Pictures (49
  picture puzzles for small children, read aloud; B repeats the question), Mixed, Classic (kids'
  and grown-up questions) or Grown-up.
- **Paint Trails**: steer a paint roller that never stops; its wet stripe fades after a few
  seconds. Bumping into a stripe or the wall is a splat and a short respawn; points for time on
  the road and for others splatting into your stripe.

## The Game Hall's classic games

Nine classic arcade games stand in a row of cabinets along the Game Hall's back wall on each child's own island
(`src/scenes/arcade/`). The aim: the game teaches children to play video games, and each classic teaches one
basic skill, accessible but not necessarily easy. Each has its own name and the island's toon look (nothing
from the originals but the idea). Walk up to a cabinet and press [B] (the nearest cabinet is the one you use);
its sign shows your best. Inside the hall the camera eases lower and closer and the roof and front sign hide, so the
cabinets' emblems and the high-score board can be read. Coach Bo says one line about a game the first time you walk up to its cabinet (his
voice), and his talk has *Which arcade game?* (one you have not played that trains your weakest skill, else one
with a trial open).

| Cabinet (English / Norsk) | Like | Teaches | Genre, skills | Controls |
| --- | --- | --- | --- | --- |
| Wiggle Worm / Vrikkeormen | Snake | reacting in time, planning ahead | Arcade classic: timing, thinking ahead | stick, D-pad, WASD or arrows steer |
| Block Drop / Klossregn | falling blocks | seeing shapes and where they fit | Puzzle game: puzzles, thinking ahead | left/right move, [A]/[B] turn, down faster, up drops |
| Tunnel Trek / Tunneltur | a maze | finding a way, reading a map | Puzzle game: exploring, remembering | walk; [B] peeks at the whole map (three a maze) |
| Crate Shove / Kassedytt | box pushing | planning, and that undo is a tool | Puzzle game: thinking ahead, puzzles | walk into crates; [A] undo; [B] twice starts over |
| Echo Bells / Ekkobjeller | "repeat after me" | remembering a sequence | Arcade classic: remembering, timing | push toward a bell, or click it |
| Sleepy Lanterns / Søvnige lykter | lights out | logic | Puzzle game: puzzles, thinking ahead | move the ring, [A] or click taps, [B] takes back |
| Brick Bonk / Murbonk | breakout | timing, angles | Arcade classic: timing, aiming | stick, arrows or mouse move, [A] or click launches |
| Paddle Pals / Racketvenner | bat and ball | timing, angles | Sports: timing, aiming | up/down, [A] serves; a friend: A on another pad or Enter |
| Rock Patrol / Steinpatruljen | space rocks | aiming, steering with momentum | Aim and shoot: aiming, steering | left/right turn, [A] or up pushes (held), [B] zaps |

- **More than the classic idea.** All nine go on well past it, a new thing at a time, each announced in one line:
  *Wiggle Worm*'s garden changes as you eat (molehills in pairs, stones that push up under a heap of earth, a beetle on
  its walk), every sixth berry offers two treats of which you can have one (gold for points, or a clover that halves the
  tail), and holding [A] dashes (a berry reached that way counts double). *Brick Bonk* has ten walls with stone, boom,
  gift, and steel bricks, falling gifts (a wider paddle, three balls, a ball that goes through bricks, one more ball), a
  chain that pays more the longer the ball stays off the paddle, a ball that gets faster with every hit, and a brick
  grumble that throws mud on every fourth wall. *Paddle Pals* has six villagers to beat in turn (left and right pick among
  them before the first serve), each with a way of playing and a weak side, and spin: a paddle on the move makes the ball
  curve. *Rock Patrol* has ice and iron rocks, a grumble's saucer that shoots back, three zaps at once, a shield, a chain
  for zaps that all hit, and a king rock every fifth wave. Puzzle locks keep the plain games. In simulated play a newcomer
  clears 0 to 4 walls and a practised player 6 to 8 in ten minutes; a newcomer wins some points against Pip and none
  against Grumbleton.
  *Block Drop* shows three pieces ahead, pays for chains, gives a boom block for three rows at once or a chain of three, and
  from ten rows on pushes rubble up from below (counted down, a gem in every row). *Tunnel Trek* has twenty mazes: crystals
  in the dead ends, gates with keys, rings of tunnels, and moles that blow out your lamp, so the map you had drawn is gone
  (`mazeextras.js`). *Crate Shove* has twenty levels: ice from level 11 and holes from 16; each shows the fewest moves it can
  be done in, worked out by the solver (`cratelevels.js`, `tests/arcade/cratesolver.mjs`). *Echo Bells* has a twist every
  third round from six notes on: from the end, bells that trade places, or a quick tune; a twist done gives a heart back.
  Every note the tune grows lights a house in the village; the eighth wakes the stone mountain between the bells, and the game
  has a **last act** (`games/simonfinale.js`): now you make the tune, he rings it back with a note wrong, and you strike the
  bell that should have rung. Three rounds (as made, from its end, two mistakes). A won game gives stars, a lost one none; the
  next goes on to twelve notes.
  *Sleepy Lanterns* has twenty-four levels: squares with shapes, lanterns that turn over their corners or their whole row,
  and rings that show what a tap will turn; par is the true fewest. Levels 4 and 7 teach a way that always works on the
  plain squares: tap right below whoever is awake, row by row from the top (rows that sleep get a blanket), and when only
  the last row is left, fireflies sit on the lanterns of the top row to tap before going down once more. It takes far
  more taps than par, so par stays a puzzle. With aim help on, a firefly always sits on a lantern that is right. A level done in the fewest (or with all the crystals)
  gives one more star. `tests/arcade/more.test.mjs`.
- **Controls** follow the house rules: the arcade gamepad layout (`input.js` 'arcade': A the main button, X
  (or Y, the bumpers) the second, B is back and never picks, Start the pause menu); on a keyboard WASD or the
  arrow keys with Space and E, Q back; the mouse where it is natural (Brick Bonk's paddle, Sleepy Lanterns,
  Echo Bells). [C] while playing opens the pause menu (resume, retry, Help me play, end); Start pauses any time,
  in a puzzle lock over the island too. Rock Patrol's field wraps like the classic: what crosses an edge is cut
  off at the frame (clipped along the view from the camera) and shows on the other side at once. Echo Bells'
  first tune waits for the tutorial's "watch and listen" step, which moves on once the tune has played.
- **Flow:** the first time, the tutorial's card ("Show me how" / "I know how to play"), then its steps one at
  a time (each moves on when you do it, read aloud, skippable from the pause menu); a short Ready... go!; play.
  A game over (score games) or a level done (level games: Tunnel Trek, Crate Shove, Sleepy Lanterns, the same
  levels every time) shows a card with the score, "New best!" and **every child's best on this device**, and
  [A] plays again at once (instant retry) or the next level, [C] goes back to the hall by that cabinet. Level
  games carry on at the first level not cleared yet.
- **High scores** are per child (`progress.arcade` in the profile's solo save: best, plays). The hall's front
  sign shows the high scores, one game after another (the text changes every few seconds, nothing blinks),
  and a board on the back wall over the row has each game's name, your best and a higher best of another child.
- **Help me play:** game speed in all; forgiving timing (Wiggle Worm stops at a bump and waits for a turn,
  Block Drop's pieces wait longer before they lock, Echo Bells plays slower and waits longer, Brick Bonk and
  Paddle Pals catch balls a little past the paddle's ends, Rock Patrol's bump is smaller and the safe bubble
  longer); aim help (Brick Bonk: the ball's path ahead, a lot: further and the ball leans toward the bricks;
  Paddle Pals: where the ball will reach your side; Rock Patrol: zaps bend toward rocks, a lot: they curve
  too); hold to toggle (Rock Patrol's push); reduce flashing and shake (no camera shake, the bells and lanterns
  glow softly); text size; strong outlines (the worm, pieces, bells, lanterns, crates, paddles, ball, rocket
  and rocks); symbols as well as colours (each block kind has a sticker, each bell a shape, sleeping lanterns
  a moon and awake ones a sun, a crate on its spot a star). After repeated trouble the usual offers come
  (`assist.js`): the matching assist, a slower game (not in the turn-based ones), and in the level games a
  skip (the level is marked skipped and the next one opens).
- **The passport:** a new genre, **Arcade classic** (Wiggle Worm, Echo Bells, Brick Bonk), and a tenth skill,
  **Remembering** (Echo Bells, Tunnel Trek); the others count as puzzle games, sports and aim and shoot. A game
  finished counts as played properly; mastery points for good games (20 berries, 10 rows, a level 3...);
  ten **Coach's trials**: 20 berries in Wiggle Worm, 10 rows in Block Drop, a Tunnel Trek maze (level 3 or
  later) without a bump, a Crate Shove level (4 or later) without undo, a tune of 8 and of 12 notes in Echo
  Bells, a 5 x 5 Sleepy Lanterns square in par, a whole wall in Brick Bonk, beating Pip at Paddle Pals and two
  waves in Rock Patrol. Coach's suggested order now has the classics in it (GENRES.md).
- The guest games have a house of their own now (next section); the hall's side walls have benches and posters.

## The Guest House

Games that are not part of Couch have a door each in **the Guest House**, between the square and the road south of the
museum (`src/scenes/solo/guesthouse.js`; its place and its doors: `GUESTHOUSE` and `GUEST_DOORS` in `map.js`). The Game
Hall keeps the nine small games. Every door is painted with a bit of the world behind it (drawn by code, `VIEW`), has
the game's figure on a shelf over it and a mat in front, and works like a cabinet: the nearest one is the one you use,
and inside the camera eases low and close while the roof (and the snow on it) hides. A new guest game needs a line in
`GUEST_DOORS`, a `LOOK` and a `VIEW` in guesthouse.js, an icon (`hub-icons.js`), a name (`i18n.js`), and a line in the
passport (`core/passport.js`). The place ids are the games' names, as they always were: saves keep them.

**Games by other makers** (`OUTSIDE` in `core/guestlink.js`; the first is Tenning, a racer round a tiny Norway, linked
with its maker's permission) open inside `visit.html` (`src/visit.js`): their own page in a frame, under a bar that
leads back to the island (its button, or Select held on a controller). They get no profile, no name, and no referrer,
cannot lead the page away, and tell the island nothing, so their door promises no prize. Only games in the list can be
opened that way. Tests: `tests/arcade/guesthouse.test.mjs`.

### The guest games' own places

Every guest game can also be started at a place of its own on the island (the owner's idea; `SITES` in `map.js`, what
they do in `solo/sites.js`, the models in `solo/sitemodels.js`). The Guest House stays as the quick way in. Each place
sleeps until you come within 7.5 m and then does something of its own:

| Game | Where | What it does |
| --- | --- | --- |
| Tenning | by the road south of the Guest House | the red car starts and honks |
| Beanopocene | by the south beach | a country no higher than you: its people stop, hop, and look up; its windows light at night |
| Starlite | between the barn and the hollow tree | two paints push at each other; step in one and you leave coloured footprints |
| Starhop | by the lighthouse | you weigh a third as much, so you can hop from rock to rock up onto a little round planet |
| Soulspire | over the river, far south | the spire lights its windows one by one; its lamp burns once the last fight is won |
| Foothold | over the river, under the cliffs | the dome opens, and the dish turns to you |
| Tachyon | over the river, by Pillow Keep | the fighter lifts off its legs and opens its canopy |

The three over the river can be walked to once the bridge is mended (their doors in the Guest House are open all the
same). A place id is `at-<game>`, and you come back to where you went in; having been in by the door counts for the place,
and the other way round. They give nothing and save nothing. Islands from before get one letter about them (from Pip).
A new one needs a line in `SITES` and a `MAKE` in sitemodels.js; keep it clear of paths, stalls, the villagers' projects,
and dig spots (the test checks). Tests: `tests/guests/sites.test.mjs`.

## Learning games (LÆRING)

Three educational games in Norwegian (bokmål), marked with a green **LÆRING** badge on the
shared island, and all of them (plus the quiz) in the **School House** on every child's own island
(see Solo island), where each child keeps their own level and progress. Jump on the green book button in the settings corner to show or hide them;
the choice is saved. Before each round every player picks their own level (Lett, Middels,
Vanskelig), so younger and older kids can play together. A mistake never takes a point away.

They all grow while you play: **three right in a row** gives a bonus point and trickier tasks (a mistake breaks the row
and steps the tasks down one notch), and the **answer thief** (Svartyven, a masked grumble) sneaks in, grabs an answer and runs for the
fence: catch it for a point (`src/scenes/learn/more.js`). Tests: `tests/games/learnmore.test.mjs`.

**Bokstavballonger** (spelling). Letter balloons drift slowly across the sky in four lanes,
coming in from the sides, so every letter can be read before anyone reaches it. Each player has
their own word with blanks and a clue at the bottom of the screen; jump up to the balloon with the
next missing letter. The lowest lane is above head height, so nothing pops by accident. Lett: 3-letter words, one blank. Middels: 4-5 letters, two blanks. Vanskelig: longer
words, only the first letter shown. After three words more letters are hidden. A crow flies through and pops balloons: jump on it and it leaves a golden balloon that fits any gap. In the end the **word airship** comes with three crates, each held by a whole word that everybody spells together; every word brings time for its letters, and presents rain down from every crate (`learn/wordship.js`). The letter you need always floats by. Finished words are
read aloud if the device has a Norwegian voice.

**Mattejakt** (math). Number coins lie on a field. Each player's problem floats above their
head; run to the coin with the answer. Lett: adding within 10. Middels: adding and
subtracting within 20. Vanskelig: times tables and adding/subtracting within 100. In a row the gap moves (`3 + ? = 8`), and sums of three
numbers and divisions turn up. In the end the **Grumble King** looks over the fence with a number on a sign: make it together
from the coins, first with any number of them, then with exactly two, then exactly three, while he rolls balls across the
field (a red stripe shows where; a hit loses the last coin) (`learn/sumboss.js`). Every
player's answer is always somewhere on the field. Word lists live in
`src/scenes/edu-words.js`.

**Læringsmiks** (three rounds in a row). *Klokka*: read the clock floating over you and walk to the
right time ("kl. 3", "halv fire", "kvart over to", "ti på halv fem"). *Pengebutikken*: pay the exact
price with real Norwegian coins (a coin that would overshoot just hops away): Lett uses 1 and 5 kr
(prices 2–10), Middels adds 10 kr (5–20), Vanskelig adds 20 kr (10–50). *Rimord*:
walk to the word that rhymes with yours. In a row the clock asks for a later or earlier time ("om en halvtime?"), the shop asks for
your change after paying with a note, and some words want two rhymes. Each player picks their own level first. In all the
learning games the right answer is usually already on the field among other choices, so it is not
simply the newest thing to appear.

**The master tests (Mesterprøven).** Klokka, Pengebutikken and Rimord end in a last act that can be won or lost
(`learn/finale.js`); the mix ends in one of the three, in turn. The 60 s round is practice; in the test everybody works on
one thing together, with 3 hearts (4 from three players on) and a time limit, and a loss says exactly what was wrong. It has **three
grades**: a win makes the next test of that game at that level a grade harder, a loss never takes a grade away. Passed grades are
kept per profile in `progress.school.wins` (`{ klokka0: 2 }` is game + level; missing in older saves, which then start at
grade 1) and shown as three medals in the School House; on the shared island they last for the session.

| Test | What you do | What it teaches | Grades 1 / 2 / 3 |
|---|---|---|---|
| *Tårnklokka* (Klokka), `clocktower.js` | the town clock lies on the square: push the long hand round with your body, the short one follows; jump rings the bell. Five strokes | making a time instead of reading it, which way is shorter, where the short hand stands at "halv fire" | 140 / 110 / 80 s; tasks with before and after ("et kvarter før halv to") in the last 1 / 2 / 3 (at Lett from grade 2); the sleepy grumble who pushes the hand the wrong way (run at him) comes from task 4 / 3 / 2 |
| *Handleturen* (Pengebutikken), `market.js` | four trips with a list and a purse; stand on a stall's mat, jump buys | comparing prices before spending, working out if a package deal pays. The purse is always enough for the cheapest way and for no other | 160 / 125 / 95 s; more package deals, two of the same, three things |
| *Rimelva* (Rimord), `raftriver.js` | hop over three rivers on swaying rafts; only words that rhyme with the troll's carry you | listening to the end of a word, reading ahead and timing | 150 / 125 / 100 s; a raft sinks after 14 / 11.5 / 9.5 s; more rows; in grade 3 the troll changes his word half way |

Every task is checked by its maker, so it can always be done. In the shopping trip a failed trip starts over with the same prices; in
the river a wrong raft is gone and you are back where you hopped from; a bell stroke before anybody moved the hand is free.
After a loss, jump starts the same test again at once with new things to do (only a win gives stars then), and [B] goes home.
Forgiving timing (Help me play) gives more time and slower sinking. **Stars:** 5 for winning a learning game's last act (also the king and
the airship); on your own island a loss gives none, on the shared island 3 (`actStars` in `learn/more.js`).

Measured with simulated players (not people), 20 tests per cell, grade 1, levels Lett / Middels / Vanskelig, tests won: *practised*
(thinks about 1 s per thing, 95-97 % right) and *newcomer* (about 3 s, 70 % right, in the shop 55 %), *random buttons*:

| Test | practised | newcomer | random buttons |
|---|---|---|---|
| Tårnklokka | 20 / 18 / 20 | 7 / 12 / 13 | 0 / 0 / 0 |
| Handleturen | 20 / 20 / 20 | 15 / 16 / 15 | 0 / 0 / 0 |
| Rimelva | 19 / 20 / 20 | 5 / 7 / 5 | 0 / 1 / 0 |

The next grades (10 per level, 30 per cell, grade 2 / grade 3): practised 29 / 30, 30 / 30 and 29 / 30 of 30; newcomer 18 / 11, 10 / 0 and
9 / 2; random buttons 0 everywhere.

Tests: `tests/games/mastertest.test.mjs`.

## Solo island

The main game: every child's own island, opened by choosing their profile in the player picker (see
How it starts; *Change player* in the island's menu switches). Each child picks or creates a
**profile** (name typed with the stick on a letter grid, and a color); everything on the solo island
is saved per profile in this browser.

**Play together: the Party Pier.** A short jetty off the east side of the pier, near the beach, with a
red-and-white party ferry at its end (the dive boat, Grumbleton's sailboat to Shell Isle and the pirate
ship keep their places). On the jetty, [B] (X on a gamepad) asks *Go now?* and the ferry takes you to
the shared island, already joined as player 1 with your name, color and hat; friends join there with
their own devices. *Play together* in the island's menu ([MENU]) does the same. The shared island uses
the shared saves; the solo games there are the co-op versions (Pillow Keep, Knights & Builders, Crystal
Caves, Grumble Guides): the versions on your own island stay the main ones, with your own saves and
progress, and the co-op versions never write to them. The ferry home lands you back on the jetty.

**Rewards for playing together.** Every player who joined the shared island as a profile (not guests)
gets something back on their own island when a co-op game is finished (its results screen; ending a
game from the pause menu does not count): 15 coins for each game, once per game per real day, and the
first time a game is finished together a **badge** for it. Badges show as discs in the game's color on
the **badge board** on the beach by the Party Pier ([B] reads it: the list of games); at 3 badges the
mail brings **party pennants** and at 10 a **play-together trophy** for the yard. A toast on the results
screen says who gets a gift. Gifts arrive as one letter a day from Grumbleton (the harbor master) in
the mailbox, the next time that child is on their island; reading it pays the coins. They are written
to each profile's own save (`progress.coop`) without switching to it.

**School House** (the white schoolhouse with the bell tower on the meadow south-west of the square, by
the path to the beach). Its door opens a picker of the learning games: Bokstavballonger, Mattejakt,
Klokka, Pengebutikken, Rimord (each round on its own), Læringsmiks (all three) and Quizløpet (the quiz,
with its picture mode). Stick up/down picks a game, left/right sets its level (Lett, Middels,
Vanskelig), [B] or A plays and [C] or B closes. Each game's level, times played and best score are
saved per profile (`progress.school`); the game's own level card starts on that level, and the sign
says how many of the games you have played. The highlighted game is read aloud when read-aloud is on,
and the learning games keep reading their words and puzzles (they rely on it). Three medals show the master tests
passed at the chosen level (see The master tests above). Quizløpet is a test of its own here: seven in ten right passes
(6 of 8, 5 of 7 pictures; `passMark` in `party/quiz.js`), the score is the right answers, and only passing gives stars. The learning games
stay on the shared island too (levels for that visit only).

The solo island is a small farming town (inspired by Stardew Valley and Dave the Diver) and also the
menu to the solo games: every game is a place you walk into. Time follows the real clock, so day and
night match yours and crops grow while you are away.

- **Places:** the School House (learning games), the Party Pier (the ferry to play together), Lighthouse Caves (the lighthouse), The Secret of Pudding Island (the pirate ship at
  the dock), Laser Ducks (the fairground tent), Bean Brigade (the mech garage on the east hill),
  Sky Hop (the hot-air balloon on kite hill) and the
  Game Hall with the nine classic arcade games in a row (see *The Game Hall's classic games* above), and the
  Guest House with a door for each guest game (see *The Guest House* above). Repair the
  bridge with 10 wood to reach Knights & Builders: The Golden Bean and Pillow Keep Solo (the keep
  tower; its sign shows the best hero or the deepest Deep Keep floor); trade Keeper Bram
  a carrot for the Zip-Zap's rock buster and clear the rockfall to open Crystal Caves; give Mumble the grumble three
  radishes to find the burrow to Grumble Guides.
- **Pip's Zip-Zap:** one sci-fi gadget instead of a hoe, a watering can, a scythe and a pickaxe (in the
  spirit of a sonic screwdriver). On a new island Aunt Hazel and Pip pop in together: Pip has built the
  Zip-Zap from spare rocket parts and gives it to you, then Hazel gives seeds and her farming tutorial
  teaches it (zap the soil, plant, zap the seeds with water, harvest, ship); she asks first ("I know how to
  play" skips the steps, and so does "Skip the farming steps" in the menu while they run). It works by what it points
  at, with [B]; a small icon floats over the target, every action has its own beam color and sound, the
  tip glows in that color and the gadget hums softly in the bean's hand (a slim wand about half the bean's
  height):

  | Target | Action | Needs |
  | --- | --- | --- |
  | untilled field soil | till | – |
  | tilled dry soil, or a thirsty crop | water (a blue water beam) | – |
  | weeds on the field, tall grass | cut (tall grass: hay and fiber) | – |
  | sparkly ore rock (stone) and the Crystal Caves rockfall | break | the rock buster (Keeper Bram's carrot trade) |
  | big purple ore boulder | break (6 stone, every third has a crystal) | the rock buster and Pip's Mega Buster |
  | choppable tree (a round oak with a light bark band and apples) | chop: 3 wood; a stump with a sprout grows back in 30 minutes | – |
  | ripe crop | harvest (with any item in hand; a harvest beam with the Zip-Zap) | – |
  | buried treasure on Shell Isle | dig | – |

  Things to break, cut or chop look different from the scenery: ore rocks are round warm sandstone
  chunks with dark cracks and glowing colored ore gems (the scenery rocks are flat grey ones), big
  boulders are purple with big crystals, and the rockfall has the same cracks and gems. While you hold
  the Zip-Zap, everything it can break, cut or chop within about 11 m glows faintly (a soft colored ring
  and dome at a quarter of the first version's strength: pink rocks, green grass, yellow trees). There are 12 ore rocks, 14 tall grass spots, 3 big
  boulders and 8 choppable trees on the main island, and 3 ore rocks, 3 tall grass spots and a big
  boulder on Shell Isle; branches still give wood too. **Pip's gadget bench** stands by the path below
  her rocket: Fast Zap (150 coins, 5 wood, 5 stone: fewer zaps for rocks, boulders, trees and the
  rockfall), Wide Beam (200 coins, 10 wood, 5 fiber: till and water three tiles in a row), Big Beam (500
  coins, 15 wood, 15 stone, after the Wide Beam: 3 × 3), Long Reach (250 coins, 5 stone, 10 fiber: the
  beam reaches a tile two steps away when the near one has nothing to do) and Mega Buster (400 coins, 15
  stone, 5 wood, after the rock buster: big boulders). Aunt Hazel's 4-heart gift, her mother's magic
  spout, now makes the water beam three tiles wide. Old saves: the hoe, can, scythe and pickaxe become one
  Zip-Zap (an old pickaxe, or Bram's trade already done, switches on the rock buster) and Pip writes a
  letter about it.
- **Farming:** till, plant, water with the Zip-Zap (one
  watering lasts six hours of daytime; dry crops wait and never die), harvest and sell in the shipping bin
  or at Rosa's store. Fourteen crops, from radishes (4 minutes) to star fruit (8 hours), by season.
  **At night (21:00 to 6:00) outdoor crops grow very slowly** (a tenth of the speed; the soil does not dry
  at night, so a crop watered in the evening is still wet in the morning). The greenhouse has grow lamps
  that glow after dark and keeps full speed day and night. Growth is worked out over the real time that
  passed, also while the game is closed (a star fruit watered at 20:00 has 114 of its 480 minutes at
  6:00; in the greenhouse it is ripe). Sprinklers and rain water the same way.
- **Villagers:** Aunt Hazel, Rosa, Keeper Bram, Grumbleton, Pip the astronaut and Mumble walk their
  own daily routines, talk (read aloud), react to your progress in their games, like some gifts more
  than others, and have friendship hearts, heart events and small quests. Name tags show only the name.
- **What villagers ask** (`solo/asks.js`): each villager has **one ask at a time**. The task list, the "!" over their
  head and what they ask when you talk all follow it; the others wait (they are not lost). Priority: the lighthouse
  story's step and the farming steps (steps 1-6 are Aunt Hazel's radish job, step 7 Rosa's store), then a social
  happening's or a drama's beat on its day (also a builder's ask for wood and the odd-adventure round's news), then the
  request chain, then today's little task. A request and a little task are only given to a villager with nothing else
  open. In a new island's first week the villagers' first requests come **one a day** (Aunt Hazel's on the first day),
  so the child meets them gradually. **Crops in an ask grow now:** when a request is given, a crop that cannot grow this
  season (outdoors; anything grows in the greenhouse once you have it) is swapped for one that does and is worth about
  the same (the closest sell price, more of a cheaper crop: a pumpkin is 3 cabbages in winter; not one the same request
  asks for), the reward stays, and the swap is saved with the request. When the season turns and a crop in an open
  request stops growing (and the bag does not hold enough of it), it changes again the same way (back to the request's
  own crop if that grows again) and a toast says so; an old save's open request is fixed when the island loads. The
  villager's line then names the stand-in ("3 × cabbage"). Rosa's cake picks its two crops the same way, avoiding crops an open request asks for.
  **Spread:** Mumble asks for radishes (he loves them), Aunt Hazel for her one tutorial radish, Rosa for three
  strawberries for her shakes (out of spring: something fresh of the season for her basket); in a new island's first two
  weeks no crop is asked for by more than two villagers (stand-ins avoid crops others ask for).
- **Homes at night:** everyone has a home: Aunt Hazel her cottage, Rosa upstairs in the store, Keeper
  Bram a keeper's door on the lighthouse, Grumbleton a cabin hatch on his ship (top of the gangplank), Pip
  the rocket, Mumble a little den at the meadow, Curator Hoot the museum and Shelby her shell house on
  Shell Isle. At bedtime they walk home and go in (the door swings open and shut), and come out in the
  morning. Windows are lit while they are up and dark, with a "zzz" over the roof, while they sleep.
  At home but still up (about an hour before bed): Hazel 21-22, Rosa 20-21, Bram 1-2, Grumbleton
  22:30-23, Pip 22-23, Mumble 20:30-21, Hoot 21-22, Shelby 19-20; asleep: Hazel 22-6, Rosa 21-7, Bram
  2-6, Grumbleton 23-8, Pip 23-8, Mumble 21-7, Hoot 22-7, Shelby 20-7 (on Lantern Night Bram stays in
  the square until midnight). A sleeping villager's door is locked: B knocks and they answer with a
  sleepy line through the door (read aloud, two per villager, no hearts lost); knock while they are up
  and they come to the door to chat. The store and the museum are closed with a sign while their owner
  is home. Quests and story steps say who is asleep and until when; friends come to the café only while
  they are up during opening hours; story scenes and the Lamp Festival bring everyone out.
- **The journal** (F on a keyboard, the D-pad down on a gamepad) is one book with tabs: the **Map**
  (below), **Friends**, **Tasks** (everything on your list, not just the first five), **Calendar** (the
  calendar board opens it here), **Fish log** (the fish log book opens it here) and **Museum** (the
  collection to look at; you still donate at Curator Hoot's board) and the **Passport** (the genre passport,
  below). LB/RB (L1/R1, L/R) or the keys 1–7
  (also `[` and `]`) switch tabs, the stick looks through a page, B or Q (also F, Tab) closes it; the mouse
  can click a tab. F and the D-pad open it at the last book page (Friends at first), never at the Map,
  which has its own button.
- **Genre passport** (development step 3: the game teaches children to play video games). Every game, island
  activity and guest game belongs to one of 15 **genres** (platformer, adventure, point and click, puzzle,
  tactics, role-playing, roguelite, aim and shoot, racing, sports, building, party, life sim, learning, arcade
  classic) and trains two or three of 10 **skills** (timing, aiming, moving and steering, exploring, puzzles,
  thinking ahead, building, reading the enemy, teamwork, remembering); the table is in `src/core/passport.js` and written out in
  [GENRES.md](GENRES.md). Playing a game *properly* (a level cleared, a match finished, a first fish) stamps
  its genre and gives **bronze** in its skills; **silver** comes with 3 mastery points (one thing done well,
  counted once: a level, a battle, a crystal, a fish species...) and **gold** with 8 from two games, or
  straight from one of **Coach's trials** (28 short optional challenges, two or more per skill: "Clear a Sky Hop level
  without anyone falling", "Win a Bean Brigade battle without a house getting hit", "Catch 3 fish in a row,
  every press in the green"...). A toast says what is new. The journal's **Passport** tab has the stamps and
  medals with what Coach suggests next, the trials (done ones ticked, Coach's own marked), and one card per
  genre with a picture and a paragraph (what kind of game it is, what you practise, a famous example like Mario
  or Zelda, the games here); every page is read aloud by the narrator (help), in English and Norwegian. Old
  saves get the stamps their progress already shows; profiles without a passport start empty. Saved per
  profile in this browser (`couch-party.passport.<id>`); on the shared island every player who joined as a
  profile is credited (guests are not), and finishing a game together counts for teamwork.
- **Coach Bo** lives in the Game Hall (a door on its west wall; he warms up on kite hill at 7 and stands by the
  hall's open front 8-20). Talking to him: the first time he explains the passport; then he hands out the
  stamps you earned (each with its genre card, 10 coins a stamp), cheers for finished trials (25 coins), and
  asks: *What should I try next?* (a suggestion that builds on what you learned, e.g. Sky Hop before the hop
  trails, the caves and Lighthouse Caves, with the way there on the map), *Give me a trial!*, *Which arcade
  game?* (one of the Game Hall's classics, with his line about it), *Kinds of games* (the passport's cards) or
  *Bye*. He has a Friends-book page, a map marker (📣, "!" when he has stamps to hand
  out) and his own voice. The map stars his suggestion (⭐ "Coach: try this next"). Nothing is ever locked or
  forced: every place stays open as before.
- **The parent page:** in a menu (the start screen, the island's menu or a game's pause menu) hold **View +
  Start** on a gamepad or **H** on a keyboard for 3 seconds (a ring fills). One page per profile (the stick or
  ←/→ switches): time played per day for the last 14 days (by game in the bar's tooltip; idle minutes do not
  count), the genres and skills, the most played games, the trials done, the "Help me play" settings that are
  on, the help offers taken and the skipped parts. Esc, H or a gamepad's B closes it. Everything is read from
  this browser's storage; nothing leaves the device.
- **The map** (the journal's first tab, and its own button: **M** on a keyboard, the **View** button on
  an Xbox pad, Create on a PlayStation pad, − on a Nintendo pad; the same button or B / Q closes it; on the
  island View is only the map button, never the pause menu: `input.js` menuByView, `main.js`). A
  drawing of the island from above (the land, the river, the paths, the pier) with pictures on it, and a
  legend beside it: **you** (an arrow in your color, pointing the way you face); every **place**: the games
  (a ✨ on the ones you have not tried yet, a 🔒 and the reason on locked ones; the burrow only once
  Mumble has shown it), the game hall, the island's mini-games (skipping stones, the kite stand, the three
  hop trails, the dive boat once you have the suit), your home, Rosa's store, the museum, the café, the
  school house, the Party Pier ferry, the boat to Shell Isle (once you know the way), the barn and the
  greenhouse once they are fixed, and the homes of Aunt Hazel, Pip and Mumble; every **villager where they
  are right now** (a face in their color; a red "!" for those who want to talk or have a quest, 💤 at
  their home when they sleep); and **today's activities** with a yellow glow: the festival, the day's
  surprise (Marlo's cart, Skye's balloon, the bottle on the beach, the dig spot from its map), today's crab
  that needs a hand (only listed when it is on the other island or in the dive), the crab dance, ripe crops on the field and in the greenhouse, animals waiting (hungry,
  eggs, milk or a pet today), letters in the mailbox, leaf piles in autumn. A **Today** list sums them up
  (also things without a place: a meteor shower anywhere tonight, a chest you found that has filled up
  again). On **Shell Isle** the map is Shell Isle's own: the boat home, Shelby's shell house, the palms
  with coconuts, the berry bushes, tide pools with a find and treasure spots for the week, crabs, and who
  is there. **Secrets are never shown**: the five hidden areas and their chests (also after you found
  them), Shell Isle's hidden cove (drawn as beach), Skye's lost goggles and quest finds you are looking
  for. The stick (or the D-pad, or the mouse) moves a ring; it snaps to the nearest picture, whose name
  and a short line ("not tried yet", "asleep at home", the lock's reason) show in a card beside the map,
  and the name is read aloud once the ring rests there (read-aloud on: the map is help). **[OK] (A, E or
  Space, or a click) picks it as the target**: the map closes and a small **arrow** at the edge of the
  screen points toward it (with its picture), sitting over it once it is on screen, until you get there
  (a fanfare and "You are there!") or turn it off ([OK] on the same picture again). It follows villagers
  and crabs as they move, it is kept when you come back from a game, and a target on the other island
  points to the boat first. No mini-map. On the island, M opens the map instead of switching the sound:
  the island's menu has **Sound** on/off.
- **Friends book** (the journal's first tab): a page per villager: picture, hearts, birthday, the
  gifts they love, like and dislike (filled in when you give that gift, or when a friend mentions a
  favorite while chatting, one per heart), where they are right now and what comes next with them
  (quest, story, heart event or request). The stick or the arrow keys turn the pages, each page is read
  aloud, and the last page shows the farm animals' hearts.
- **Fishing:** Grumbleton gives you a rod. Cast with B, wait for the bite (B), then reel in by
  pressing B in the green zone (C lets go); 16 fish by place and real time of day (river, pier, shore and the dive boat),
  with a fish log of pictures. The town pond south of the square is fresh water, not joined to the sea: it gives
  the still-water river fish (minnow, carp, catfish, koi), never sea fish.
  Each kind has its own way on the line (`move` in `sea.js`, `act()` in `fishing.js`): some dash and rest, some swim off
  with the green, puff up, hide in sand or ink, light up only now and then, or leap (the green blinks first). The gold line
  in the middle counts double, the shy ones nibble before they bite, now and then a **big one** bites (one more hit, counts
  as two), and the log keeps the length of your biggest of every kind.
- **Diving:** from the dive boat, swim a side-view sea: pick kelp and clams, open treasure chests and
  catch sea critters with a bubble net. Air never punishes; running out just pulls you up with your
  haul. Flippers and a big tank open the coral reef and the deep trench; a sea lamp opens a dark
  glow cave, and a scooter swims faster.
- **What happens down there** (`src/scenes/solo/divefun.js`): collecting is calm, and these ask something of you.
  **Tilda the turtle** races you ([B] next to her) over six courses, each with one new thing to know about water
  (`diverace.js`): the rings, breath (a kick costs one of three bubbles, a ring gives one back), a stream that carries
  you, whirls that hold you back, rings that dance, and a last one there and back with all of it. First through the last
  ring wins; a missed ring gives Tilda the push, and a lost race says what cost the most. Everybody races at the same
  speed whatever they own, the air waits, and each win hangs a pennant under the dive boat. On every other dive an **ink-squirting octopus** comes for your bag:
  net it on the way in (it dodges the first bubble), or follow it and keep your eyes on the pot it hides in while the
  pots swap places. Find it and you get everything back and some coins; lose it and it keeps up to three things.
  In the trench the **gulper** charges at you: get out of the way, and while it is dizzy from the rock wall, tickle it
  with a bubble net. After three laughs it spits up its treasure and is your friend for the rest of the dive; being
  swallowed costs six seconds of air and a burp. **Air bubbles** rise from the floor and give seven seconds of air.
- **Night dives:** the sea follows the island's clock. From 17:00 it gets dim, from 21:00 to 4:36 it is
  dark, and it is light again at 7:30. In the dark you see a circle of light around you: a small free
  headlight, or a big circle with Rosa's sea lamp (the glow cave still needs the lamp). Glowing critters
  only come out at night (20:00 to 5:00): lanternfish in the open sea, glowing jellies, sparkling plankton,
  and two night finds, the **moon jelly** and the **glow shrimp** (in the fish log and the museum with a 🌙
  "only at night"; the night fish in the log have the moon too).
- **The Driftwood Café:** repair it with wood and coins, cook 12 dishes from crops and fish, and serve
  guests at the counter (8:00 to 22:00): the right dish in time gives coins, tips and friendship.
  **Seaweed cakes** (2 seaweed and a carrot) replace the old crab cake, and the seafood platter is clam,
  shrimp and squid (no lobster). It gets **busier with every evening** you serve (6 to 14 guests, closer together and less
  patient): a **gull** lands on the counter and takes a dish unless you choose its place and shoo it, some visitors only
  say what should be in the dish, and right dishes in a row make the tips grow (a wrong one starts the row again).
  An evening is **won or lost** (`cafetable.js`): a wrong dish, a guest who gives up or a plate gone cold is a complaint, and
  the third closes the café (what you earned is yours). With 5 dishes or more it ends with the **last table**: three friends who
  say what they want once, all together, and then the bubbles close. By evening they also change seats (the dish goes with the
  guest), eat together (all three plates before the first gets cold), or one thinks again; from the seventh evening two of these at
  once. One to three courses, by the food you brought. A happy last table leaves a bonus and hangs a paper lantern outside for good.
- **Animals:** Aunt Hazel's barn quest (15 wood and 10 stone) brings two chickens; Rosa then sells
  more chickens, a goat and a cow. Zap tall grass for hay and put it in the trough; each real day an
  animal with hay lays an egg or can be milked (no hay just skips the day, nothing gets sick). Pet each
  animal once a day for up to 5 animal hearts. Eggs and milk add four café dishes (16 in total).
- **Building and decorating:** zap ore rocks for stone, trees for wood and tall grass for hay and fiber. The
  workbench by the cottage crafts 12 yard pieces and furniture, upgrades the cottage (porch and a
  second room) and has a decorate mode: the stick moves a cursor over the grid, B places or picks
  up, A turns (hold A for the next thing), C ends. The front door leads into the cottage,
  which you decorate the same way. Decorate mode starts right where you are, anywhere on your land and inside the
  cottage: **Decorate** in the island's menu, a thing in the bag panel's *Things to place* row (below the hotbar),
  or the workbench. Inside, the room's grid takes furniture (bed, table, chair, rug, bookshelf, quilt, pictures)
  and small keepsakes; outside, the yard takes yard pieces and keepsakes (old saves keep every piece where it
  stands). The workbench has a sign with a hammer and a map marker (🔨), and while you have things to place and
  have never placed one, a task says how.
- **Walkways (playtest round 3):** short, obvious ways past buildings stay open: the well and its barrel stand
  against the field fence (a wide lane runs between the field and the greenhouse), the café has a boardwalk along
  its front over the water's edge and its specials board stands off the beach, and the cottage's flower bed and lamp
  leave a lane on both sides of the house. Old saves: a yard piece that now stood under one of them moves to the lawn.
- **The trophy shelf:** game trophies and the prizes games send by mail (the lighthouse lamp, the kite, the
  banner, the mech statue, the pillow fort, the golden fish...) stand on a tall shelf against the cottage's back
  wall, not in the yard. [B] at the shelf opens a close-up: the trophy turns on a glowing ring, its name and
  where it came from are shown and read aloud, the stick or the D-pad goes to the next one, [C] goes back.
  Trophies still to win wait as a "?" with how to win them. New trophies go straight onto the shelf. Old saves:
  trophies in the yard or in storage moved onto it (a letter from Aunt Hazel says so), and anything that stood
  in the greenhouse or on the way to its door moved to the lawn west of the cottage.
- **Island life:** friendship goes to 10 hearts with new heart events at 6 and 8 (Pip's rocket
  launch among them). A calendar board in the square shows birthdays (gifts count double),
  rainy days (about one in five; rain waters the crops) and the festivals (see Seasons below).
  Friends send letters with small gifts and come to the café as regulars with double tips.
- **Rewards from games** arrive as letters in the mailbox: decorations, seeds, trophies and a pirate
  flag for the house (Bean Brigade sends a bug plushie for Clover Isle and a mech statue for the
  whole campaign; Pillow Keep Solo sends a pillow fort for Big Teddy and a golden feather for the
  Sleepy Sheep).
- **Seasons (one per real week):** spring, summer, autumn and winter take turns week by week (weeks
  start on Monday). Each season has its own look (blossoms, bright summer, orange leaves, snow on the
  ground, roofs and trees and an icy river rim), its own crops (14 crops; radishes and carrots grow all
  year, the rest only in their season outdoors; planted crops never wither) and some seasonal fish and
  dive critters (the fish log shows when). **Festivals are two weekends a month** (Saturday and Sunday, so a
  festival weekend comes every second week or so): the **Fishing Derby** on the first weekend of the month (the
  first Saturday and the Sunday after: never two in a month) and **the season's festival** on the third
  weekend (the third Saturday and the Sunday after; the season of that week): the Spring Planting Fair (plant 5
  seeds for Rosa), the Summer Beach Day (find 4 shells for Pip), the Harvest Fair or Lantern Night. Months are
  not whole weeks, so the third weekend's season moves on: every season's festival comes round two to four
  times a year. The time machine's "next festival" finds them.
  In winter you can ride a sled down kite hill (hot cocoa for the first ride each winter week; the hill is new for every
  ride and gets more on it as you get better: snowmen whose hats you can take from a snow bump, flakes up in the air, spins,
  and a snowball that rolls after you), and
  snowy days water the crops like rain. The calendar board colors the weeks by season.
- **The island grows:** the museum east of the square (donate fish, sea finds and crystals to Curator
  Hoot; 46 pieces: 22 fish, 13 sea finds and treasures, 6 crystals and a **Crab friends** wall of 5 that
  fills itself as you help crabs; prizes at 5, 10, 20, 30 and all 46; crystals come from Lighthouse Caves and Crystal
  Caves letters, the glow cave and Shell Isle), the greenhouse (Aunt Hazel's fourth quest; anything
  grows inside in any season; before it is fixed its sign says what it takes and from whom (3 hearts with Aunt
  Hazel, then 20 wood, 10 stone and 8 fiber), and from 3 hearts a task and the map say so too; nothing spawns or
  is placed in it or in front of its door), sprinklers (water their 8 neighbours) and scarecrows (sometimes an
  extra crop) from the workbench, and Shell Isle: a sea chart in the glow cave lets Grumbleton sail
  you there from the end of the pier. It has tide pools, palms, wild berries, treasure to dig, a
  hidden cove with its own fish, and Shelby the hermit crab, who visits Crab Cove on weekends (10 to 18).
- **Crab friends:** crabs, snow crabs and lobsters are never caught, sold or cooked: they are friends who
  sometimes need a hand (they never pinch, never get hurt). **One crab needs a hand each real day** in all
  (it was up to eleven): its trouble and its place take turns by date (`todaysCrab()` in `crabdata.js`):
  a crab flipped on its back (B turns it over), a crab tangled in seaweed or an old net (B three times), a
  family of three lost baby crabs who follow you in a little parade to the glowing ring where their family
  waits, or a hermit crab who has outgrown its shell; on the main island's beach and pier, on Shell Isle
  (once you have the sea chart) or in the dive (once you have the suit). The trouble changes every day
  (flip, free, home, shell) and the place with it, so in 12 days every trouble comes to every place (in the
  dive a shell day is a lobster in a net; with only the main island open, every crab is there). In winter
  weeks the crabs on its back or in seaweed are snow crabs, and a crab in a dive net is a lobster, so the
  museum's Crab friends wall still fills over time. A place that opens during the day does not move
  today's crab. Shells to find lie on the sand every day (two on each island, one in the dive). The task
  list says where today's crab is ("Today's crab: lost baby crabs on Shell Isle"), the map shows it where
  you are and lists it in its Today list when it is on the other island or in the dive, and the Friends
  book's crab page names it (or that it is happy again). Helped crabs say thank you with a
  shell, a piece of sea glass, a pearl or a big shell. **Hermit crabs** (Pebble, Biscuit, Noodle, Dot,
  Bubbles, Sandy, Coco and Wiggle, one or two waiting each day) want a big shell: a spiral shell or a conch
  (on the sand, in the dive, as thanks from crab families) or one crafted at the workbench (castle shell,
  teapot shell, lantern shell, flower shell, each from a sea shell and a few things); they wear it and show
  it off, and move to the cove. **Crab Cove** on the east beach grows with the crabs you help: a sign and a
  pool (0), a sandcastle crab house and a crab family (1 crab, +30 coins), shell houses and flags where the
  hermit crabs live (4, +50 coins and a spiral shell), a dance ring and shell lanterns (9, +80 coins and a
  golden crab statue for the yard) and a shell palace with a crab band (16, +150 coins and a big crab
  plushie); at one crab a day that is the first day, then about four, nine and sixteen days (it was 1 / 5 /
  12 / 25; saves keep the level they reached and get the rewards of a level the new numbers give them). From level 3 the crabs dance on weekend evenings (17 to 20) and on full moon nights (19 to 23):
  B joins the dance (25 coins and a shell once a day). **Crab friends** (Ruby the red crab, Frost the snow
  crab, Captain the lobster, Tiny the baby crab and every hermit crab you helped) can follow you, one at a
  time, chosen at the cove's sign: they scuttle behind you, keep clear of doors, dance when you jump, wave
  when you stand still, answer your emotes, dig up a little treasure on the sand (three times a day) and wait at your cottage at
  night (21 to 6). The Friends book has a Crab friends page (how many you helped and how, the cove's level,
  the museum wall, the hermit crabs and their shells, who comes along), and Shelby talks about your crabs.
  Old saves: crabs in the bag go home to the sea with a thank-you letter from Shelby that brings the coins
  they were worth and a big shell; crab cakes become seaweed cakes; crabs given to the museum stay on the
  Crab friends wall.
- **Polish:** Pip's camera (photos become postcards in the mailbox and an album of the newest 12),
  a three-minute fishing tournament against Grumbleton (Wednesdays, or any day at 5 hearts; his "!" for it only on Wednesdays and the first 5-heart day, though he asks whenever you talk; he gets quicker each time you win, and in the last 45 seconds every fish counts double), a
  specials board in the café (up to 4 dishes that sell for more and are ordered more often), and baby
  animals (happy hens hatch chicks, happy cows and goats have a baby; babies grow up in 3 days).
  Pop-up messages wait in a queue (one at a time, shorter while more wait, paused under panels; in the Game Hall they show under the clock, clear of the cabinets' name tags), and decorate mode has
  a free cursor that the stick moves.
- **The lighthouse story, "Why did the lamp go dark?":** after the tutorial, once Keeper Bram has two
  hearts or you have visited Lighthouse Caves, Bram writes that his lamp went dark (from then on it stays
  dark at night until the story ends). Six chapters, each with a short read-aloud opening scene (friends
  pop in next to you, the view slides to them or tilts up to the lamp), a small quest, and a closing scene
  with a reward; a letter then says who to see next. The task list shows the next step (📖) and the
  calendar board shows the chapter. 1 *The lamp went dark*: ask Hazel, Rosa and Grumbleton about that
  night. 2 *Down in the caves*: find a crystal in Lighthouse Caves. 3 *The moon lens*: Hoot's book sends
  you to Shelby on Shell Isle (Grumbleton learns the way if you have no sea chart yet), who trades her
  window lens for two coconuts. 4 *The pudding gear*: finish the first part of The Secret of Pudding
  Island to get back the gear Grumbleton traded for a pudding. 5 *The green glow*: fly one Sky Hop level
  with Pip, follow the glowing crumbs to the meadow and find out who borrowed the old crystal (Mumble, who
  was scared of the dark; he keeps it as a nightlight). 6 *The Lamp Festival*: wood and stone for the
  stairs, invite four friends, then a night festival with everyone (Coach Bo too, with a line of his own; lanterns, music, fireworks, the lamp
  lights up) and a mini lighthouse for the yard. Game steps read the games' saves and count at once if you
  already got there earlier. Afterwards a long beam sweeps every night, with a path of light on the
  ground and the water.
- **The lighthouse top:** after the festival the little door on the side of the tower leads up. The view
  is your own (the stick walks around the lamp, names float over the places), and Bram's telescope shows
  a night sky (Pip's star filter makes it work in the daytime too) with eight star pictures: center one
  in the ring, look closer and pick its name from three funny ideas. Each gives coins, all eight a star
  globe.
- **B4 polish:** the boat trip to Shell Isle swings the view from the island you leave to the one you
  sail to, with lighter fog, buoys, gulls, a waving seal and the dolphin (the gulls flap and glide with
  spread wings, bank into turns and land on posts, barrels and the sand with folded wings; at night they
  sleep perched); in winter the paths and the
  field turn snowy and every roof has snow (Shell Isle stays warm and sunny); Shelby comes to the café as
  a regular at 3 hearts (seaweed salad) and writes letters like the other friends.
- **Jumping:** [A] (Space) jumps about a meter high and three meters far, and the island has height now:
  you stand on stumps, crates, barrels, logs, rocks, ledges, the lookout deck and the game hall roof, walk off
  edges and fall down (never any damage; the camera follows the height smoothly at the same distance as
  before). On foot you never walk into water or up a steep bank; jumping over water is fine, and landing in
  it (or falling off a hop trail) is a little splash and puts you back where that hop started. Forgiving: a
  jump still works a moment after walking off an edge, and a press just before landing jumps again. Up on a
  roof or a ledge only what is up there answers [B] (a chest, a bell), not the doors and villagers below.
  **No invisible walls:** whatever stops the bean is drawn (the cliffs have a rocky face and no foothold: land
  on it and you slide down, so no hopping or creeping up them; benches, boards and posts block exactly where
  they stand; water edges; the boulders at the plunge pool and the spring). Up on the cliff tops there are only
  the grove (by the hidden steps behind the waterfall) and the lookout (by the Cliff Climb), each closed in by
  walls of tall boulders, twice a bean's height and taller than any jump, that come up the cliff face and run
  along the top (`CLIFF_WALLS` in `hopdata.js`): the grove between the upper river's bank and a wall out to the
  sea, the lookout in a U behind the deck. You get down by walking off the edge. **Never
  stuck:** gaps between props are either a bean wide or closed, and if the bean ever ends up wedged somewhere
  anyway, pushing the stick for a moment pops it out to the nearest free spot. **See-through:** tall things
  between the camera and the bean (a balloon, a house, a tree, the lighthouse, the waterfall) thin out around
  the bean while they hide it. Nothing that spawns (a visitor's balloon, the merchant's cart, a dig spot, a leaf
  pile) lands on a door, a path, a trail or a thing you use (`spotClear()` in `map.js`).
  - **Stepping stones:** across the river south of the bridge (they appear once the old bridge is fixed, as a
    shortcut to the west bank), and across the new pond south of the square (stones and lily
    pads).
  - **Hidden areas,** each with a treasure chest (the first find has a yard decoration, coins and seeds; the
    chest is saved as found). **The secret grove** behind the waterfall: the upper river runs from a spring of
    boulders on the cliff top, arcs over the lip and falls into the plunge pool; hop over the pool, through the
    falling water into the slot behind it, up the wet rocks in there and out onto the cliff top, to a glade with
    glowing mushrooms (walk off the cliff edge to get down). **Gull Rock** off the beach (east of the dock): small rocks in the sea up to a ledge,
    the precise one. **The game hall roof:** a stair of crates by the east wall (Pip's lost toolbox, found
    once). **The hollow tree** between the barn and the café: a root, a mushroom shelf and a branch up into the
    hollow. **The tiny islet** west of the dock: stepping stones out into the sea, a palm and a chest. The
    grove, Gull Rock, the hollow tree and the islet chests fill up again every Monday (coins and seeds of the
    season); friends drop hints in their chats about spots you have not found.
  - **Puzzles in the world** (`solo/puzzles.js`): five of the hidden chests get a **puzzle lock** now and then
    (once you have found the chest), and three new **doors** stand around the island with something worth
    finding behind them: an old door in the cliff behind Aunt Hazel's cottage (north), a round door in a mossy
    boulder on the east shore, and a little door in a giant stump in the west wood (once the bridge is fixed).
    Each is a one-screen version of a Game Hall classic with a set goal, short (well under two minutes) and
    played right there over the dimmed island: the cliff door a maze, the hollow tree sleepy lanterns, the
    boulder door a tune of five bells, the islet crates to push, the grove three rows of blocks (keep the well
    open for the long piece), the stump door a small wall of bricks, Gull Rock eight berries for the worm, and
    Pip's box on the hall roof three space rocks. **Special, never crowded:** a new one appears about once a
    week, on a quiet day of the week (no festival, surprise or rare event), never while another one is still
    waiting, in an order that goes round the map; one that cannot be reached yet lets the next one go first;
    all from the date and the save. The waiting one has a puzzle lock floating over it (a slow bob, no
    blinking), a 🧩 on the map and a toast the day it comes. [B] tries it, [C] leaves it for later. Solved:
    the lock clicks open, coins and a keepsake for the yard (an old miner's lamp, a sleepy lantern, a bell
    chime, a ship in a bottle, a toy block tower, an acorn lamp, a wiggle worm plush, a glowing space rock),
    some with seeds or coconuts; the last one also brings the **puzzle trophy** to the shelf. Help me play
    applies (forgiving timing, game speed...) and after a few tries a **skip** is offered: the lock opens
    anyway with the reward, it is marked skipped (the parent page lists it) and it can be played again, like
    every lock. A lock played again **turns harder** each time it is solved, in five steps (a bigger maze, more lanterns,
    longer tunes, stone bricks, ice and iron rocks, mirrored crate boards), with coins for each step and 300 for all eight
    at the top. Measured over 8 simulated weeks (tests/arcade/puzzles.test.mjs): eight puzzles, one a week,
    3 to 11 days apart (7 on average), all on quiet days, none while one waited.
  - **Hop trails with a timer:** the **Stump Hop** (easy, the meadow east of the launch pad), the **Barrel
    Run** (crates, barrels and a wobbly plank by the dock; its start flag stands beside the beach road) and the **Cliff Climb** (tricky: rock by rock up
    the cliff north of kite hill to the **lookout** deck). [B] at the start sign: 3, 2, 1, go; land on the
    last top to ring the bell. Best times are saved; falling off puts you back on the top you jumped from
    while the clock runs on, and every top you reach is a checkpoint (off the trail any other way, you pop
    back on the last one). **Pip races you on the Stump Hop and Grumbleton on the Barrel Run** (when they are
    up and about): they hop the trail beside you, and every time you beat them they get a little faster.
    Ringing all three bells brings a golden bell for the yard. There is a bronze, a silver, and a gold medal on each
    trail (the sign says what the next one takes). Once you have a time, golden feathers hang over every other hop, out
    to the side: each one takes half a second off the clock. When you run alone, your best run comes along as a
    see-through bean (`save.hops.ghost`, ten places a second).
- **The festival games** (`festgame.js`): on each season's festival its host (Rosa, Pip, Hazel, Bram) asks at the end of
  their talk whether you want to play. Things come down by rings on the square (or the beach), and you and three villagers
  run to catch them for 45 seconds: a point each, three for a golden one, minus two for the one to leave alone (a red
  ring). A jump reaches higher than the villagers do. The twists: gusts of wind at the Planting Fair, balls that bounce
  once more on Beach Day, pumpkins that roll on at the Harvest Fair, and lanterns that rise instead of falling on Lantern
  Night. Every win makes the villagers a little quicker; the prize (coins and something of the season) comes once a day,
  and you can play again as often as you like.
- **Daily surprises** (by date, the same for everyone; about one non-festival day in four has one): a **meteor
  shower** at night (20-24, not on rainy days): star bits fall near you, catch them, two at once if you
  jump and catch one in the air; **Marlo the traveling merchant** by the square (9-18) with three odd
  things a day (mystery seeds, a single sock, a golden acorn, moon cheese, a rubber duck pond, a cloud in a
  jar, a music box, a jar of star bits); a **hot-air balloon** lands on the open meadow east of the
  museum (10-17) with **Skye the explorer**, whose goggles blew somewhere you have to hop to (a little balloon
  for the yard the first time); at five Skye climbs in and it lifts off and drifts away (it is never there at
  night); a **bottle on the beach** (6-21) with a **treasure map**: the X shows where to dig. `surpriseOn(date)`
  (`calendar.js`, re-exported by `surprise.js`) says which. Never on a festival day (one special thing a day), and
  never on a rare event's day.
- **Island mini-games** (`games.js`): **skipping stones** at the pile of flat stones on the beach (aim with the stick,
  press [B] when the bar is in the green for up to 7 skips, then press [B] each time the ring on the water closes: every
  good press is one more, up to 25, and the last skip, in slow motion, can be saved once; bells on three buoys, somewhere
  new each time, give two more; a record brings coins); **kite flying** at the kite stand on kite hill (thirty seconds:
  a point for each second in the ring of wind, two for a star, which is always outside it; a better best gives a new kite,
  and with it a gull that flies across and then gusts); **hide-and-seek with Mumble** (he asks when you talk to him, once
  a day from four hearts on: count to five, then find the giggling bush at the meadow within a minute; after the first
  time a frog may rustle in another bush, and later Mumble runs to a new bush when you come near, and only the leaves
  show where; quick finds bring coins); a **snowball fight with Pip** in winter weeks behind two snow forts on the meadow
  south of the road ([B] throws, with only a little aim help, so lead her; a ring on the snow shows where hers lands:
  step out of it or jump; three hits in a row make a huge snowball worth two; for each fight you win she gets quicker,
  throws three at a time, and sends a big one rolling); **leaf piles** in autumn weeks: jump into one and it bursts, some hide coins, a golden acorn,
  seeds or a striped sock.
- **Little spots everywhere** (the emptier parts of the island got something too): a picnic with a bench by the
  pond, a wildflower meadow south-west of the square with a **wild berry bush** ([B]: two wild berries, once a
  day), a fairy ring of standing stones and mushrooms, a bench with a sea view by Crab Cove, a birdbath by the
  garage path, a woodpile under the cliffs north-east of the store and a sandcastle on the beach (`SPREAD` in
  `map.js`).
- **Villagers play with you:** they **wave** when you jump near them; **Pip plays tag** (from four hearts on she asks once a day; catch her, then
  she chases you; up on a stump she cannot get you); stand still at a view spot (the lookout, the bench on
  kite hill, the bench by the lighthouse, the end of the pier, the islet) **at sunset** (17:30-20:30) or **on a
  clear night** and a friend comes over to watch with you (once a day each); and every day one villager asks
  for help with **a small fun task**, always up somewhere you hop to: Aunt Hazel's hen on the Stump Hop,
  Mitten on the Barrel Run, Pip's model rocket on the game hall roof, Grumbleton's hat on Gull Rock, Keeper
  Bram's glass float on the cliff path, Curator Hoot's book on the hollow tree's branch. Pick it up with [B]
  and bring it back.
- **Controls (solo island only).** A gamepad uses the island layout (the dive too): **A jumps**, **X is
  the one use button** (the held tool or seeds, talking, picking up, shipping, mail, doors, shops and
  knocking; a villager you face wins over the field), **B is back** (it closes panels and never uses or
  picks anything; out in the world it does nothing), the **D-pad picks the hotbar slot (left/right)**,
  **opens the bag (up)** and **the journal (down)** (it does not walk), **Start opens the menu**, Y opens the
  emote wheel, and RB switches the behaviour mode once Coach Bo taught you one (R on a keyboard; see *Odd adventures*). The keyboard stays Space / E / Q: Space jumps, E uses, `Esc` opens the menu and is one step
  back in a panel (Q does both too), Tab the bag, F the journal, 1–9 the hotbar; help is in the menu. A new controller pressing jump takes
  over. The menu has Keep playing, Play together (the shared island, like the ferry), Change player (the profile picker), Read aloud
  on/off, Characters (speak or babble), Sound, Language and Help, so a gamepad reaches every setting. The
  Friends book is in the journal now, not in the menu.

  | Solo island | Gamepad (Xbox / PlayStation) | Keyboard 1 |
  | --- | --- | --- |
  | walk | left stick | W A S D |
  | jump | A / ✕ | Space |
  | use, talk, pick up, go in, knock | X / □ | E |
  | back, close a panel | B / ○ | Esc or Q |
  | hotbar slot | D-pad ← → | 1–9 |
  | bag | D-pad ↑ | Tab |
  | journal | D-pad ↓ | F |
  | journal tabs | LB / RB (L1 / R1) | 1–6, `[` `]` |
  | map | View (Create, −) | M |
  | menu (out walking; an activity: the pause) | Start (Options) | Esc or Q |
  | help | the menu's Help | the menu's Help |
  | emote wheel | Y / △ | G |
  | behaviour mode (once Coach Bo taught you one: Normal → Sporty → Sneaky) | RB / R1 (R on a Nintendo pad) | R |

- **The bag, the hotbar and the cottage chest** (like Stardew Valley): the 9-slot hotbar at the bottom is
  what you hold (keys 1–9 or the D-pad left/right; an empty slot means empty hands). The bag panel shows the bag rows (9 wide)
  above the hotbar; it starts with the hotbar and 2 bag rows (27 slots), and Rosa sells a Bigger backpack
  (250 coins, a 3rd row) and then a Huge backpack (750 coins, a 4th row). New things go onto the same thing
  already in the bag, else into the first free slot (hotbar first); a full bag sends them to the cottage
  chest with a toast, so nothing is ever lost. A tool you are told to hold right away (Wendeline's wand, Grumbleton's
  rod, Tinka's magic ball: `save.js HAND_TOOLS`) always goes to the hotbar: its first empty slot, else the last slot's
  stack moves to the cottage chest to make room (a toast says so; the owner's decision after the play-test). The **storage chest** stands in the back right corner of
  the cottage (36 slots, it grows a row if it ever overflows): use it to open the same panel with
  the chest above the bag. The name and sell price of the thing under the cursor or mouse is shown.
  Shops, the shipping bin, gifts, the café, the museum, crafting and quests use what is in
  the bag (not the chest). Old saves: the old list fills the hotbar, then the bag rows, the rest goes
  into the cottage chest.

  | Bag panel | Mouse | Keyboard | Gamepad |
  | --- | --- | --- | --- |
  | open / close | – | Tab / Tab or Q | D-pad ↑ / B |
  | move a stack (empty slot: move, same thing: merge, other thing: swap) | drag it | WASD or arrows move the cursor, E picks up, E puts down | stick or D-pad moves the cursor, X picks up, X puts down |
  | move across at once (bag ↔ hotbar, or bag ↔ chest) | right click or shift+click | Space ([A]) | A |
  | pick what you hold | click a hotbar slot | 1–9, or the cursor on the hotbar | the cursor on the hotbar |

  In panels the island's use button does the thing and its back button closes; on a gamepad A also
  does the thing (so A picks and B goes back everywhere). Below, "use" is E / X and "back" is Q / B.

  | Mode | jump (Space / A) | use (E / X) | back (Q / B) |
  | --- | --- | --- | --- |
  | Walking | jump | use, talk, go in, knock | keyboard: the menu (gamepad: Start) |
  | Emote wheel (G / Y while walking) | – | – | gamepad: close (Y too); keyboard: G closes; the D-pad, stick, arrows, WASD or 1–4 play heart / wave / dance / laugh |
  | Dialog | next / pick the highlighted answer | next / pick the highlighted answer | keyboard: answer "no"; gamepad: next on a plain line, nothing on a question |
  | Bag (see the table above) | move across | pick up / put down | close |
  | Journal | – | keyboard: close | close |
  | Map (journal) | pick the target (A; Space on a keyboard) | keyboard: pick the target | close (M / View too) |
  | Letters, album, treasure map | close | close | close |
  | Menu | pick (left/right switches a setting) | pick | close (Start too) |
  | Pip's gadget bench | gamepad: build | build the upgrade | close |
  | Shop | gamepad: buy or sell one | buy or sell one | leave |
  | Fishing | gamepad: as use | cast, hook, reel in the green | let go / close the result |
  | Café stove, specials board, workbench, museum, Crab Cove sign | gamepad: as use | cook / special on-off / make / donate / choose a crab friend | close |
  | Café service | gamepad: serve | serve | close the café |
  | Decorate | turn (hold: next thing) | place or pick up | done |
  | Photo mode | gamepad: click | click | back |
  | Lighthouse top and telescope | gamepad: as use | telescope / look closer | climb down / back |
  | Sled | hop, ride again | spin in the air | get off |
  | Diving | kick (swim faster for a moment) | pick up, open, help or wave to a crab, climb out, or the bubble net | swim up to the boat |
  | Hop trail | jump | (at the sign: start, race) | keyboard: the menu |
  | Skipping stones | – (stick aims) | throw (when the bar is green), then once at each touch | stop |
  | Kite flying | – (stick steers the kite) | – | stop |
  | Snowball fight | jump (over snowballs) | throw | keyboard: the menu |
  | Hide-and-seek | jump | look in a bush | keyboard: the menu |

### A livelier island (each visit differs from the last)

The solo island is the main game, so every real day should bring something new, but never too much of the
same (the owner's budget): **at most one special world thing a day** (a festival, a daily surprise, a rare
event or a drama's big moment), one week-long project at a time, one villager conversation at a time and
only a few a day, every reaction to you said once by one villager, and one tomorrow hook at a time.
`tests/lively/density.test.mjs` checks these budgets over eight simulated weeks of daily visits (see
`tests/README.md`). Measured over the eight weeks from 16 November 2026 (a child who saved an event four times
and stayed away 13 days): of 43 visited days, 24 had one special thing (5 festival days, 11 surprises, 6 rare
events, 2 drama climaxes; 4 of them late plays), never two, and 19 were ordinary (44 %); by the calendar alone
those eight weeks are 50 % ordinary and a whole year 53 % (festivals 13 % of days, surprises 20 %, rare events
14 %), before the dramas' big days. Dramas reach their big moment 4-8 days after they start; about 1.1
conversations heard a day (at most three), none again within four weeks; no reaction or Today text again within
three to four weeks; one project (eight over six months) and one hook at a time. With the odd-adventure round in it
(*Odd adventures* below): the same 24 special days by those kinds; the round's new things arrived on 4 of the 43 days
(never on a special day or a new puzzle lock's day, at least 9 days apart), no creature yet, a puzzle lock appeared
on 1; counting arrivals as special too, never two on one day, and 14 days (33 %) had nothing new at all.

- **The Today board** (`today.js`): the first time you walk about on a new real day a card shows up to
  **three things that are new today**: a rumor (something coming: a festival or a birthday tomorrow, Marlo's
  cart bells, a storm Grumbleton can feel in his knee), a visitor (Marlo, Skye, a ghost ship tonight) and
  something that changed (a festival, a season's first day, a birthday, a drama or a project moving on, what a
  storm washed ashore, the egg by your door wobbling). It only tells what really happens, so a quiet day
  shows fewer things, never filler; the same text never comes back within three weeks (another wording, or
  it is left out). Deterministic by date for the same save. [OK], [B] or [C] closes it (read aloud by the
  narrator). The journal's **Tasks** tab starts with **Today** and tomorrow's line; things with a place
  are marked on the map's Today glow.
- **A new island's first three days** (the day the profile's island was made and the two after it, `S.born`,
  `calendar.js newcomer`): no seasonal mystery (Hoot keeps the torn page), no villager's small fun task and no
  tomorrow hook, so the welcome, the farming steps and meeting everyone come first (the owner's decision after the
  play-test). The calendar's festivals and the day's crab stay, and no puzzle lock comes while the farming steps run.
  Islands made before this have no `S.born` and are never new.
- **Tomorrow hooks** (one at a time, a few days apart): a **speckled egg** in a basket by your cottage
  (Aunt Hazel left it) hatches the next day ([B] at the basket: a chick for the barn, or a duckling that
  waddles off to the river and leaves a shell); a **mystery pot** opens the day after tomorrow into a
  moonbell, a sunburst daisy or a star lily (a bouquet and a seed or an acorn); a **letter from Marlo or
  Skye** says on which day they come, and they do (`surpriseOn` already knows). An egg or a pot left alone for two days
  after it is ready resolves by itself (the chick finds the barn), so a hook never waits forever. The menu shows a
  **Tomorrow:** line under its title, and walking into the cottage in the evening says it once.
- **Saving a coming event for later** (`lock.js`, for children who cannot play that day): the journal's
  **Coming up** tab (the last tab, key 8; read aloud as help) lists what can be saved in the next two weeks:
  festival weekends (the Derby and the season's festival), tomorrow's rare event **when the Today board warned
  about it** (Grumbleton's aching knee, Bram's fog, Hazel's fussing hens or Pip's weather gadget). About two
  rare events in three are warned the day before (`rareWarned(date)`, by date: 68 % over two years); the rest
  arrive unannounced and cannot be saved and a visitor announced by letter (Marlo, Skye).
  Not the dramas' big moments and not the daily surprises. ▲▼ choose, **[OK] saves it** (🔒), [C] closes and
  never saves. The Today board offers it too when it shows a warning or a visitor's letter, as a row of its own
  under the news ("🔒 Save it for later, in case you cannot come"): ▼ picks the row and [OK] saves; [OK] alone and
  [BACK] only close the board, as on every other day, so nothing is ever saved by the key that closes panels (the
  owner's decision after the play-test). **One lock at a time**: saving another moves the lock (and says so). If the child
  comes on the event's day, the lock is simply used up. If not, the event **plays on the next visit within three
  days after it** (the festival with its stalls, villagers, tasks and rewards; the storm's finds, the fog and the
  ghost ship, the rainbow; Marlo or Skye), and the Today board says "Saved for you: …". That day it is the one
  special thing: the day's own surprise or rare event is skipped, and a drama's big moment moves to the next free
  day; a festival day of its own waits (the late play goes to the next day in the window). A rare event played late
  never lands the day before the next rare event: if that one was not warned about, it moves to the next allowed
  day of its own week (Tuesday to Saturday, no festival, no surprise; none left: it is not skipped but comes on the first quiet
  day the child visits, even after its week: no festival, surprise, rare event or big moment that day and none the
  day before or after, the owner's decision; the same answer every time, `calendar.js rareMoveFor`, saved as `S.rareMove`); a warned one stays (the Today board
  promised it). After three days
  unplayed it expires with a gentle note. The calendar stays a pure function of the date
  (`setLatePlay` only changes that profile's island on that one day; `festivalNative` / `surpriseNative` /
  `rareNative` are the calendar's own); the time machine works with it. (The story's Lamp Festival is a story
  step, not a calendar festival, so it is never locked or replayed: it waits for you anyway.) Save: `S.lock`,
  `S.lockPlay`, `S.lockNote` (old saves have none).
- **Villagers with their own lives** (`village.js`, strings in `strings14.js`). Their schedules, homes,
  hearts and voices stay as they were; on top of that:
  - **Conversations:** one to three a day, in a morning, afternoon or evening slot (by date), one at a time
    and always near you: one villager walks over to another, they face each other and talk in speech
    bubbles (a 💬 from afar). Walk up (7 m) and the bubbles show the words, each line said in the speaker's
    own voice type (babble works too). A conversation you have heard does not come back for four weeks:
    24 everyday topics (gulls stealing sandwiches, a letter to the moon, a flying-pancake dream...) and news
    topics (rain or snow, tomorrow's festival or birthday, Marlo or Skye in town, a storm, fog or a rainbow,
    the drama or the project going on). No conversations on festival days (the festival is the day's thing).
  - **Reactions:** things you did are noticed once, by one villager (the first you talk to who would know;
    each kind at most once a week): standing on the game hall roof, a new hop trail record, a crab you
    helped, a new trophy, a new kind of fish, a big harvest (10 crops in a day).
  - **Running dramas**, one at a time with five quiet days between, and none again within six months of its last
    time (`DRAMA_AGAIN`: when every one has come lately there is no drama for a while; the owner's decision after the
    play-test, the first ones came back word for word about four months in): **Pip and Grumbleton's fishing contest**
    (each asks whose side you are on; every fish you catch until the weigh-in counts for that side, the
    chalk board at the pier shows the score), **Aunt Hazel's prize pumpkin** by her cottage (water it, once
    a day, with [B]: it grows, and the ribbon depends on it), **Rosa's secret cake** (she asks what goes in
    it: bring a strawberry or a carrot, or let her choose). Each has a start (a rumor on the Today board, the
    villagers' "!"), a middle two days later and a **big moment** on the first free day from the fourth day on
    (no festival, surprise or rare event that day): the cast waits at the place 10-18 and it plays out when
    you walk up (rewards and hearts if you took part); when the day's first visit starts after 18:00 (an after-dinner
    player), the cast waits there for that visit and it plays the same way (the owner's decision after the play-test).
    A day you never come: the next day's board says how it ended.
  - **Week-long projects**, one at a time, in different corners: **Keeper Bram's gazebo** (south-east road),
    **Aunt Hazel's new garden** (west meadow), **Pip's star lookout** (north-east, by the pad) and **Rosa's
    bandstand** (south-west, by the school), three days apart; then slowly, about one every three weeks, so the
    island keeps changing for months: **Curator Hoot's bird hide** (on the hill above your cottage), **Aunt
    Hazel's windmill** (under the north cliffs; its sails turn), **Coach Bo's obstacle course** (below the mech
    garage: a balance beam, hurdles, tires and a flag) and **Grumbleton's boat shed** (the south beach). Four stages two days apart (a pile of planks and a sign, then
    the frame, then more, then done; finished ones stay); the builder works on the site 13-15 (a soft
    hammering when you are close); talk to them and 5 wood makes it a day faster (they ask
    every third day until someone helps; Coach Bo asks in his first chat of such a day). The Today board and the
    tomorrow line tell the stages; the map marks the site.
- **Rare weather events** (`events.js`; `rareEventOn(date)` in `calendar.js`): once a week, on a Tuesday to
  Saturday with no festival and no daily surprise (so never two days in a row and never on top of another
  special thing); the kinds take turns, never the same twice running.
  The day before, a rumor may warn (Grumbleton's knee aches; Bram smells fog).
  - **Storm:** it stormed in the night. From 6 the beach has three things washed ashore ([B]: an old coin, sea
    glass, wood, a pearl or a starfish) and two stranded crabs to carry back to the water ([B]; they stay friends
    and never count as the day's crab job, which stays one crab a day). In winter the storm brings snow.
  - **Fog:** the view closes in all day (not indoors or on Shell Isle). From 20 to midnight a **ghost ship**
    lies side-on off the west beach, out by the river mouth, where the usual view shows it beside you from the sand (never behind the hotbar): solid pale colours that
    light themselves and shine through the fog (not see-through), wrapped in a soft green
    glow that shows through the fog from far away (it breathes slowly; steady with "Reduce flashing"), and **Captain Wisp**, a friendly ghost (sleepy voice type), waits by the water: the
    view swings to his ship while he tells where the fog took him, and he gives 40 coins and a pearl.
  - **Rainbow:** rain until 13, then a rainbow until 19 whose end touches the ground somewhere (four spots around
    the island): dig there for coins, a golden acorn and a star fruit seed. No rainbows in winter.
- **The seasonal mystery, "The old keeper's chest"** (`events.js`): in a season's week Curator Hoot has a "!": he
  found a **torn page** in an old book (a map with an X and some pictures). Dig at the X for an **old key**; its
  tag points to the **old door under the north cliffs** (above your cottage); its lock wants the pictures in the
  page's order: **three**, or **two** when the profile's Help me play has forgiving timing on (or a `skips`
  setting, which Help me play does not have yet) (a one-screen puzzle: ◀ ▶ choose, [OK] puts one in, [C] takes one back; after a wrong try
  the lock shows the pictures). Behind it, a chest with the season's gift (star fruit seeds, pearls, golden
  acorns or cocoa) and 80 coins. Each season's chapter comes back at most every eight weeks; an unfinished
  chapter ends with its week, except one started on the week's last two days (Saturday or Sunday): it stays open three
  days more, and the next chapter's page waits until it ends, so there is never more than one dig at a time (the
  owner's decision after the play-test). The Tasks list shows the next step.
- **Calm music and ambience** (`soundscape.js`, `core/audio.js`): the island plays a calm track for the time
  of day (morning 5-11, day 11-17, evening 17-21, night), with a winter version of each in winter weeks
  (slower, higher, soft bells); changes crossfade over a few seconds. Calm tracks have no hi-hats, a half-note
  bass and a sparse melody (`SONGS['isl.<phase>']`, `playMusic(name, { fade, level })`). **Ambience** by place,
  time and season, kept quiet under everything (`audio.setAmbience(levels)`): waves near the shore (swelling),
  wind (more on kite hill and the cliff tops, in winter and rain), birds by day (few in winter, none in rain),
  crickets on warm clear nights, rain or a soft snow hush, the café's murmur and clinks; indoors only a quarter
  comes through; the dive has an underwater hum with bubbles. The menu has **Island music** and **Island
  sounds** on/off (per profile, `S.sound`); **Sound** still mutes everything.
- **Pip's robot helper, Bolt** (`robot.js`): once the greenhouse is fixed Pip writes that she is building a
  helper; the next day Bolt (a little hover robot about a bean's size: a white body on a blue base, a soft shadow
  on the ground under it, outlined with Strong outlines; robot voice type) stands on its charging pad by the greenhouse
  and Pip pops over to show it when you come near (a short scene). Each day from 7 to 20, while you are on the
  island, Bolt hovers **once** along a visible route: it waters the dry crops on the field and in the greenhouse
  (ripe ones are left for you: **you still harvest**), takes the eggs from the nest (it keeps them in its basket:
  [B] at Bolt hands them over) and, when the trough is low, tops it up with hay from the cottage chest; then it
  goes back to its pad and charges quietly (a slow blink). [B] at Bolt: **Do the chores**, **Rest today** or
  **Rest until I say**. Old saves have no `S.robot` until the greenhouse is fixed (a save with a fixed
  greenhouse gets Pip's letter on its next visit).

### Odd adventures (behaviour modes, the magic ball, and strange new things over months)

A round inspired by the *feeling* of a 90s adventure (moods for your hero, a bouncing magic ball, wizards, odd
machines, strange folk); every name, person, place, look and tune is our own. Code: `solo/odd.js` (the hub and the
pace) and its parts (`modes.js`, `magicball.js`, ...). Tests: `tests/lba2/`.

- **The pace (the owner's rule: special, rare, never too much at once).** Nothing of this round is there on day one.
  Things **arrive one at a time**: at most one a day, at least nine days apart (about one every ten days), only on a quiet day (no festival,
  daily surprise, rare event or drama big moment, and not the day a puzzle lock appears, a drama starts or the Ollo folk take
  their next settling step); when one is **overdue** (20 days or more since the last, `odd.js overdue`: a child who comes
  mostly at weekends), it comes on the next visited day that is not a festival, a puzzle lock's day, a drama's first day or a
  folk step (the owner's decision after the play-test: over 30 weeks of weekend-only visits the longest wait went from 76
  days to 28); each with a letter and a
  line on the Today board, in a fixed order where each waits for what it builds on (`ARRIVALS` in `odd.js`;
  `arrivalDue(S, ms)` is pure, so tests simulate months). Sixteen arrivals over about five months.
- **Behaviour modes** (`modes.js`): **Normal**, **Sporty** (runs about 1.45 times as fast, jumps higher, and is a
  little harder to steer: the run keeps sliding a moment after you let go or turn) and **Sneaky** (tiptoes at half
  speed, crouched a little, quietly: gulls stay put, shy creatures and sleepy guards notice you less). **[MODE]**
  (R on a keyboard; RB / R1 / R on a gamepad, the island's free bumper; R is reserved so a key remap never takes
  it) switches to the next mode you know; a small badge by the clock shows the mode with a symbol and a word
  (🙂 Normal, 🏃 Sporty, 🤫 Sneaky) and the key. **Coach Bo teaches Sporty mode** (his letter comes first, then
  talk to him at the Game Hall) and later **Mumble teaches Sneaky mode** (he knows all about being quiet). Each comes
  with a step-by-step tutorial (the first card asks *Show me how* / *I know how to play*; then one thing at a time:
  switch, run or tiptoe, a big jump or tiptoeing right up to Mumble, switch back), skippable like every tutorial.
- **The magic ball** (`magicball.js`): Tinka the inventor mails it ahead of her move. Hold it (a hotbar slot next
  to the Zip-Zap) and **[B] throws it** the way you face: it flies low, **bounces** off walls, rocks, trees and the
  cliffs (twice; Tinka's springs later add a third and a fourth bounce) and **always flies back to your hand** (out
  to sea too). While you hold it a dotted **aim line** shows its way: up to the first wall, or with *Help me play*
  aim help further (a little: past the first bounce; a lot: every bounce, and the throw bends a little toward a
  target in front of you). The first time you hold it, its tutorial teaches throw, bounce and catch. It rings
  **three bells** under the cliffs north of Aunt Hazel's (all three humming at once: 40 coins and tiny bells for
  the yard; **all three with one throw** is Coach's new trial), wakes the **old switch door** in the cliff by the
  woodpile (it only wakes for a ball that bounced first: bank it off the cliff; behind it Tinka's old storeroom with
  a gear clock and 60 coins), knocks an **apple** from each fruit tree (the Zip-Zap's choppable trees, once a day
  each), and helps in two existing puzzles: a villager's **little lost thing** up on a roof or a rock (the ball
  knocks it down into your hands) and **Skye's goggles**. The genre passport has a new genre, **Stealth game**
  (Sneaky mode's sneaking), the magic ball is an aim-and-shoot activity (aiming, thinking ahead), and Coach has two
  new trials (all three bells with one throw; tiptoe up to the shy moss creature).
- **Bank Shots** (`bankshots.js`), the magic ball's game: a purple sign on the grass north-west of the square, once you
  have thrown the ball. You stand on a round plate, turn with the stick, and throw; stone walls rise out of the grass, and
  every bubble must pop with the throws the board gives. Blue bubbles pop for any ball, **golden ones only for a ball that
  has bounced**. The boards are made anew each time from throws that work, so every one can be done; the aim line goes past
  the bounce on the first three. More walls, smaller bubbles, and from board six one that floats about; three spare throws
  last the whole game, and a board with a throw left over gives one back. Coins once a day.
- **The little wizard school** (`wizard.js`): a round stone tower with a pointed roof on the meadow between the hollow
  tree and the river. **Wizard Wendeline** teaches weather spells as short lessons: she explains, then you trace the
  spell's **rune** with the stick, one arrow at a time (a wrong arrow only wobbles: nothing to fail; [C] stops).
  Lesson one (when the school opens) is the **rain spell** and gives a **wand** (a hotbar thing: [B] picks a spell you
  know, then you draw its rune): a little cloud rains for a moment and waters every crop under it (at the field, the
  whole field; in winter it snows). Lesson two, weeks later, is the **sun spell**: a warm ray that lifts rain, snow or
  fog where you are for an hour (on a clear day it just sparkles). **Daily limits**, so spells never break the
  calendar's weather or seasons: each spell once a real day; the rain cloud is local (the day's weather stays what the
  calendar says); the sun spell only lifts the look for an hour (`rainyOn()`, rain watering and the fog's ghost ship
  stay); no spells indoors or on Shell Isle. Her chats: one a day, none again within
  four weeks. After lesson one every talk ends in a game: **Echo Runes** (`echoes.js`). She draws a rune one arrow at a
  time and you draw it back from memory, one arrow longer and a little quicker each round; at six, eight, and every even
  length after that it is a **mirror rune**, drawn from the last arrow to the first. One slip shows the rune again, the
  second ends the game. Seven arrows teach the **star spell** (ten stars fall around you once a day: run and catch them for
  coins). A rune cast quickly and without a slip is **perfect**: a bigger rain cloud, or fourteen stars.
- **Tinka the inventor** (`inventor.js`), whose quests come one step at a time (each step is an arrival: a letter and a
  Today line, about a week apart): she mails the magic ball, moves into a **workshop** on the east shore (a shed with a
  big turning gear; she is there 8 to 20:30, so an evening child meets her too; her chats, like Wendeline's, come once a day and never again within four weeks), builds three
  **teleport booths** (by her workshop, on the hill by Aunt Hazel's, on the meadow by the café: [B] in one picks
  another and pops you there; about one trip in four **misfires** to a funny spot instead, the end of the pier, the
  fountain, kite hill, Crab Cove, the meadow by the burrow, the picnic, the School House or Aunt Hazel's garden, all
  open ground, never water, never boxed in; trying all three: 50 coins), a **joke vending robot** by her workshop
  (once a day it asks for a joke: pick one of three, none told in the last four weeks, and it laughs and drops a
  little something), gives the **lighthouse a voice** (walk by its door: one short, kind line a day in its own warm
  voice, never the narrator, none again within four weeks) and sends two **springs** for the magic ball.
- **Strange creatures** (`creatures.js`): rare sightings, never crowds, each in its own corner, each a small moment.
  **Old Morel**, a wandering mushroom merchant with a little cart: once his leaf-letter came, some of Marlo's days
  are his instead (by the fairy ring, 9 to 18: star fruit seeds, mystery seeds, puffballs, a spore lamp). The **cloud
  whale**: once Hoot's letter came, some meteor-shower nights are its instead; at dusk (18 to 20:30) it drifts slowly
  over the north of the island, singing low; stand still a moment and the view looks up to watch it (a whale kite
  the first time; Start pauses the moment), and a photo of it with Pip's camera pleases Hoot. Both only ever *take*
  a daily surprise's day (`calendar.setSurpriseSwap`: the day keeps exactly one surprise, the calendar is unchanged
  for everyone), so they never add a special day, never meet on one day, and never take a day Marlo promised by
  letter (two years: Old Morel 15 days, the whale 20, out of 151 surprise days). The **tiny elephants' tea stall**
  south of the pond (open 10 to 20, so an evening child gets tea too): pick mint, berry or honey tea and *say when*: [B] when the cup is full to the
  line (forgiving timing widens the line; nothing to fail, a cup a day either way; the first perfect pour brings a
  tiny tea set). The **shy moss creature** in the grass by the river south of the farm: only seen in Sneaky mode;
  walk up normally (or run) and it hides for the day; tiptoe up and say hello softly (once a day); five visits make
  it your friend (a moss charm). It is a secret: never on the map.
- **Social happenings** (`social.js`, run by the villagers' dramas in `village.js`): after the first three dramas,
  five new kinds join the turn order, still **one at a time** with quiet days between, each with a start, a middle
  and **one big moment** on a free day (4 to 9 days after the start), beats at most one a day, and the island
  remembers how they ended (`S.village.mem`). **The fence**: Rosa and Coach Bo argue over the fence behind the store
  (her flower bed, his running lane); each asks you to pick a side, or ask them to share; the fence ends as you
  helped (flowers, a lane, or a gate with both). **The island vote**: Aunt Hazel's flower clock or Grumbleton's ship's
  bell for the square; vote once at the ballot box; the villagers' votes come in day by day (the Today board shows the
  count) and are really counted (the owner's choice): Aunt Hazel votes clock, Grumbleton bell, the six others lean
  their own way, and those who are your friends (3 hearts or more) vote like you; so befriending villagers decides it,
  and a vote can be lost (in 40 test votes for the clock: with no friends it won 30 and lost 10, with six friends it won all 40). The
  winner stands in the square from then on. **The secret club**:
  Pip and Mumble's club meets at a log door south of the School House; Aunt Hazel, Rosa and Keeper Bram each know one
  clue to the password (one clue a day), or tiptoe (Sneaky mode) up to the club's sleepy guard and read the note behind
  him (any noise wakes him: no peeking that day); on club day the guard asks the password (a wrong guess only gets
  "think about the clues"); members get a club pin. **Hoot's surprise party**: Rosa plans it; Aunt Hazel, Pip and
  Grumbleton each give you one thing (one a day) to bring her; walk near Hoot while carrying them and he notices
  (once a day; in Sneaky mode only right next to him); the party ends as a total surprise, almost one, guessed, or a
  small one. **The rumour**: Grumbleton heard that Hoot saw a sea monster; every villager you ask tells it bigger (one
  a day: as big as the lighthouse, with a hat, singing, doing cartwheels); on the big day Hoot tells what he really
  saw (Grumbleton's runaway rubber duck). The other villagers talk about each happening in their conversations (heard
  once, not again for four weeks).
- **The Ollo folk** (`folk.js`), a new people who move into the north-east corner under the cliffs over weeks: after
  Hoot's letter a raft and a tent (Elder Bimsa and Tuko), a week later their first round house (grass roof, round door,
  painted pebbles) and Wenna, then a second house and a circle of painted pebbles (they have settled), then a third
  house and drum logs; each step is a line on the Today board. Their customs: tall knitted hats with a bell, greeting
  by bowing so the bell rings, a painted pebble on the doorstep of someone they like, humming at sunset. **Their
  language, Ollish**: sixteen words (ollo: hello, bimbom: see you soon, fliffi: thank you, zibbo: friend, tanu: sun,
  pom: pebble, nunu: tea, wawa: the sea...), **at most two new words a day**; the first four come by plain talk, the
  rest only when you greet them their way (once you know "ollo", talking to them asks how you say hello: *"Ollo!"*
  makes them bow and teach more). Learned words go into a **word book**, the Friends tab's last page in the journal
  (read aloud). **Pebble Day**, their own festival: the fifth Saturday of a month (when a month has one and the day
  has no daily surprise or rare event), once they have settled; it is that island's festival for the day (no
  conversations, no drama big moment, nothing new arriving; `calendar.setExtraFestival`): paint a pebble with Elder
  Bimsa and it joins their pebble tower (a little pebble tower for your yard the first time). About five a year.

**Playtest time machine.** Open the site once with `?dev` in the address (for example
`https://vonrotter.github.io/couch/?dev`) and press F9 on the solo island: a small panel moves the island clock
forward to the next 06:00, 18:00 and so on, skips hours, days or a week, or jumps to the next new season, festival or
rainy day. Time only moves forward (crops and animals grow as if the time had passed), the shift is remembered in that
browser, "Real time" goes back, and `?dev=0` turns the panel off. It changes nothing else.

**Read-aloud.** V turns read-aloud on or off (on by default for new solo profiles, off on the shared
island; each profile remembers its choice). It uses the browser's own voices in English or Norwegian;
if the device has no voice for the language it stays quiet.

- **One narrator, only for story and help.** A calm narrator reads intro and how-to cards, story,
  campaign and cut-scene text, letters, signs, notes and books you open (the journal's Friends pages
  and Tasks), tutorial steps and hints shown once, always in the device's best voice (natural or
  online voices such as Microsoft "Natural" and Google first, then the rest; novelty voices never).
  It does not read toasts, HUD hints, menu items, item names, tile, unit or foe info, score pop-ups,
  banners (floor names, "Your turn!"), quest board, shop and gate rows, objectives, result screens or
  game messages. In Bean Brigade it reads the title, each battle's story on the map, the tutorial,
  the first deploy tip and the ending; in the Lighthouse Caves signs, notes, what you find and hints
  shown once (not bumps, save stones or the lamp); in Pillow Keep Solo the welcome, tips shown once and
  a newly opened act. Characters still speak (or babble) their own lines.
- **Voice types for characters.** Every speaking character has a voice type: child, grandma, gruff
  sailor, cheerful shopkeeper, owl sage, sleepy old man, villain, tiny creature, crab, bird, robot or
  friendly grown-up. Each type gets its own voice where the device has several for the language
  (picked by the voice name: Female/Male, known names like Zira, David, Samantha, Daniel, Iselin, Finn
  or Nora), plus its own pitch and rate, and every character a small offset of its own, so two
  grandmas still differ (Keeper Bram sounds the same on the island and in the Lighthouse Caves).
  Norwegian devices often have one or two voices: then the types differ by pitch and rate only. On
  story and campaign cards, quoted lines are said by the speaker and the rest by the narrator.
- **Babble.** B (or *Characters* in the pause menu, or [C] on a profile card: voice on, babble, off)
  switches characters to babble: Animal Crossing-style syllables made with WebAudio while the line is
  on screen (squeaky for tiny creatures, a low rumble for gruff sailors and villains, beeps for the
  robot, clicks for crabs, chirps for birds). The narrator keeps reading. Each profile remembers it,
  the shared island has its own setting. Babble also needs read-aloud on (V).
- **Hearing the voices.** With `?dev` (see the time machine above), F10 shows a voice panel: the
  device's voices (local or online, guessed gender, quality score), which voice the narrator and every
  type got, the characters of each type, and buttons that play each type read aloud or as babble.
- **Adding a character:** add `'<game>.<id>': '<type>'` to `SPEAKERS` in `src/core/voices.js` and call
  `say(text, '<game>.<id>')` (narration: `say(text, 'narrator')`).

### Things from the other worlds (what you do in the guest games)

What a child does in a guest game shows on their own island. The guest game says which wins have happened
(*Guest game contract* below), and once the **whole game is won** the island brings something for it the next time the
child is there. Playing, or a part of the way, brings nothing (owner's decision; `GUEST_WON` in `core/guestlink.js`):
Soulspire: the last fight, at the top; Starhop: every quest, Pip's and Bolt's; Starlite: all five missions; Foothold:
the campaign, with the habitat standing; Beanopocene: a victory. One thing per game, with everything done there on it;
what is done later adds to that same thing, never one more object. All of it is
single-player. Code: `solo/worlds.js`, `solo/emberpup.js`, `solo/cliffpaint.js`, models in `solo/models12.js`; text in
`solo/strings17.js`. Tests: `tests/guests/`.

| Game | Winning it brings | What each thing done there adds |
| --- | --- | --- |
| Soulspire | the **Cinderpup**, on warm stones by the mailbox. It runs up to you, gets a name (four to pick from), is petted, comes for walks behind you, answers jumps and emotes, lights the ground after dark and sleeps in its bed at night. Petted on three days, it digs something up on a walk, once a day | `morrow`, `quill`, `tansy`: a glowing stone each, and its light reaches further; `lvl10`: a somersault when you jump; `spire`: a golden tail, a hearth, two finds a day |
| Starhop | the **star tree** south of the field: water it once a day; it grows with the days (3 with care, 6 without), then bears a star fruit every other day (up to 3), which glow at night | `hyperdrive`: a ring of light and 3 star fruit seeds; `party`: star lights, and a wish a night (2 star bits); `stones`: an echo stone with a new tune each day; `bolt`: 2 sprinklers |
| Starlite | the **painted cliff** behind Aunt Hazel's cottage, with the paint pot: throw paint where you like, it stays (the newest 90 splashes); the day after, flowers in your colours grow along the top | `m1`..`m5`: a colour each (the last is rainbow paint) |
| Foothold | the **beacon** on the beach by the café: calls a supply pod that comes down by parachute, every 3 days | `held1`..`held3`: a lamp each, and more in every pod; `campaign`: the colonists' flag, a pod every 2 days with something rare in it |
| Beanopocene | the **tiny world** that floats west of the garage: plant one tiny tree a day (up to 32) and it turns from dusty to green; else spin it | `win`: a tiny town, lit at night; `winCare`: flowers; `wonder`: a tiny wonder |

- **How it arrives:** at once, however much has come: the things stand in their places, one letter tells about all of
  it (a letter still unread grows), and when the child is out walking and nothing else is going on, the view goes to
  the most important new thing for under four seconds, with one line ([B] skips). One villager mentions it, once.
  The places are on the map, marked as today's news until you have been there.
- **Never twice:** what has come is kept in the island's save (`S.from.got`) and saved together with the letter. Missing,
  broken or unknown data brings nothing. Checked when the island opens and every 10 seconds while you are there.
- **Places** are fixed and clear of paths and doors; if something of the child's stands there already (their yard), the
  nearest clear spot is found once and kept (`S.from.at`). Decorate mode keeps the bed and the tree free.
- The **passport** counts each of these wins once for its game's skills, and its door in the Guest House says
  that something comes home for winning it all and, once won, how many have come (⭐ 4/5).

**Guest game contract.** A guest game is opened with
`?profile=<id>&name=<name>&return=<url>&lang=en|no`, and the active profile is also stored in
`localStorage['couch.profile']` (`{ id, name }`). A guest game should put the profile id in front of
its own save keys and show a button back to the `return` link.

To tell the island what the child has done, it writes `p.<id>.island.from.<game>` =
`{ "v": 1, "done": { "<event>": <ms, the first time> } }`: only when it was opened with a profile, each event once,
never removed, and on load it fills in what its own save shows was done before. Only the guest game writes that key;
Couch only reads it. The events are listed in `src/core/guestlink.js` (`GUEST_EVENTS`); one that is not listed there is
left alone.

## Code layout

```
src/
  main.js            renderer, game loop, scene switching (game.gfx: the graphics looks, core/gfx.js); the start flow (enterSolo, goTogether, goHome,
                     openStart) and co-op rewards (coopFinished)
  core/
    profiles.js      solo profiles (storage, picker incl. the start screen's cards), the shared island's
                     join card (JoinPicker) and the guest-game contract
    coop.js          rewards for playing together: coins, badges, decorations, letters (progress.coop)
    guestlink.js     what the guest games tell the island: the events, reading them, what is new
    voice.js         read-aloud: say(text, speaker), the narrator, voice types or babble (B)
    voices.js        speaker -> voice type table, types, choosing the device's voices per type
    babble.js        WebAudio babble syllables per voice type
    devvoices.js     ?dev voice panel (F10): the device's voices, play every type
    emotes.js        the emote wheel (Y / G) and the heart, wave, dance and laugh moves on any bean, with
                     onEmote for villagers, animals and crabs to react (solo island, shared island, Pillowby)
    input.js         keyboard schemes + gamepads -> one controller shape; gamepad layouts ('default',
                     'island', 'walk': Y free for emotes, 'arcade': the classic games and puzzles), menu pick/back (okPressed/backPressed), button names per pad kind,
                     remapped keys / pad buttons and hold to toggle (scene.holdButtons, held(); a double
                     tap holds scene.tapHoldButtons)
    assist.js        "Help me play" settings per profile / device default, game speed, timingScale,
                     aimLevel / aimAt / homeToward (scene.aimDefault), reduce flashing and shake (blinkOn,
                     invulnBlink, shakeScale), struggle() / overcame() (the offers), skipped parts
    assistmenu.js    the Help me play page, the buttons (remap) page and the offer card
    tutorial.js      tutorials: StepTeacher (one action at a time, per player), the first card ("Show me
                     how" / "I know how to play"), wantsTutorial / markTutorial / tipsOn (per profile)
    passport.js      the genre passport: genres, skills, every game's genre and skills, trials, the
                     suggested order (data tables, see GENRES.md); per-profile store, report() for games,
                     syncProgress() from saves, play time per day, suggestNext()
    passport-strings.js  its text (skills, genres, the read-aloud genre cards, trials), English and Norwegian
    parentpage.js    the parent page behind a hold (play time, genres, skills, help taken, skips)
    outline.js       strong outlines: markA11y(model, kind), refreshOutlines(scene, on)
    gfx.js           the graphics looks' switches (?gfx=, Help me play > Graphics, simple graphics, the automatic
                     step-down) and post-processing (bloom on marked glowing things, colour grade, tilt-shift)
    roster.js        joined players, colors, hats, saved star count
    character.js     the shared bean buddy (squash/stretch, blink, hats)
    palette.js       colors, cached toon materials and geometry, player and team symbols (symbolOf)
    world.js         lights, sky, trees, clouds, flowers, stars, gems
    critters.js      grumbles (the harmless "enemies")
    physics2d.js     side-view AABB physics + forgiving platformer controller
    particles.js     instanced confetti and puffs
    audio.js         synthesized sound effects and music loops
    ui.js            HTML overlay: banners, chips, labels, results, wipe
    i18n.js          English / Norwegian text, t('key')
    scene.js         base scene (camera fitting, game-time timers, disposal)
    teams.js         two-team picker and helper-bot balancing (Mega Ball, Ice Hockey, Snowball Fort)
    vote.js          pre-game vote picker (laps, match length, rounds, holes)
    minigame.js      shared intro -> countdown -> results -> back flow
  scenes/
    start.js         the start screen: Who is playing? over a little island
    ferry-model.js   the Party Pier ferry (shared by both islands)
    solo/            the solo island (island.js, map.js, ...; ferry.js: the Party Pier and badge board;
                     school.js: the School House and its picker; atlas.js: the island map and its arrow;
                     journal.js: the journal's tabs; passport.js: its Passport tab; coach.js: Coach Bo;
                     arcade.js: the Game Hall's board, sign and Coach's lines; puzzles.js: the puzzle locks
                     and doors and their pace; models10.js: the doors, the lock, the prizes; gfxlook.js: the
                     graphics looks on the island: glow marks, grade, wind, foam, rim light, contact shading;
                     worlds.js, emberpup.js, cliffpaint.js, models12.js: things from the guest games; guesthouse.js:
                     the Guest House and what is painted behind its doors; sites.js, sitemodels.js: the guest games' own
                     places)
    arcade/          the Game Hall's classic games: defs.js (the nine), runner.js (one game in its own board
                     view: tutorial, assists, cards, high scores, passport; a scene or over the island),
                     scene.js (a cabinet's scene), scores.js (per child), emblems.js, strings.js, and
                     games/ (snake, blocks, maze, crates, simon, lights, bonk, pong, rocks: logic and toon boards)
    hub.js  hub-icons.js  bubble.js  platformer.js  skyhop-levels.js  paint.js
    spacefall.js  spacefall/  brawl.js  kart.js  portal.js  football.js  hockey.js  slalom.js
    space.js  runner.js  cook.js  golf.js  snowball.js  hideseek.js  castle.js
    guides.js  splash.js  cave.js  dogfight.js  duckhunt.js
    lighthouse.js  lighthouse/  top-down adventure: rooms per area, dungeons, softlock checker
    adventure.js  adventure/   point-and-click engine (rooms, dialog, Tickle Fencing) and Pudding Island
    breach.js  breach/   Bean Brigade: pure rules + bug AI (rules.js), levels, board view, models, HUD, helper bean
    keep.js  keep/   co-op Pillow Keep: floor generator, grumbles, boss telegraphs, Big Teddy and the Sleepy Sheep
    keepsolo.js  keepsolo/   Pillow Keep Solo: acts, difficulty and quests (acts.js), heroes, stats and skill
                     trees (classes.js), skills (skills.js), gear (items.js, models.js), the item grid
                     (grid.js), floors and loot (world.js), Pillowby (town.js), bag/stash/shop/forge/sage
                     panels (inventory.js), hero page and skill tree (tree.js), mouse (mouse.js), click to
                     move and A* paths (control.js, path.js), mana, belt and hotbar (hero.js), the dark
                     (light.js), champions and uniques (monsters.js), Goose and Duck bosses, HUD and
                     menus (ui.js), save and old-save migration (save.js), strings.js and strings2.js
    castle-campaign.js  castle/   The Golden Bean campaign (levels, troopers, grumbles, siege props)
    story.js  story/   Story campaign map, stage data and the four Grumble King boss games
    spelling.js  math.js  edu-words.js   (learning games; shared helpers in core/edu.js)
    learnmix.js  learn/  Læringsmiks and its rounds (klokka, penger, rimord), and their master tests
                     (finale, clocktower, market, raftriver)
    party.js         Party Mix flow: vote, how-to cards, countdown, scoreboard
    party/           one file per round (20 rounds)
```

To add a Party Mix round: subclass `Round` from `scenes/party/common.js` (set `done` when it
ends, return a higher-is-better `score(p)`), and add it to `ROUNDS` in `scenes/party.js`.

Modules can bring their own text with `addStrings({ en, no })` from `core/i18n.js`.

To add a game: subclass `MiniGame`, register it in `GAMES` in `main.js`, and add a pad in
`PADS` in `scenes/hub.js` and an icon in `scenes/hub-icons.js`.

`window.game.simulate(seconds)` advances the game in fixed steps without rendering.
It exists for automated tests.

## Assets and licenses

- All 3D art is built in code from three.js primitives, so every game shares one look.
- All sound and music is synthesized at runtime with the Web Audio API.
- Font: [Fredoka](https://github.com/hafontia/Fredoka-One) via `@fontsource/fredoka`, SIL Open Font License 1.1.
- [three.js](https://threejs.org), MIT License.
