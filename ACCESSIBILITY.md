# Accessibility: Help me play, and the audit

Couch Party Island teaches children to play video games: accessible, not necessarily easy. The assists
("Help me play", see README, Controls) widen access and leave each game's challenge and difficulty alone.
This file lists which game supports which assist, how the game offers help, and the audit against the
[Game Accessibility Guidelines](https://gameaccessibilityguidelines.com) and the
[Xbox Accessibility Guidelines](https://learn.microsoft.com/gaming/accessibility/guidelines) (XAG):
the small things fixed now and the big findings for the owner to decide.

## Genres, skills and the parent page

The genre passport (development step 3) maps every game to a genre and its skills; the table is in
[GENRES.md](GENRES.md) (the data lives in `src/core/passport.js`). Accessibility notes on it:

- **Assists never cost a stamp, a medal or a trial.** Playing with forgiving timing, aim help, a slower game or
  hold to toggle counts exactly like playing without them; a skipped part is simply not counted as done (the
  rest of the game still is).
- **Read aloud:** the Passport tab's pages and every genre card are help and read by the narrator; Coach speaks
  with his own voice type (`isl.coach`). Medals are shown as a medal and a word (bronze / silver / gold), not
  by colour only; stamps are coloured and named, missing ones are grey, dashed and named too.
- **Never forced:** Coach's suggestions and trials are optional, nothing is locked by them.
- **The parent page** (hold View + Start or H for 3 s in a menu) shows per profile the time played per day,
  the genres and skills practised, the "Help me play" settings that are on (also "Tutorials and tips: off"),
  the help offers taken and the skipped parts (also how many tutorials were skipped), so a grown-up can see where a child gets stuck. Nothing leaves the device.
- **Onboarding:** [ONBOARDING.md](ONBOARDING.md) audits every game's first minutes against "teach one action at
  a time before combining them". Fixed since: Sky Hop level 1 teaches one thing at a time (the double jump on
  its own); Crystal Caves, Pillow Keep and Pillow Keep Solo teach their buttons one at a time (each prompt
  names that player's own button, follows remapping and is read aloud, and moves on only when it is used);
  and every tutorial is skippable, never forced (both guidelines ask for tutorials that teach gradually
  and can be skipped or replayed): "I know how to play" on its first card or "Skip the tutorial" in the pause menu,
  remembered per profile; **Help me play → Tutorials and tips** turns them all off, and on again brings them
  back. The parent page lists tutorials off and skipped. The list of tutorials is in ONBOARDING.md.

## Which game supports which assist

Everywhere (core, every scene): **button remapping** (keyboard keys per scheme, pad buttons; every on-screen
button name follows), **text size**, **strong outlines** on players (and on grumbles, the "enemies" of most
games), **game speed** in every game (MiniGame) and in the island's activities, **instant retry** from the
pause menu (Retry restarts the same game or level with a quick title and countdown), **reduce flashing and
shake** (every fast blink: a soft glow on beans, a pulse under 3 Hz elsewhere; no camera shake), **symbols
for players and teams** (a shape next to every colour: chips, results, name tags, pickers, scoreboards,
Paint Party's bars), the **Help me play** page in every pause menu and both islands' menus, and **pause any
time**: Start (`Esc`) freezes every game, the solo island's activities, puzzle locks, hop trails and the dive.

| Game | Timing | Aim help | Hold to toggle | Offers after tries | Skip | Checkpoint / retry near the failure |
|---|---|---|---|---|---|---|
| Sky Hop | coyote time, jump buffer | – | – | falls: timing, speed, skip | level | bubble back, never behind the last of 3 checkpoints |
| Your island: hop trails | coyote time, jump buffer | – | – | put-backs: timing, speed | – (optional) | back on the top you jumped from; every top reached is a checkpoint |
| Your island: fishing | wider zone, longer bite | – | – | misses: timing, speed | – | cast again |
| Your island: skipping stones | wider green part | – | – | misses: timing, speed | – | next throw |
| Snowball Fort | – | auto-aim cone and scatter (default "a little", the old half-help) | scoop (double tap) | misses: aim, speed | – | (no knock-outs) |
| Laser Ducks | – | crosshair pull, hit size | – | misses: aim, speed | – | (rounds) |
| Spacefall | – | aim snap, curving missiles | thrust | – | – | respawns |
| Paint Pilots | – | pellets bend further | – | – | – | respawns |
| Pillow Keep / Pillow Keep Solo | longer floor warnings | shots curve | Keep Solo: block, menu (double tap) | Keep Solo: faints at an act boss: speed (2), skip (3) | Keep Solo act bosses (it gives up, loot and act kept) | Keep Solo: faint to town (unchanged by decision) |
| Lighthouse Caves | longer slime wind-ups | arrows curve, hit wider (never toward switches) | spin attack, item screen / map (double tap) | faints, restart room, torches out: timing, speed, skip | puzzle and boss rooms (it solves itself / the boss gives up; doors, chest, heart, crystal given) | faint: back at the last beacon stone, hearts full (by decision); menu: restart room (replays a skipped room) |
| Grumble Guides | – | – | fast-forward | lost levels: speed (2), skip (3) | level | try the level again |
| Golden Bean campaign | – | – | big slash, bow, dig, shield (double tap) | lost levels: speed (2), skip (3) | level | [C] tries the level again |
| Bean Brigade | (turn-based) | – | end turn is also in the battle menu | Easy: lost battles: skip (3) | battle (not the Queen) | Easy: try the battle again, rewind, undo |
| Space Race | – | – | boost, slide | – | – | – |
| Your island: the magic ball | – | the aim line shows past the first bounce ("a little") or every bounce ("a lot"), and "a lot" bends the throw a little toward a target in front; the ball also curves toward a target in flight | – | – | – | it always flies back to your hand (out to sea too) |
| Your island: the tiny elephants' tea | wider line to stop at | – | – | – | – | nothing to fail: a cup a day either way |
| Your island: spells' runes | no time limit at all | – | – | – | – | a wrong arrow only wobbles; [C] stops |
| Your island: behaviour modes | – | – | – | – | Normal is always there | [MODE] switches back any time; Sneaky is half speed (useful for careful steering) |
| Knights & Builders (Castle versus) | – | – | big slash, bow, take down, shield (double tap) | – | – | – |
| Golf, Splash, Portal Pals | – | – | power and fine aim; throw; reset (hold C) | – | – | Portal: reset room |
| Story (map and bosses) | – | – | map: back, leave; frost boss: snowball (double tap) | boss time-ups: speed (2), skip (3) | Grumble King fights (he gives up, one star) | stages |
| The Secret of Pudding Island | – | – | – | useless item uses, wrong comebacks: skip (7) | puzzles (Pip does it himself) and duels (she gives up) | – |
| Your island | – | – | hold B to leave, decorating's next thing (double tap) | – | – | – |
| Ice Hockey | – | – | charge a shot | – | – | – |
| Rooftop Rush | – | – | balloon swing | – | – | – |
| Kitchen (cook) | – | – | chopping | – | – | – |
| Game Hall: Wiggle Worm | stops at a bump and waits for a turn | – | – | early game overs: timing, speed | – | instant retry |
| Game Hall: Block Drop | longer moment before a piece locks | – (the landing ghost is always shown) | – | early game overs: timing, speed | – | instant retry |
| Game Hall: Tunnel Trek | (no timer) | – | – | long on a level: skip (5) | level | try the level again |
| Game Hall: Crate Shove | (turn-based) | – | – | starting over, long on a level: skip (5) | level | undo as often as you like; [B] twice starts over |
| Game Hall: Echo Bells | slower tune, longer wait, a slower mountain | – | – | lost hearts: timing, speed | – | instant retry |
| Game Hall: Sleepy Lanterns | (turn-based) | – | – | many taps over par, long on a level: skip (5) | level | [B] takes a tap back |
| Game Hall: Brick Bonk | catches a little past the paddle's ends | the ball's path ahead (a lot: further, leans to the bricks) | – | lost balls: timing, speed | – | instant retry |
| Game Hall: Paddle Pals | catches a little past the paddle's ends | marks where the ball comes | – | lost points: timing, speed | – | instant retry |
| Game Hall: Rock Patrol | smaller bump, longer safe bubble | zaps bend (a lot: they curve) | push | bumps: timing; missed zaps: aim; speed | – | instant retry |
| Your island: puzzle locks and doors | as their game | as their game | as their game | sooner: the assist at 2, speed at 3, skip at 4 tries | the lock (opens, reward given, marked skipped, playable again) | try again at once; leave and come back |
| Mattejakt, Bokstavballonger, learning rounds and their master tests | more time to answer; rafts sink slower | – | – | – | – | – |
| Party Mix: quiz, Spot the Difference | more time | – | – | – | – | – |
| Party Mix: Count the Critters | – | – | – | – | – | – (now shapes as well as colours) |
| Other games (Bubble Buddies, Paint Party, Bonk Brawl, Kart, Mega Ball, Slalom, Hide & Seek, Cave, other Party Mix rounds; Dig and Paint by Numbers: hold to toggle) | – | – | – | – | – | pause menu Retry; the games' own (Cave: fresh cave) |

**The Game Hall's classics and the island's puzzles** (the classic games round) were built with the assists
in: the mouse plays Brick Bonk, Sleepy Lanterns and Echo Bells; every bell, lantern, block and crate has a shape
or symbol as well as its colour (a sun or a moon on the lanterns, a sticker per block kind, a star on a crate
on its spot); with "Reduce flashing" the bells and lanterns glow and fade softly and nothing shakes; strong
outlines mark the player's worm, piece, bean, paddle or rocket and the targets; the HUD and cards grow with the
text size; Paddle Pals plays against a gentle computer player who goes easier when you are behind, or with a
friend. Assists never cost a stamp, a medal, a trial or a high score.

### The odd-adventure round (solo island)

- **Controls:** [MODE] is R on a keyboard (reserved, so a key remap never takes it) and RB / R1 / R on a gamepad
  (a pad remap moves it like any other button); every hint names it with the button token. The behaviour mode badge
  by the clock always shows a **symbol and a word** (🙂 Normal, 🏃 Sporty, 🤫 Sneaky), never colour alone.
- **Pause:** Start pauses the round's own island modes (a spell's rune, a teleport, the tea game, the cloud whale's
  moment); the magic ball freezes under any panel or menu. **Game speed** slows the tea game and the runes.
- **Read aloud:** guests speak in their own voice types (Tinka, Wendeline, Old Morel, the tea elephants, the moss
  creature, the joke robot, the sleepy guard, the Ollo folk) and the talking lighthouse has its own warm voice;
  the narrator only reads letters, the runes' and the tea game's how-to, the word book and the tutorials.
- **Strong outlines:** the flying magic ball, the three bells, the switch and the moss creature are outlined.
- **Reduce flashing:** nothing in the round blinks; the cloud whale, booths and spells move slowly.
- **Tutorials:** Sporty mode, Sneaky mode and the magic ball each have a step-by-step tutorial (first card,
  skippable, the Tutorials and tips row turns them off).

## How help is offered

Off by default. Games report a failed try with `struggle(scene, player, kind, part)` and a success with
`overcame(scene, part)` (`src/core/assist.js`). Tries count per part (a level, a trail, a room) across a
level's restarts and reset when you leave the game.

- 3 tries in a row at one part: the matching assist, if it is off: **forgiving timing** (kind 'timing':
  falls, missed windows) or **aim help** (kind 'aim': missed throws and shots; a little, then a lot).
- 5 tries: a **slower game** (75 %), if the game runs at full speed.
- 7 tries: **skip this part**, where the game can skip it.
- At least 2 tries between two offers; each offer once per game visit (a skip once per part). Games where
  one try is long ask sooner (Grumble Guides, the Golden Bean campaign: speed at 2, skip at 3; Bean
  Brigade Easy: skip at 3, no speed offer in a turn-based game).
- Story games skip with a short "solved" moment and still give what gates the story: Lighthouse Caves
  rooms (you are back at the door and watch the puzzle solve itself or the boss give up: doors, chest,
  heart and lamp crystal as if solved; "Restart room" plays it again), the Story's Grumble King (he gives
  up: one star, ↷ on the map until beaten), Pillow Keep Solo's act bosses (you wake up, the boss gives up
  with its loot, the act is cleared) and Pudding Island (Pip does the right thing himself, an item he needs
  turns up in his pocket; a duel opponent giggles until she gives up). Story bosses and Keep Solo bosses
  ask sooner (speed at 2, skip at 3); the Story map and its stages share one count (`scene.struggleKey`).
