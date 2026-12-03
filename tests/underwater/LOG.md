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
