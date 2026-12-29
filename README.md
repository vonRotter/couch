# Couch

A living room to play in. A child walks about among the toys, and playing with one starts the game the child imagines:
the lighthouse on the drawers is Lighthouse Caves, the rocket on the rug is Starhop, the pillow fort is Pillow Keep. Most
of those games stand on their own, in repos of their own. Couch keeps who is playing, the way there and home again, and
the games for the whole family on one screen.

- **The living room** (`src/scenes/room/`): walk to a toy and play, or choose from the menu or with the mouse. The window
  follows the time of day and the season. Photos of games that are won hang on the wall, the mirror is where a child
  chooses how to look, and there is a cat.
- **The games on the couch**: the remotes lead to the shared island, where 1 to 6 players on one screen join with their
  own controllers or keyboards, roam about, and walk onto a pad together to start a game. Children who join as themselves
  get a gift on their own island for the games they finish.

English and Norwegian (bokmål), with optional read-aloud. Built with three.js.

| Toy | Game |
| --- | --- |
| Pillow fort | [Pillow Keep](https://vonrotter.github.io/pillowkeep/) |
| Lighthouse | [Lighthouse Caves](https://vonrotter.github.io/lighthousecaves/) |
| Pirate ship | [Pudding Island](https://vonrotter.github.io/puddingisland/) |
| Snow globe | [Soulspire](https://vonrotter.github.io/soulspire/) |
| Globe | [Beanopocene](https://vonrotter.github.io/beanopocene/) |
| Box of crystals | [Crystal Caves](https://vonrotter.github.io/crystalcaves/) |
| Aquarium | [The Aquarium](https://vonrotter.github.io/aquarium/) |
| Television | the nine classics in the island's Game Hall |
| Building blocks | Knights & Builders: The Golden Bean (here) |
| Tin robots | [Bean Brigade](https://vonrotter.github.io/beanbrigade/) |
| Little island | [The Island](https://vonrotter.github.io/island/) |
| Rocket | [Starhop](https://vonrotter.github.io/starhop/) |
| Spaceships | [Tachyon](https://vonrotter.github.io/tachyon/) |
| Moon base | [Foothold](https://vonrotter.github.io/foothold/) |
| Paint pots and a grey picture | [Starlite](https://vonrotter.github.io/starlite/) |
| Wooden cars | Tenning, by another maker, linked with permission |
| Remotes | playing together (here) |

## How it starts

**Who is playing?** The last player is already chosen, and any keyboard or gamepad steers: [A] goes to the living room as
that child, **New player** makes one (a name on a letter grid, and a colour), and [C] switches read-aloud (on, babble,
off). **Play together** goes straight to the shared island, where everyone joins as a profile or a guest.

## Accessible, not simple (the owner's rule for all the games)

Easy to pick up, hard to master, for a 6-year-old and an 80-year-old who have never held a controller. Two kinds of
difficulty, kept apart:

- **Kept low, for everyone:** holding the controller, reading the screen, knowing what to do next, and why you lost.
- **Kept real:** timing, planning, reading an opponent, and learning from a loss. A fight or a puzzle is never made weak
  to help a beginner; help is a setting the player chooses ("Help me play").

Clear boundaries: a win is a win and a loss is a loss, and a reward is for what was won, not for having played. No
streaks to keep, no daily pressure, nothing made to hook anyone.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
npm test         # every test in headless Chromium (tests/README.md)
```

`.github/workflows/pages.yml` builds and deploys on every push to `main`. It needs **Settings, Pages, Source: GitHub
Actions**, and `main` as the default branch (or listed under Settings, Environments, github-pages).

## Controls

Every player has a stick and three buttons: **A** (jump, confirm), **B** (use), and **C** (the third button: switch tool,
next piece, rope, and the like). Text on screen names the buttons the players actually press: keyboard keys, Xbox letters,
PlayStation symbols, or Nintendo letters. Each game shows its own controls before it starts.

| Device | Move | A (jump) | B (use) | C (third) |
| --- | --- | --- | --- | --- |
| Gamepad 1–4 | Left stick / D-pad | A / Y (✕ / △; Y opens the emote wheel where you walk about) | B, RB, RT (○) | X, LB, LT (□) |
| Keyboard 1 | W A S D | Space | E | Q |
| Keyboard 2 | Arrow keys | Enter | Right Shift | Right Ctrl |
| Keyboard 3 | I J K L | U | O | P |
| Keyboard 4 | Numpad 8 4 5 6 | Numpad 0 | Numpad . | Numpad Enter |

- **Menus:** A picks, B goes back. A gamepad's B never picks anything. A keyboard also picks with E where it does in the
  pause menu, and `Esc` goes back.
- **`Esc` / Start** pauses every game: Resume, Retry, Help me play, End. In the living room and on the shared island it
  opens the menu there.
- **Emotes** on the shared island: Y, or G on a keyboard, opens a small wheel (heart, wave, dance, laugh).
- `M` sound, `N` language, `V` read-aloud, `B` babble instead of speech.
- **Joining the shared island:** A on any device, up to 6 players. With profiles in this browser a card asks who you are: a
  profile (each only once at a time) or a guest. Hold B, carrying nothing, to leave.
- Browsers built on Chromium report at most 4 gamepads, so 5 or 6 players need a keyboard. Some keyboards drop keys when
  many are held at once.

## Help me play

The assists widen access and leave the challenge alone. All are off by default, except the snowball fight's aim help,
which starts at "a little". They are in every pause menu, in the living room's menu, and in the shared island's menu, and
every row is read aloud. They are saved per profile (`profile.assist`) and follow the child into the other games; guests use
the device's own. For the whole screen, the shared island takes the most help anyone playing asked for.

- **Game speed** (100 to 50 %): game time only, not menus, music, or voices.
- **Forgiving timing:** later jumps after an edge, earlier presses before landing, more time to answer, longer warnings.
- **Aim help** (off, a little, a lot): Snowball Fort, Laser Ducks, Spacefall, Paint Pilots, and Pillow Keep.
- **Hold to toggle:** a held button becomes tap on, tap off. Where a button is both tapped and held, a quick double tap
  holds it. A chip under the top bar says who holds what.
- **Buttons:** remap the three buttons on each keyboard scheme and the pad's buttons. Every hint on screen follows.
- **Reduce flashing and shake:** soft glow instead of blinking, no fast blink over 3 Hz, no camera shake.
- **Text size, strong outlines, and simple graphics** (this device).
- **Tutorials and tips:** the first time a game is played it offers to show how, one action at a time (`core/tutorial.js`).
  Every tutorial can be skipped, and skipping holds nothing back.
- **Offers:** after a few tries at the same part, a small card offers the help that fits (forgiving timing or aim, then a
  slower game, then skipping the part where the game can). "Don't ask again" is kept.
- **Symbols:** every colour also has a shape (Coral ●, Sunny ▲, Mint ■, Sky ◆, Grape ★, Tangerine ✚), and so do the teams.

What each game supports, and the audit behind it: [ACCESSIBILITY.md](ACCESSIBILITY.md). The first minutes of each game
against "teach one action at a time": [ONBOARDING.md](ONBOARDING.md).

**The parents' page** (hold View + Start, or H, for 3 seconds in a menu) shows play time per day and game, the skills practised, and
the help that was taken, for this browser only.

## The shared island

**Island hub** (the shared island). The game pads sit in a ring along the shore, each with a floating 3D icon
of its game. A game starts when at least half the players stand on its pad. Two more pads stand
off the ring: the **Story** (a golden book pad on the meadow) and the **Ferry home** on the south
beach, with the Party Pier ferry waiting at its dock: it takes player 1 (who joined first) home to
the living room, or to their island if they came from there, or back to the player picker when player 1 is a guest.
Arriving by ferry, you appear just up the beach from it. The middle of the island is a playground:

- four throwable balls, a basketball hoop (baskets are counted and saved) and a bowling lane
  with six pins (knock them all down within 3 seconds for a strike);
- a trampoline, a bouncy mushroom, a stump staircase and two swings (walk onto a seat to
  ride, A to let go and fly);
- a kickable beach ball and 16 stars to hunt. Each island star can be collected once; collected
  stars are saved and never come back (more stars come from finishing games).

**Together on the shared island** (`src/scenes/hub/`). What the group does with each other:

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
  When all four stand, a crate is a party crate: fireworks. `tests/together.test.mjs`.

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

## The games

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
`tests/bubbletower.test.mjs`.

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
nine of ten gems, and no falls. Files: `skyhop/moves.js` (movement rules, also used by the search in `tests/skyhop.test.mjs`
that proves each level can be finished), `skyhop/more.js`, `skyhop/storm.js`.

**Paint Party** (free-for-all). Walk to paint the floor. A dashes (and shoves),
B lobs a paint bomb. Grab the golden paint can for a Mega Brush. Most floor wins. Grumble painters smear grey mud over the floor (yours too), and mud has to be painted over again. Dash into a grumble or hit it with a paint bomb to make it dizzy and drop its brush. There are more grumbles with more players, and more join during the match.
Free play is the **Paint Cup** (`src/scenes/paint/cup.js`): three rounds of 45 seconds, added up, with rival painters in the empty places
(two when you are alone) who get better each round. Paint a closed loop and everything inside it becomes yours, rival paint and mud
included. The floors: the Bumper Garden, the Conveyor Hall (belts that carry you, fountains that spray your colour), and the
slippery Ice Rink, where a broom sweeps the paint away. Pickups: the Mega Brush, the Turbo Roller, and the Paint Cloud. The story stage
keeps its one minute on the first floor. Tests: `tests/paintcup.test.mjs`.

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
`tests/brawl.test.mjs`.

**Kart Party** (split-screen racing; `src/scenes/kart.js` and `src/scenes/kart/`). Vote on the **Kart Cup** (three tracks, three laps each) or one
track: Party Park (hills and crossing sheep), Red Canyon (a gorge to jump and rolling boulders), and Starlight Road (a road in the sky, partly
without railings, with comets). Six karts are always on the grid: grumbles take the empty places and drive with the same input as the players.
Each player gets their own chase camera (up to a 3x2 grid). The kart drives forward on its own: steer with the stick, stick down to brake, A to
hop, hold A while steering to drift for a mini boost, and press A in the air off a ramp for a trick that boosts on landing. A right on "go"
gives a zoom start. Item boxes (B): Zoom, Banana, Bubble (floats a rival), Shield (takes one hit), and Honk (pushes everybody near away and
clears peels). The front gets more peels and shields, the back more speed. Falling off costs about two seconds in a bubble. Points are 10, 7,
5, 3, 2, and 1, and the leader starts the next race at the back. Tests: `tests/kartcup.test.mjs`.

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
`tests/ballgames.test.mjs`.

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
new parts. Tests: `tests/slalom.test.mjs`.

**Portal Pals** (co-op puzzle, 12 rooms in three wings; vote for all of them or one wing). Top-down rooms. A and B shoot your two portals onto
white walls; walk into one to come out of the other. Anyone can use anyone's portals.
Buttons open doors while someone (or a box) stands on them. Push boxes, even through
portals. Everyone has to reach the gold exit. Hold C (or A+B) to reset a room. Each player's portal pair has its own symbol as well as a color (star, heart, moon, drop, lightning bolt, diamond), also drawn on the floor in front of the portal; standing next to a portal shows a trail of symbols to its partner.
The Light Lab adds light beams that go through portals and light the lamps that open doors, and hot beams that send you back to the start; a
crate stops both. The Old Tower adds bars that shots, light, and portals reach through but you do not. A room done with as few portals as it takes
earns a gold star. The maps are in `src/scenes/portal/rooms.js`, beams and bars in `portal/light.js`. `tests/portal-solver.mjs` solves every
room for one player and finds the fewest portals; `tests/portalwings.test.mjs` walks those solutions in the real game. The story uses the
first two rooms.

**Space Race** (split-screen 3D; `src/scenes/space.js` and `src/scenes/space/`). Vote on the **Star Cup** (three courses of 14 rings, two laps
each) or one course: the Candy Belt, the Black Hole (its pull slings you if you dare to pass close, and swallows you if you go closer), and the
Old Station (tunnels, turning bars, and rings that move). Six rockets fly: grumble pilots take the empty places. The flight model borrows the feel
of arcade flight: turn rates ease in and out with a little inertia, the velocity chases the nose, and holding **B** slides, which keeps your
momentum while the nose swings freely. Hold **A** to boost from a tank that refills on its own; flying cleanly through a ring tops it up, and the
gold ring in the middle fills it and gives a push. **C** fires a star shot, which costs a little of the tank: it breaks small asteroids (and pays
the tank back) and makes a rival tumble; nobody can be hit again for five seconds. Star streams beside the course carry you faster. The cup's
points, grid, results, and map are shared with Kart Party (`src/core/racecup.js`). The story's flight is the plain first course, alone or with
your friends. Tests: `tests/spacecup.test.mjs`.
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
Tests: `tests/runnercup.test.mjs`, where the rivals prove that every course can be finished.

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
anyone leave builds a streak. The story's kitchen has none of these. `tests/cooktour.test.mjs` lets a robot cook (`cookbot.mjs`) win every stop.

**Bean Golf** (mini golf: 3 easy holes, the Candy Course, the Adventure Course, or all 12, by vote). Everyone putts on the same hole at once: the stick
aims, hold B for fine aim, hold A to charge and let go to putt. Six candy holes: warm-up, bumper
bend, windmill, big jump, sliding blocks and a loop. Falling off costs a stroke, 8 strokes puts the
ball in for you, and once the first ball drops the others get 25 seconds. Obstacles such as the windmill turn see-through when a ball is behind them, and balls show through walls as an outline.
The Adventure Course (`src/scenes/golf/back.js`) has ice and sand, see-through pipes, a carousel, a chocolate volcano with the cup in its crater,
fans that blow in turns, and a finale with a boost pad, a jump, and a shortcut. In free play each hole has a star off the easy way: roll over it and
the hole counts one stroke less. Six holes at par or better give four stars, all twelve give five. The story plays the first three holes, without
stars. `tests/golfcourse.test.mjs` checks each new thing and that every hole can be done in par.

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
`tests/siege.test.mjs`.

**Hide & Seek** (one seeker per round, a new place each round). While the seeker looks away from the screen for
9 seconds, everyone else turns into a prop next to identical decoys. Then the seeker has 45 seconds to check props with A;
a wrong one says boing and costs two seconds. B listens: hot, warm, or cold. Hidden players wobble when they move, now and then
one giggles, and C whistles for a point but gives away roughly where. A found player can shake a prop to fool the seeker.
The places (`src/scenes/hideseek/places.js`): the garden, the toy room, where a train shakes everything beside its track (a good
moment to move) and bumps whoever stands on it, and the museum at night, where the seeker carries the only light. Everyone seeks
once (two players twice, up to 4 rounds); with 5–6 players the final score evens out who got to seek. Alone you take turns with
Detective Grumble (`hideseek/tricks.js`), who goes by what he sees and hears: props that shuffle, whistles, and what he has not
checked yet. Five stars alone for finding everybody in both your rounds and staying hidden in both of his.
`tests/hideplaces.test.mjs`.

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
stars for winning. `tests/castlefields.test.mjs`.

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

**Pillow Keep** (co-op dungeon crawl, Gauntlet and Diablo style, five random floors; the pillow fort in the
living room is the bigger game for one). Everyone picks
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
stars, one more for two dares, and one for never napping all together. `tests/keepdares.test.mjs`, robot team in `keepbot.mjs`.

**Grumble Guides** (co-op puzzle, Lemmings style, 12 levels). Grumbles pop out of a hot-air balloon
and march along; guide enough of them home. Every player has a cursor ring: A gives the grumble under
it the current job, C switches job, and holding B runs the game at triple speed. Jobs: Stopper (A
again lets it go), Bridge, Stairs, Dig down, Tunnel, Umbrella, Climber (straight up any wall), and Gum pop (a bubble that bursts
and takes the dirt around it along; the grumble floats back to the start; pink shows beforehand which dirt will go); the job bar shows what is left, and a job
that did nothing goes back into it. A level whose jobs are all used with nobody able to get home ends by itself and says so; a lost level gives no stars. Levels 6 to 12 add
mushrooms that throw grumbles up, pipes, and a bell that opens the gates (`guides/levels2.js`, `guides/more.js`; worked solutions
for every level in `tests/guides.test.mjs`).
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
`tests/splashisles.test.mjs`.

**Crystal Caves** (co-op cave run, Spelunky style: three depths, camps between them, and a climb out). Every run is a new cave stitched
from hand-made rooms, and each one is checked to be passable without ropes or bombs before you see it.
Run, jump (A) and climb ladders, vines and ropes. B shoots a rope up (down+B hangs it over a ledge),
and C drops a pop bomb that breaks dirt and only bounces players. Collect gold and gems, and carry
the lost puppy on your head to the exit for a team bonus. Hazards are soft: bouncy mushrooms, mud,
sticky honey and rolling snowballs; a long fall only makes you dizzy. Stragglers float to the leader
in a bubble, and sparkles show the way after a while. The first time, the buttons come
one at a time above each bean (jump, rope, climb, bomb, hearts; skippable). The entrance is a safe start: no
snowball rolls at it, no stalactite hangs over it and bats roost out of swooping reach. Dangers: spikes, hot goo (icy water in the frost cave), crumbly floors, falling stalactites (they shake first), swooping bats, patrolling grumbles, pea plants and rolling boulders. Each player has 3 hearts; jumping on a bat or grumble makes it dizzy instead. At zero hearts you become a ghost who floats along with the others until the next depth, where you come back with 3 hearts. 
What is at stake is the team's **lamp** (`src/scenes/cave/lamp.js`): three lights, shown at the top. When everyone is a ghost one goes out, the depth
restarts with a new layout, and half of the gems each of you carried are gone. Five and a half minutes in one cave also costs a light (with a
warning a minute before): the fairies carry you to the door. No lights left, and the run is lost, with no stars; the card says where, and
what took the last heart and how to meet it. A lost run can go on from where it ended (the camp before that cave with 30 borrowed gems, or the
Crystal Heart) with a full lamp: getting out that way gives one star, the whole trip in one go three. Between the caves lies **Digby's camp** (`src/scenes/cave/more.js`): the mole sells three of seven pieces of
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
The story and the school keep their fixed rounds and have no finale. `tests/partyfinale.test.mjs`.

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

**Laser Ducks** (classic Duck Hunt with laser guns; also opened from the island). Vote Game A (one duck), Game B
(two ducks) or Clay Shooting, and with 2+ players Team or Versus. Every player has a crosshair in
their color (stick, with a little aim assist) and fires a laser with A; on a computer the mouse aims
and clicks for player 1, like a light gun. Three shots per flight, ten ducks per round, and each round
needs a rising number of hits (4, 5, 6, 7, 8 and 8; 9 on a faster hunt). The first three rounds also climb in speed (0.7, 0.9, 1.1 of
the ducks' own pace, then 1.3 and up as before), and a near miss says whether the shot went behind the duck or too far ahead. A round that falls short is flown again; the third time the hunt is over. The dog fetches
what you hit and laughs when everyone misses. The best score is saved (per profile when opened for one child).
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

## Learning games (LÆRING)

Three educational games in Norwegian (bokmål), marked with a green **LÆRING** badge on the
shared island. The School House on the island opens them too (plus the quiz), for one child with their own level and progress. Jump on the green book button in the settings corner to show or hide them;
the choice is saved. Before each round every player picks their own level (Lett, Middels,
Vanskelig), so younger and older kids can play together. A mistake never takes a point away.

They all grow while you play: **three right in a row** gives a bonus point and trickier tasks (a mistake breaks the row
and steps the tasks down one notch), and the **answer thief** (Svartyven, a masked grumble) sneaks in, grabs an answer and runs for the
fence: catch it for a point (`src/scenes/learn/more.js`). Tests: `tests/learnmore.test.mjs`.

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
grade 1) and shown as three medals in the island's School House; on the shared island they last for the session.

| Test | What you do | What it teaches | Grades 1 / 2 / 3 |
|---|---|---|---|
| *Tårnklokka* (Klokka), `clocktower.js` | the town clock lies on the square: push the long hand round with your body, the short one follows; jump rings the bell. Five strokes | making a time instead of reading it, which way is shorter, where the short hand stands at "halv fire" | 140 / 110 / 80 s; tasks with before and after ("et kvarter før halv to") in the last 1 / 2 / 3 (at Lett from grade 2); the sleepy grumble who pushes the hand the wrong way (run at him) comes from task 4 / 3 / 2 |
| *Handleturen* (Pengebutikken), `market.js` | four trips with a list and a purse; stand on a stall's mat, jump buys | comparing prices before spending, working out if a package deal pays. The purse is always enough for the cheapest way and for no other | 160 / 125 / 95 s; more package deals, two of the same, three things |
| *Rimelva* (Rimord), `raftriver.js` | hop over three rivers on swaying rafts; only words that rhyme with the troll's carry you | listening to the end of a word, reading ahead and timing | 150 / 125 / 100 s; a raft sinks after 14 / 11.5 / 9.5 s; more rows; in grade 3 the troll changes his word half way |

Every task is checked by its maker, so it can always be done. In the shopping trip a failed trip starts over with the same prices; in
the river a wrong raft is gone and you are back where you hopped from; a bell stroke before anybody moved the hand is free.
After a loss, jump starts the same test again at once with new things to do (only a win gives stars then), and [B] goes home.
Forgiving timing (Help me play) gives more time and slower sinking. **Stars:** 5 for winning a learning game's last act (also the king and
the airship); for a child on their own a loss gives none, on the shared island 3 (`actStars` in `learn/more.js`).

Measured with simulated players (not people), 20 tests per cell, grade 1, levels Lett / Middels / Vanskelig, tests won: *practised*
(thinks about 1 s per thing, 95-97 % right) and *newcomer* (about 3 s, 70 % right, in the shop 55 %), *random buttons*:

| Test | practised | newcomer | random buttons |
|---|---|---|---|
| Tårnklokka | 20 / 18 / 20 | 7 / 12 / 13 | 0 / 0 / 0 |
| Handleturen | 20 / 20 / 20 | 15 / 16 / 15 | 0 / 0 / 0 |
| Rimelva | 19 / 20 / 20 | 5 / 7 / 5 | 0 / 1 / 0 |

The next grades (10 per level, 30 per cell, grade 2 / grade 3): practised 29 / 30, 30 / 30 and 29 / 30 of 30; newcomer 18 / 11, 10 / 0 and
9 / 2; random buttons 0 everywhere.

Tests: `tests/mastertest.test.mjs`.

## The other games, and what they share

Everything under `vonrotter.github.io` shares the browser's storage. That is the whole connection: no server, no account.

- **Couch owns the profiles** (`couch-party.profiles`: name, colour, hat, voice, language, and help settings).
- **Opening a game:** `<game>/?profile=<id>&name=<name>&return=<url>&lang=en|no`. Every game also opens without them.
- **Its save** is its own, `p.<id>.<game>`. Nobody writes to another game's save.
- **What was achieved:** `p.<id>.island.from.<game>` = `{ v: 1, done: { <event>: <ms, the first time> } }`. The room hangs up
  a photo for the event that means the whole game is won (`WON` in `core/guestlink.js`).
- **Play time:** `p.<id>.time.<game>` = `{ v: 1, days: { 'YYYY-MM-DD': seconds } }`, for the parents' page.
- **Playing together:** `p.<id>.coop` is a mailbox. Couch puts in coins, badges, and decorations for games finished
  together, once per game and day (`core/coop.js`), and the island takes them out.
- **Coming back** (`core/link.js`): `#solo` is the living room as the last child; `?together=<id>` is the shared island with
  that child, and its ferry goes back to the island; `?play=<game>&opts=<json>&profile=<id>&return=<url>` is one of Couch's
  own games for one child, and then back. A `return` to another site is refused.
- **Games by other makers** (`OUTSIDE` in `core/guestlink.js`) open in `visit.html`, our own page with the game in a frame
  and a bar that leads back. Their site is told nothing about the child.

## Code layout

```
src/
  main.js            the game loop, scenes, where a link leads (follow), pause menu, launching the other games
  visit.js           visit.html: a game from another site in a frame
  core/
    link.js          the addresses that lead into Couch
    guestlink.js     what the other games tell: which are won; games by other makers
    moved.js         play time and names of games that moved out
    coop.js          gifts for playing together
    profiles.js      profiles, the player picker, the join card
    roster.js        joined players, colours, hats, stars, the save slots
    input.js         keyboards and gamepads -> one controller shape, button names, remapping, hold to toggle
    assist.js  assistmenu.js   "Help me play": settings, offers, the page
    tutorial.js      tutorials, one action at a time
    passport.js      genres and skills played, play time; parentpage.js shows them
    voice.js  voices.js  babble.js   read-aloud and the voices
    audio.js         sound effects and music, all synthesised
    emotes.js        the emote wheel
    place.js         what the group builds on the shared island
    character.js  palette.js  world.js  critters.js  particles.js  outline.js  gfx.js   how things look
    scene.js  minigame.js  teams.js  vote.js  travel.js  racecup.js  physics2d.js  edu.js   shared by the games
    ui.js  i18n.js   overlays; texts (modules add their own with addStrings)
  scenes/
    start.js         Who is playing?
    room/            the living room: toys.js says what each toy starts, room.js is the scene
    hub.js  hub/     the shared island: pads, playground, and the place the group builds
    <game>.js  <game>/   one game each; party.js with party/ has one file per round, learnmix.js with learn/ the
                     learning rounds, castle-campaign.js the Golden Bean, keep.js the co-op Pillow Keep
```

- **A new game together:** subclass `MiniGame`, register it in `GAMES` in `main.js`, and give it a pad in `PADS` in
  `scenes/hub.js` and an icon in `scenes/hub-icons.js`.
- **A new Party Mix round:** subclass `Round` from `scenes/party/common.js` (set `done` when it ends, return a
  higher-is-better `score(p)`), and add it to `ROUNDS` in `scenes/party.js`.
- **A new toy:** add it to `scenes/room/toys.js`.
- `window.game.simulate(seconds)` runs the game in fixed steps without drawing, for the tests.

## Assets and licenses

- All 3D art is built in code from three.js primitives.
- All sound and music is synthesized at runtime with the Web Audio API.
- Font: [Fredoka](https://github.com/hafontia/Fredoka-One) via `@fontsource/fredoka`, SIL Open Font License 1.1.
- [three.js](https://threejs.org), MIT License.
