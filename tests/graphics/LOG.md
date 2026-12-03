# Graphics trial log

The owner wants to "push the graphics just a bit" and chooses from pictures. Four looks, each with its own switch,
on the solo island first (core/gfx.js: the switches and the post-processing chain; solo/gfxlook.js: the island's
side). During the trial `DEFAULT_LOOK` in core/gfx.js was all off; the owner's choice is at the end of this log.

## Switches

- Address (the trial, never saved): `?gfx=glow,life,light,mini` (any of them), `?gfx=all`, `?gfx=none`.
- Tests and the comparison: `game.gfx.trial(['glow', 'mini'])`.
- Players (per device, saved): Help me play > Graphics… (Simple graphics and each look). A choice there wins over
  `?gfx=`.
- The default for everyone: `DEFAULT_LOOK` in core/gfx.js (all off during the trial; now glow, life and light).

## The comparison

`GFX_DIR=/some/folder node tests/graphics/compare.mjs [--cost]`: five spots (the square on a spring morning, the
beach on a summer day, the lighthouse on an autumn evening, the cottage on a winter night, a close shot of the bean
with Aunt Hazel), each frozen (the game loop stops) and shot with now / each look alone / all four, 1280x720 at
device scale 2, plus `index.html` (a grid per spot). `--cost` adds ms per frame per look (SwiftShader, 1280x720,
scale 1: relative only); `--cost-only` measures without shooting and puts the new numbers in an existing page.

## Steps

1. Plumbing: `game.gfx` (core/gfx.js), the island draws through `IslandLook.render()`; with no look on it draws
   straight to the screen exactly as before. The comparison script; "now" shots taken and looked at (square, beach,
   lighthouse, cottage, close: the name tag reads, the island HUD as usual).
