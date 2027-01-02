# Onboarding audit: "teach one action at a time before combining them"

Development step 3, point 5: an audit (no game was changed for the audit itself). Every game's first
minutes are checked against one rule: a new player should meet one action at a time, use it on its own
until it works, and only then combine it with the next one.

**Fixed since (the owner's choices):** Sky Hop level 1 now teaches one thing at a time with a double-jump
wall on its own; Crystal Caves and Pillow Keep introduce their controls step by step; and
every tutorial can be skipped ("I know how to play", remembered per profile, never forced) and turned back
on in Help me play. Marked **Fixed** below; see *Skipping tutorials* at the end for the list. Not chosen
for now: co-op first cards and team-game practice moments (findings 1 and 5 stay open).

**Method.** For each game: the intro card and its read-aloud text (`<game>.intro`), the first level, room, or battle as data,
tutorials and first-time tips in the code, the README, and short headless runs. Verdicts: **good** (one thing at a time
already), **mixed** (a good start, then too much at once), **all at once** (every action on the first card).

## Top findings

1. **The intro card is the whole manual in most co-op games.** Most of the couch's games show
   every button on one card before play (Bonk Brawl, Snowball Fort, Paint Pilots, Splash Squad, Spacefall,
   Rooftop Rush, Crystal Caves, Knights & Builders, Pillow Keep, Kart Party, Snow Slalom...). Nothing in the
   first minute asks for one action alone. *Suggestion:* a shared "first 30 seconds" pattern in `MiniGame`:
   the card names only the main action, and each other action gets a one-line prompt the first time it is
   useful (Rooftop Rush's signs already do exactly this and are the model to copy).
   **Done** (one button at a time, over your own head or in your own cell, `core/hints.js`): Mega Ball, Ice Hockey, Snowball
   Fort, Bonk Brawl, Portal Pals, Moving Day, Bubble Tower, Paint Party, Snow Slalom, Kart Party, Space
   Race, Paint Pilots, Bean Golf, Splash Squad, and Cook-Off (at the station you face). Rooftop Rush names only the jump; its signs say the rest.
2. **The best onboarding is already in the house:** Grumble Guides (one new job per level: stopper, then bridge, then stairs,
   then digging), the Golden Bean campaign (each level adds one thing), Rooftop Rush (a sign names each move the first
   time it is needed), and Laser Ducks (one action). These are the templates for the rest.
3. **Fixed.** **Sky Hop's first level stacked four new things in its first 40 metres** (jump-through clouds, then a spring,
   a grumble and two pits in the second chunk, a moving platform in the third), and the double jump is never
   asked for on its own. As the game the passport and Coach suggest first for timing, it should teach slowest.
4. **Fixed (step-by-step controls).** Crystal Caves' card listed jump, climb, rope, bomb, and hearts at once.
5. **Team games start with a picker, then everything.** Mega Ball, Ice Hockey, Snowball Fort and Knights &
   Builders put team choice, class choice and three or four actions in front of a child before the first
   touch of the ball. A practice moment (a goal to score alone before kickoff, a target to hit before the
   match clock starts) would separate "learn" from "play".

## Summary

| Game | Where | Verdict | The main issue |
| --- | --- | --- | --- |
| Sky Hop | solo + co-op | good (fixed) | was: four new things in the first 40 m of level 1; now one per stretch, the double jump alone |
| Laser Ducks | solo + co-op | good | one action |
| Crystal Caves | solo + co-op | good (fixed) | was: five actions and hearts on the card; now one button at a time (the first cave is still random) |
| School House games | solo + co-op | good | one action (run or jump to the answer) and a level picker |
| Bubble Buddies | co-op | mixed | blowing bubbles and popping trapped ones are both on the card; bouncing on bubbles is never taught |
| Paint Party | co-op | mixed | walk-to-paint is perfect; dash and bomb arrive at once with grumble mud |
| Spacefall | co-op | all at once | thrust, missile, dash, wrap-around and picking missiles out of walls |
| Bonk Brawl | co-op | all at once | four attacks and the float on one card |
| Kart Party | co-op | mixed | steering is automatic-friendly; hop, drift and items arrive together |
| Mega Ball | co-op | good | team pick, then one thing at a time over your own head: kick, header, sprint |
| Ice Hockey | co-op | good | one thing at a time over your own head: get the puck, shoot (hold), pass, steal |
| Moving Day | co-op | good | one thing at a time over your own head (lift, where to, put it down) until something is home; then throwing and shoving, when there is use for them |
| Snow Slalom | co-op | mixed | steering is enough at first; tuck, brake, jump and push-off are all on the card |
| Portal Pals | co-op | mixed | room 1 needs two portals right away; beside each player it says which button comes next, until they have walked through one |
| Space Race | co-op | good | steer and boost; the slide is optional |
| Rooftop Rush | co-op | good | signs teach slide, wall jump, hook and dash one at a time |
| Cook-Off | co-op | good | starts with the easiest dish; the others unlock during the match |
| Bean Golf | co-op | good | a warm-up hole; fine aim is optional |
| Snowball Fort | co-op | all at once | throw, scoop, wall, gifts and a mode vote |
| Garden Hide & Seek | co-op | good | hide or seek, one action |
| Pillow Keep | co-op | good (fixed) | was: three buttons per class at once; now [A], [B], [C] one at a time per player after the class pick |
| Sky Hop, Laser Ducks (co-op) | co-op | as above | – |
| Splash Squad | co-op | all at once | walk, aim, jump, tool change and a held throw on the first turn |
| Paint Pilots | co-op | all at once | nose, boost, paint, roll and stalling |
| Party Mix | co-op | good | each round has its own ready card with one or two actions |
| Story stages and bosses | co-op | good | built from games already played, with one co-op goal each |

## Per game: findings and suggestions

### On the couch (co-op)

- **Bubble Buddies.** Blow bubbles, pop trapped grumbles, bounce on empty bubbles, escape a bubble, free a
  friend: the card names two, the rest are discovered. *Suggestion:* wave 1 with one slow grumble and the hint
  "blow a bubble at it", the pop hint when the first one is trapped.
- **Paint Party.** Walking paints, which is a perfect first action. The dash, the bomb and the grumble mud
  start at the same moment. *Suggestion:* grumble painters from 20 seconds in.
- **Spacefall.** All at once: thrust, aim, missile, dash, wrapping edges and picking missiles out of walls.
  *Suggestion:* the co-op mode's first wave with slow aliens and only the missile named; the dash prompt the
  first time an alien shoots.
- **Bonk Brawl.** Four attacks and the float on one card. *Suggestion:* name only the punch; uppercut and spin
  as on-screen prompts after the first knock.
- **Kart Party.** Steering plus automatic speed is a good first action; hop, drift and items all start with the
  first lap. *Suggestion:* items from lap 2 (or after the first box with a prompt).
- **Mega Ball and Ice Hockey.** Done: the title says only the goal; a line over your own head names the kick (or the
  shot) first, then the header, the sprint, the pass, and the steal, each when there is use for it.
- **Snow Slalom.** Steering through gates is enough at first; tuck, brake, jump and push-off are on the card.
  *Suggestion:* name steering only; the ramp's orange bars could carry the "[A] jump" prompt.
- **Portal Pals.** Room 1 already needs both portals. Beside each player it says one thing at a time: the one button, the other
  button, and to walk through.
- **Space Race.** Steer and boost; the slide is optional. Good.
- **Rooftop Rush.** Good: signs name slide, wall jump, hook and dash the first time each is needed, in that
  order.
- **Cook-Off.** Good: the easiest dish first, the others unlock during the match.
- **Bean Golf.** Good: a warm-up hole and fine aim as an option.
- **Snowball Fort.** All at once: tap and hold on one button, a snow wall, gifts, plus a three-way vote.
  *Suggestion:* the first match ever as Snow Targets on Fort Meadow without a vote, gifts from the second
  minute.
- **Garden Hide & Seek.** One action per role. Good.
- **Pillow Keep.** All at once: class pick and three buttons per class in a random dungeon. **Fixed (step by step):** after the class picker each player gets their class's [A], then [B], then [C]
  above their bean, each when the last one was used; the card names only the goal.
- **Splash Squad.** All at once on the first turn. *Suggestion:* the first turn of a match: water balloon only,
  no wind; the tool change from the second turn.
- **Paint Pilots.** All at once: nose, boost, paint, roll and stalling. *Suggestion:* the first 20 seconds with
  no enemy planes and a stall warning the first time the nose climbs too steeply.
- **Party Mix.** Good: each round's ready card names one or two actions and everyone taps when ready.
- **Story stages and bosses.** Good: built from games already played, each with one co-op goal.

### Skipping tutorials

Every tutorial or onboarding part can be skipped and is never forced (`core/tutorial.js`): its first card asks
"Show me how" or "I know how to play" (read aloud). Every player who still needs it votes with their own
buttons; it closes when everyone has voted or after 30 s (no vote counts as "Show me how"); if anyone wants it,
it plays, with the steps only for those who chose "Show me how" (the others are marked skipped). And the
pause menu has "Skip the tutorial" while one runs. Remembered per profile (`profile.assist.tutorials`,
`tutSeen`, `tutSkipped`; guests and the couch use the device default; old saves get "on, nothing
seen"). **Turning them back on:** Help me play → "Tutorials and tips" (off skips them all; on again shows
every tutorial again). The parent page lists "Tutorials and tips: off" and how many were skipped.

| Tutorial | How it is skipped | What skipping still gives |
| --- | --- | --- |
| Sky Hop level 1's signs | the first card; the pause menu | nothing to give (the level is the same) |
| Crystal Caves' step-by-step buttons | the first card; the pause menu | – |
| Pillow Keep's step-by-step buttons | the first card (after the class picker); the pause menu | – |
| Læringsmiks' how-to cards (also the School House's Klokka, Pengebutikken, Rimord) | the first card | quick cards: shown 4 s, any jump starts (a master test's own card waits for a jump, except on another try) |
| First-time tips: Spacefall's ship tips, Snowball Fort's tips, Paint Pilots' stall tip, Rooftop Rush's signs | Tutorials and tips off | – |

Not tutorials (not skippable on purpose): Party Mix's ready cards (everyone taps when ready), and the learning
games' level pickers.
