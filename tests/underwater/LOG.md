# Underwater round log

The owner: "Under water needs a lot of work. It looks very unfinished, the swimming looks off, the crab i saw didnt
have a body, and in general everything under water looked pretty unappealing." Scope: look, swimming and creatures
(the dive's rules stay as they are), every crab type checked; no invisible walls (the dive's ends, and an audit of
the solo island's and Shell Isle's edges); the graphics looks (core/gfx.js) go on to the dive, the Game Hall and the
cottage.

## The comparison

`ISLAND_URL=... TAG=before|after UW_DIR=folder node tests/underwater/compare.mjs` (ONLY=a,b for a part): frozen
moments, 1280x720 JPGs. "Before" was shot on an untouched copy of a79006f on its own dev server (port 5177), with
the default look pinned like every test (the dive did not use the looks then).
Spots: surface (the boat from below), shallows, reef, deep, cave, both ends of the dive, a night dive (shallows and
reef), every crab type (red, snow, lobster, a crab on the reef slope, on its back, a lobster in a net, the lost
babies, a big shell; hermit crabs after), the swim stroke (three moments, swimming up, idle), the Game Hall (day,
night) and the cottage (day, night).

What the before shots show: the surface is a flat light band with a hard edge, the light shafts flat rectangles, the
floor one beige profile pushed back into the screen (the trench reads as a funnel), seaweed stacked boxes, the bean
a capsule tilted on its side with slab flippers; nothing at either end of the dive (the sand just goes on); crabs
are small at the dive's camera distance, a snow crab is pale on pale sand, a crab on the reef slope sinks half into
it, a crab on its back shows little body, the lobster in its net is mostly net.