- The offer is a small card over the frozen game, read aloud. It listens only after a moment (a child still
  mashing jump does not answer by accident). "Yes please" (one tap: it is the first item) turns the assist
  on for that player's profile (or the device default for a guest) and says so; "No thanks" or Back closes
  it; "Don't ask again" is saved for that kind. "Offer help when it is hard" in the page turns all offers
  off; turning it on again brings back every "don't ask again".

## Audit: small things fixed now

- **Colour-only cue:** Count the Critters asked you to count one colour; each colour now has its own shape
  on top (ball, horn, cube) and the text names it ("purple (ball on top)").
- **Unread text:** votes (question and choices, and each choice as you move), the team picker, every
  game's results (title and how it went), Sky Hop's level picker and the Help me play page are read aloud
  (when read-aloud is on).
- **Time limits:** votes wait longer with forgiving timing (25 s becomes 44 s).
- **Small text:** nothing in the shared style sheet is smaller than 12 px any more (result details, the
  learning cards' clues, player tags, join hints).
- **Menus:** with strong outlines, the picked item is marked with an arrow and a dashed ring as well as its
  colour (pause menus, votes, profile cards, level cards).
- **Retry:** the pause menu's Retry starts with a short title and a fast countdown. (Lighthouse Caves
  briefly put you back at the room you fainted in; by the owner's decision fainting goes back to the last
  beacon stone again, and the menu's "restart room" tries a room again from its door.)

## Audit: big findings for the owner to decide

1. **Flashing and motion.** *Done (owner's decision): "Reduce flashing and shake" in Help me play.* About 20 games blink a character at 7-10 Hz while it cannot be hit (Sky Hop,
   Bonk Brawl, Pillow Keep, Lighthouse, Spacefall, Castle, Cave...) and many shake the camera on big hits.
   The objects are small, so this is not a seizure risk on the WCAG scale, but GAG and XAG ask for a
   "reduce flashing / screen shake / motion" option. Suggestion: one more row in Help me play that turns
   blinking into a steady glow and switches shakes off.
2. **Sound without a picture.** Read-aloud covers text, but some cues are sound only (countdown beeps are
   also on screen; but e.g. hidden things in Hide & Seek, alien warnings, a duck flying away behind you).
   XAG 104 / GAG "provide visual means of communicating in-game sound": needs a per-game pass, or a generic
   "sound cues" indicator at the screen edge.
3. **Volume.** *Not chosen for now (owner's decision).* Only mute (M) and read-aloud on/off. XAG asks for separate music / effects / voice volumes.
   *Partly done (the livelier island round):* on the solo island the menu has **Island music** and **Island
   sounds** (the ambience: waves, wind, birds, crickets, rain, the café, the dive's hum) as their own on/off
   switches, saved per profile; Sound on/off still silences everything (and M opens the map there). Island music
   and ambience are calm and quiet by design (no hi-hats, low levels), so sound effects and voices stay clear.
   The new events never flash: no lightning in storms (calm by default, so "Reduce flashing" has nothing to do
   there), the rainbow and the ghost ship fade in softly. Conversations show their words in speech bubbles as
   well as saying them, so nothing is sound only.
4. **Colour as identity.** *Done (owner's decision): a symbol per player and team, always shown.* Players are told apart by colour plus name tags and hats; teams (Sun / Sea) by
   colour rings plus team names; Paint Party scores painted floor by colour. Suggestion: a symbol per
   player and team (like Portal Pals' portal symbols) on rings and paint, shown with strong outlines on.
5. **Hold to toggle where a button is both tapped and held.** *Done (owner's decision): a quick double tap
   holds such a button (the taps stay), the next tap lets go; Portal Pals also resets with hold C.* Snowball Fort (tap throw / hold scoop), the
   Castle knight and archer (tap / hold to charge), Lighthouse's spin attack and "hold C for the map", the
   shared island's "hold B to leave", Portal Pals' "hold both to reset", the island's decorating "hold A".
   A plain latch would break the taps; each needs its own alternative (a menu item, a second button, or
   "double tap to hold"). Bean Brigade already has one (end turn in the battle menu).
6. **Skipping in story games.** *Done (owner's decision): skips with a short "solved" moment, see above.*
   Lighthouse Caves puzzles and bosses, the Story's bosses, the Adventure's
   puzzles and Pillow Keep Solo's acts are not skippable: their items and keys gate what comes next. A skip
   would need a "the puzzle solves itself" or "the boss lets you pass" moment in each. The Story already lets
   a stage end early.
7. **Time pressure in party games.** Most Party Mix rounds and co-op games are 30-60 s timed and Sky Hop
   closes the flag 12 s after the first player. Game speed stretches them, but a "no timer" or "longer
   rounds" choice per game would help the youngest.
8. **Movement remapping and one hand.** Remapping covers the three buttons, not the stick keys, and there is
   no mouse-only or one-switch mode (Laser Ducks and Pillow Keep Solo have mouse aiming).
9. **Game-specific text in canvases and game style sheets** (some HUDs set their own pixel sizes) grows with
   the overlay zoom only where it sits in the shared overlay; a pass per game is needed for "huge".
10. **Outlines per game.** Strong outlines cover players, grumbles, ducks and Spacefall's aliens. Other
    games' own enemies, targets, interactables and platform edges need `markA11y()` calls one by one
    (Lighthouse's own monsters, Keep Solo's bosses, the Adventure's interactables, Sky Hop's edges).
11. **Pillow Keep Solo fainting** still sends you to town (by decision, with the dropped bag); with offers
    on, a "timing" or "speed" offer there would need a struggle report per floor.
12. **Shared screen settings.** *Kept (owner's decision): the most help anyone playing asked for.* On the shared island the screen-wide assists take the most help anyone
    playing asked for (one child at 50 % slows everyone). The alternative is the device default only.