2. Glow and colour (`glow`). Bloom: UnrealBloomPass (quarter-size first mip) that picks up only what carries a glow
   mark in the picture's alpha channel (core/gfx.js markGlow / glowBlend): a first try with a brightness threshold
   bloomed the lamp-lit snowy cottage wall into a white blob (that wall is 3.8x white in linear light at night;
   by day a few pixels reach 1.6), so brightness alone cannot pick the lamps. The mark is alpha below 1 (every other
   pixel is exactly 1): a second try marked with alpha above 1, and additive sparkles (a hidden chest's halo, the
   Zip-Zap's tip) bloomed by day too. Marked: lamps and lanterns (M.lamp,
   the lighthouse lamp, the greenhouse lamps), lit windows (M.win, every villager's own), the arcade screens, the
   lighthouse beam and fireflies at night; the magic ball (its own copy of its star material), its aim dots and the
   ghost ship's lanterns always. Colour grade (ShaderPass, linear, before OutputPass): a tint and a little saturation
   by hour (warm morning, neutral day, golden evening, cool blue night) and season (winter cooler, autumn warmer); it
   multiplies, so black outlines stay black. A slow 0.2 Hz breath of the bloom (8 %), none with Reduce flashing.
   Seen: cottage at night (windows and lamps glow softly, the lit wall does not), lighthouse in the evening (lamp
   and beam glow, golden grade), square in the morning (no glow by day, a faint warm tint; the Zip-Zap's tip glows).
3. Softer light (`light`). PCF shadows (PCFSoftShadowMap is gone in three r186: it falls back to PCF with a
   warning; PCF's Vogel-disk filter follows `shadow.radius`, a uniform, so no shader changes): radius 4 instead
   of 1, the bias as before. A faint rim of sky light (fresnel, cube of 1 - N.V, 0.28, half at night) on the bean's
   and the villagers' toon materials (copies swapped in, the originals put back when off). Contact shading: a soft
   dark patch (alpha 0.32) under every static prop on the ground that is 0.75 m or wider (trees, bushes, rocks,
   houses, lamps, benches, fences: map.js footprints(), one InstancedMesh, tilted to the slope) and under the bean
   and each villager (smaller in the air). Single flowers and tufts got one at first and looked spotty: left out.
   Seen: close shot (a light edge on the bean and Aunt Hazel, softer shadow edges), cottage at night and the square
   (trees, lamps, benches and fences sit on the ground).
4. Miniature look (`mini`, went in with step 3's commit). Two ShaderPasses (horizontal, vertical; a 9-tap Gaussian
   on linear filtering, widest step 2.4 px x pixel ratio): sharp in a band of 0.16 (screen heights) around the
   bean's height on screen, blur growing over the next 0.32, a touch more saturation (7 %). Eased (0.3 s) to off in
   menus, panels and dialogs (mode not 'walk'), inside the Game Hall (its boards and signs have text) and the cottage,
   and with Strong outlines on. Name tags, the HUD and toasts are page text and never blurred. Seen: the square
   (top and bottom soft, the bean and the square sharp) and the lighthouse (its top soft, the bean sharp).
5. Living world (`life`). Wind: the baked leaf meshes (seasonlook.js keeps them: trees and bushes, every season's
   colours) and the grass tufts get material copies with a vertex sway (world space: a slow sway plus a small
   per-leaf flutter, 4.5 cm; twice on rainy days, three times the day after a storm); stills cannot show it.
   Water: the island's own water material gets foam where the water is shallow (a 192x192 depth map from
   heightAt, made once when first switched on), a second faint line running out from the shore, and rare slow
   glints further out (dimmer at night). Particles: already there and kept as they are (seasonlook.js petals,
   autumn leaves, snow and snowy roofs; life.js fireflies at night): nothing new is added. With this look the
   fireflies glow up and fade one by one (steady with Reduce flashing) and leaves and petals tumble a little more.
   Seen: the beach (a white foam line along the sand, a few glints: the first try had too many, cut to about a
   third), the lighthouse (foam along the curve of the beach).
6. Settings: Help me play has a "Graphics…" row (its value: "2 of 4 on" or "simple") that opens a page for this
   device: Simple graphics, Glow and colour, Living world, Softer light, Miniature look, Back (en + no strings,
   read aloud like the other rows). The looks are the device's (localStorage `couch.gfx`), not the profile's: a slow
   device is slow for every child on it. A choice made there wins over `?gfx=`. Automatic step-down (core/gfx.js
   measure / judge): only while looks are on from `DEFAULT_LOOK` (never after a choice, never with `?gfx=`), once
   per page: after 2.5 s on the island, 90 frames of the real loop; a median slower than 40 ms (25 fps) saves simple
   graphics (marked `auto`) and shows a toast saying so and where to change it. With `DEFAULT_LOOK` all off (the
   trial) it never runs.
7. Tests: tests/graphics/switches.test.mjs (7 tests). Note for test writers: in SwiftShader a 1280x720 frame with
   the looks on takes about a second of GPU time, the rAF loop queues frames faster than that, and a screenshot then
   waits for the queue: the test pauses the loop for its screenshots (and gives a panel over the island 120 s).

## Relative cost

SwiftShader (software rendering) at 1280x720, scale 1, ms per frame with the loop stopped (each frame read back),
the same frozen moment per look. Only the ratios mean anything; a real GPU is far faster, and full-screen passes cost
relatively more in software than on a GPU. Measured with `--cost-only` on a nearly quiet machine:

| look | square (spring morning) | lighthouse (autumn evening) |
| --- | --- | --- |
| now (all off) | 367 ms (1.0x) | 256 ms (1.0x) |
| glow and colour | 644 ms (1.8x) | 558 ms (2.2x) |
| living world | 336 ms (0.9x) | 254 ms (1.0x) |
| softer light | 352 ms (1.0x) | 268 ms (1.05x) |
| miniature look | 829 ms (2.3x) | 734 ms (2.9x) |
| all four | 923 ms (2.5x) | 1211 ms (4.7x) |

Two noisier runs (the suite, or another tree's tests, running beside it) gave the same order: living world and
softer light within noise of now, glow about 1.8-2x, mini about 2.2-2.4x, all four 2.4-3.8x. Most of the glow and
mini cost is the composer itself (a full-size half-float target with 4x MSAA, then full-screen passes); glow adds the
bloom mips on top, mini two blur passes. With both on they share one composer.

## What the pictures show

- Glow and colour: the clearest gain. The lighthouse in the evening: the lamp, the beam and the windows glow, the
  golden grade warms the whole picture; the cottage on a winter night: windows and lamps glow, the snow stays white.
  By day only the grade and the Zip-Zap's tip change. The lamp beside the cottage spreads a warm halo over the edge
  of the snowy roof (bright, not blown out). The beam is strong with every look on.
- Softer light: subtle. Shadow edges soften, the contact patches sit trees, benches, fences and the bean on the
  ground (best in the square and the cottage); the rim is a faint light edge on the bean and Aunt Hazel in the close
  shot.
- Living world: in stills only the water shows (a white foam line along the beach and the lighthouse's curve, a few
  glints); the sway, the firefly twinkle and the tumbling leaves need a live look (`?gfx=life`).
- Miniature look: lovely in the close shot (the bean and Aunt Hazel sharp, the square soft behind them). Too much at
  a distance: at the lighthouse the lamp and the top of the tower go soft, and on the beach the ship's mast smears
  into streaks and the gulls vanish. The name tags stay sharp (page text).
- The HUD, toasts and name tags are the same in every look. (A toast shown in one shot and not another is the
  toast's own timing, not the look.)

## Recommendations

1. Glow and colour: keep. The best look-per-cost; consider making it the default where the device copes (the
   step-down then catches slow ones).
2. Softer light: keep, and it can be on by default: it costs nothing measurable and grounds the props.
3. Living world: keep, on by default: no measurable cost, the foam reads well; check the sway live first.
4. Miniature look: keep as an option, off by default. It is the most expensive and blurs landmarks at the top of
   the screen; if wanted on by default, halve the blur (2.4 px to about 1.2) or widen the sharp band.

## Suites

Full suite (README command) on an untouched copy of the tree at bc11dd1 on its own dev server: every file passes.
The four last games files (coop4, learning, solo, story) were cut off by a container restart (their dev server went
away: ERR_CONNECTION_REFUSED) and were run again on the same copy.

## The owner's choice (after the comparison page)

- On for a new device: glow and colour, living world, softer light (`DEFAULT_LOOK`). The automatic step-down is now
  live: a device that draws slowly in its first seconds on the island steps down to simple graphics by itself.
- The miniature look stays an option in Help me play > Graphics, off until chosen.
- The looks go on to the dive and to the Game Hall and the cottage next (the underwater round).
- Tests: `tests/lively/helper.mjs` opens every page with `?gfx=glow,life,light` (the default look, pinned so the
  step-down, which depends on the machine's speed, never changes a test); `GFX=none` runs a test with simple
  graphics, and a test's own `?gfx=` wins. switches.test.mjs checks that a new device starts with the default look.
- The owner, playing with the miniature look: "It makes A LOT of the screen very blurry." Toned down (core/gfx.js
  TiltShader): the sharp band 0.24 of the screen's height each side of the bean (was 0.16), the ramp 0.36 (was
  0.32), the widest step 1.6 px (was 2.4). About half the screen is touched instead of two thirds, and the top and
  bottom are about half as blurry. Before/after shots: beach (the mast and the gulls read again), lighthouse.