## Steps
1. The comparison script and the before shots.
2. The sea, the swim stroke, the creatures and the looks (one commit: dive.js ties them together).
   - divesea.js (new): the water (a backdrop round the camera whose colour follows the view and the depth; the fog
     is the same colour), the surface from below (a wavy sheet, light lines rippling on it, fading softly into the
     distance; no hard edge), the boat's hull from below (a rounded hull, keel, propeller, the ladder, its shadow
     on the surface), soft light shafts (a gradient, fading with depth and distance, swaying slowly; none in the
     cave), caustics on the sand in the shallows (the floor's shader; still with Reduce flashing), the floor as a
     height field (the lane is floorY exactly; behind it a back layer rising toward far reef ridges; in front it
     falls away to the lowest floor nearby, so a slope never stands between the camera and the bean), sand with
     ripples, patches and pebbles, rock where steep (cracks, moss, crusts), rocks, branch and brain corals, tube
     sponges, anemones, sea fans, sea grass and starfish (merged by chunks, one material, swaying by a vertex
     shader), a far silhouette layer, kelp (curved ribbons with leaves and floats; the picking kind one mesh each).
   - The ends: the island's rock foundation from the floor up through the surface at the west end, the glow
     cave's back wall at the east end, both standing REACH (0.62 m, the bean's reach lying flat) beyond the stop,
     so the bean's head touches the face; boulders set into the faces never stick out past the face at the lane
     or in front of it. A bump: bubbles at the face, a soft thud, a squash (dive.js bumpRock). The camera stops
     7.5 m inside each end, so the rock is in view before the bean gets there. The glow cave's roof is rock from
     the surface down: its underside is a ceiling in the cave and its face at the mouth a wall (before, the bean
     swam through the roof's rocks). The surface: the camera stays under it (it could poke through before).
   - diveswim.js (new): the stroke (see the file's notes): body along the way it swims, face to the camera,
     flippers kicking in turn, arms pulling (a fast pull, a slow recovery), a roll per kick, upright treading
     water with a bob when still, turning round over the top, a breath of bubbles per stroke from the
     mouthpiece; the gear: a round mask and strap, mouthpiece and hose, tank with valve and straps, arms with
     mittens, flipper blades, the scooter held out in front. [A] (the kick) stretches the bean a little.
   - Creatures: crabs are 1.3x in the dive (they were small at the dive's camera distance), stand on slopes
     leaning with them (seat()), have a soft shadow on the sand (a pale snow crab shows on pale sand), lobsters
     turn three-quarters the way they walk (the tail shows) and face you to wave, a crab on its back is tipped
     toward the camera and shows a pale belly plate (models7.js: every crab has one now, under the shell), a
     hermit crab in its shell walks on the shelf. divecreatures.js (new): a turtle (domed shell with plates,
     belly, head with a smile, paddling flippers) that turns round before the ends instead of popping from one
     end to the other, a school of little fish (body and tail) that turns smoothly and swishes, jellies with a
     pulsing bell and trailing ribbons (night jellies too). Fish critters turn smoothly, three-quarters to the
     camera, and swish their tails (sea.js makeFish: the tail on a pivot, a rounder body: also the thumbnails).
   - The looks: divelook.js (new): glow (night glow and the cave's crystals; a grade by depth and a cool night),
     life (surface ripples, drifting specks, stronger sway, the boat's bob), light (caustics, a rim on the diver),
     mini (focused on the diver). Simple graphics: straight to the screen, no caustics or specks, half the shafts.
     gfxlook.js: the Game Hall and the cottage get their own look parts (a warm lamplight grade in the cottage,
     warmer at night, a neon grade in the hall; lamps, screens and the fire glow by day indoors; a warm rim on the
     beans; contact shading under the hall's cabinets and the cottage's furniture).
3. Night and rock tweaks, the tests (committed as da06108 when the session stopped at a usage limit).
   - Night: the critters' halos are soft camera-facing glows (divenight.js makeHalo: a gradient sprite, no hard
     sphere edge, no white core that flared under the bloom); the dive's bloom is gentler (dark * 0.8, at most
     0.75). Steep rock: soft patches and darker streaks, no crack lines (they read as a maze).
   - The cottage's contact shading also finds the room's own pieces (the fireplace), not only placed furniture.
   - tests/underwater/dive.test.mjs: every crab type (red, snow, lobster, hermit in a shell, flipped red and
     hermit, red and lobster in a net, babies, parents, a shell to find; one on the reef slope) has a body, sits on
     the floor and is seen from the camera (9 rays over its body: a ray that ends behind it missed its shape, one
     that stops in front of it is hidden); a hermit without a shell has a body (the model); the stroke; the ends,
     the cave roof and the surface; Reduce flashing; simple graphics and each look in the dive; the Game Hall's and
     the cottage's looks (and none with simple graphics); no console errors.
4. The island edge audit (tests/underwater/edges.mjs): for every obstacle of the solo island and Shell Isle, rays
   from the ankles to above the head from just outside its edge, back toward it; an edge where the first thing
   you see is more than 0.45 m behind the stop is an invisible stop. Upright triangles filed in a 1 m grid (a
   raycast of the whole island per ray ran out of memory and took the container down). Crab Cove's props are
   drawn only near the cove: the audit shows them. A new island and one with everything open.
   Fixed (each now a stop you see):
   - the broken greenhouse: only the white frame while the glass is gone, its walls air between the posts; now a
     low wooden wall and a rail at hip height along its foot (the doorway open), with or without glass
   - the barrels trail's high plank (a top at 1.3 m on two legs: air below it, from the side): rails between
     the legs, on both sides, the plank's length
   - the hollow tree's branch step (2.15 m up: a wall of air below it): a leafy bush under it
   - the washing line by Aunt Hazel's: two posts either side of the stop (a typo), now one post where you stop
   - the ferry's badge board: its posts' stops were mirrored (0.4 m off each post), now on the posts
   - the castle gate from behind: the recess behind the door was blocked by air at the towers' back line; a
     back wall now
   - the Bean Brigade's lookout tower: you stopped between its four legs: rails between the legs
   Left (with why): see the report; all are within a few tenths of a metre of something you see (a shop's
   awning post with its crates, the café's umbrella tables where the table top stops you, the garden beds' and
   the hall's corners, the tent's 10 cm slits between panels, the mine posts set into the cliff, the dive boat's
   air tanks on a rocking boat).
5. Simple graphics and the cost (tests/underwater/cost.mjs: ms per frame, SwiftShader 1280x720, the loop stopped,
   10 frames after 4, the average of the shallows, the deep and a night dive; the old dive measured on the
   untouched tree at a79006f). Simple graphics now also draws a plain floor (no noise in its shader), leaves out
   the back band of props and the farthest ridge row (divesea.js uDetail, lessWhenSimple). Night halos a little
   softer still.

   | look | ms (shallows / deep / night) | vs the old dive |
   | --- | --- | --- |
   | the old dive | 71 / 56 / 68 | 1.0x |
   | simple graphics | 254 / 218 / 256 | 3.7x |
   | living world | 269 / 211 / 248 | 3.7x |
   | softer light | 287 / 202 / 267 | 3.9x |
   | default (glow, life, light) | 508 / 467 / 588 | 8.0x |
   | glow and colour | 504 / 494 / 600 | 8.2x |
   | miniature | 733 / 682 / 760 | 11.2x |
   | all four | 762 / 684 / 838 | 11.7x |

   A frame at a sixteenth of the pixels took 89 ms against about 240: two thirds of the cost is per pixel (a
   floor, a surface, far ridges and rock walls where the old dive had a flat backdrop), a third the triangles
   (about 140 000 drawn). The noise between runs is about 10%. In software only the ratios mean anything.
6. Simple graphics lighter (the owner's choice: lighter before it ships). A fault in cost.mjs first: it switched
   the look without a step of the game, so the sea kept the default look's floor, surface and props, and the
   "simple graphics" row above was measured with the default look's sea. Fixed (one step after the switch); the
   untouched sea measured again with it: simple graphics 209 / 214 / 217 ms, 3.3x. Then:
   - the floor and the surface get simple graphics' own shaders (#define UW_SIMPLE): the switched-off noise and
     caustics behind a uniform still cost about 70 ms a frame in software drawing; the surface's sheet is
     coarser in simple graphics (60 x 12 instead of 150 x 50; its waves are small there)
   - the floor in 24 m pieces sharing one vertex buffer (the pieces out of view are not drawn; every look)
   - simple graphics leave out every other prop of the middle (z -3 to -7) and front bands, as well as the back
     band (a counter, not the random numbers: everything else stands where it stood)

   | look | ms (shallows / deep / night) | vs the old dive |
   | --- | --- | --- |
   | the old dive | 71 / 56 / 68 | 1.0x |
   | simple graphics, before | 209 / 214 / 217 | 3.3x |
   | simple graphics, now | 134 / 128 / 155 | 2.1x |
   | living world | 267 / 216 / 254 | 3.8x |
   | softer light | 265 / 205 / 234 | 3.6x |
   | default (glow, life, light) | 494 / 430 / 637 | 8.0x |
   | glow and colour | 488 / 445 / 639 | 8.1x |
   | miniature | 622 / 594 / 724 | 9.9x |
   | all four | 718 / 731 / 883 | 11.9x |
7. The last small invisible stops (the owner's choice after this round). The audit first got sharper, so it stops
   reporting what you can see: rays every 5 cm (it missed 6 to 10 cm rails and boards), from the deck where the
   bean stands on one (it looked from the sea floor under the dive boat), and a flat top within 0.45 m counts (a
   table top's 6 cm rim). That cleared 7 (the fence by the garden, the lookout tower, the café's two tables, the
   mushroom step, the burrow's cliff door, the old door in the cliff). The other 15 were real, from 3 cm to 1.8 m:
   - the store's produce crates: four circles half a metre off the crates; now a box over each pair
   - the store's barrel and crate: one big circle, air between and beside them; now one each
   - Aunt Hazel's garden beds: on a slope, buried at the uphill end and floating at the other; each bed now stands
     12 cm over the ground where you stop by it, its sides down to the ground, a stop per row
   - the Game Hall's walls: stops twice as thick as the walls
   - the fairground tent: its open side faced away from the door, and the stop ran across the opening, 0.4 m off
     centre; now the stop is the ring. (First a red rope closed the back opening; then the opening was turned to the
     door side, three panels wide, where the counter, the bulbs and the duck rail always faced, and the back closed)
   - the castle gate: air beside the door, out to the towers; a stone frame there now
   - the woodpile: turned 0.2 rad inside a square stop; now square to the world, its stop its own size
   - the dive boat's air tanks: a 9 cm slit between them; a rack of two straps round both
   - the rockfall: its front corners; two low rocks there
   - the café's menu board, Pip's gadget bench (turned): along their length now (longObs)
   - the trophy shelf, the trail's log step, the magic-ball switch's shield, the burrow's rock: the size of what
     you see
   tests/underwater/edges.test.mjs runs the audit (a new island and everything open): 0 invisible stops.

8. Simple graphics lighter on the island itself (the owner's choice: speed on slow machines). Measured with the
   bean stood on every walkable spot of an 8 m grid (148 spots, everything open, noon), simple graphics, SwiftShader
   at 1280x720, the loop stopped: median 229 ms a frame (165-328), 140-1084 draw calls, 165-281 k triangles.
   Taking parts away at four spots: shadows about a third, the baked props about 40 %, the ground about 30 %. But
   halving the triangles moved the time little: the cost is per pixel, and the four lamp point lights were in every
   pixel's sums by day at intensity 0 (327 to 236 ms at the busiest spot with them off).
   - the lamps' point lights are switched off by day, not only dark (island.js); at dusk the materials recompile
     once: one frame about 4x as long (860 ms against 230 here), once a session
   - the ground and the baked props are cut in 20 m tiles (map.js TILE, bake(root, tile)): the view and the shadow
     skip the tiles out of sight. Alone (A/B, a 12 m grid, two runs each, 65 spots): -8 % median, triangles halved,
     draw calls +7 %
   Both together: median 229 to 157 ms (about -31 %). Frozen moments against the live site at noon and at night:
   only moving things differ (gulls, villagers, a barrel on the pier). Not done (they change the look; the owner
   said not now): drawing at 75 % resolution (-39 % more), plain shadow sampling (-17 % more, jagged edges).
