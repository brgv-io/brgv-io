# @brgv/cards

The layouts an agent writes for the 3D world (paths, platforms and terrain), and the world’s rules they keep.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README.

## Sections

What swatch lists, at `/cards/<item id>`: a section for each kind of item (what each kind is: `KINDS` in `@brgv/item`), and its groups.

<!-- sections: made from the package's sections by `pnpm readmes`; do not edit by hand -->

| Section | What it holds |
|---|---|
| `card` | Example cards, each drawn as the world it lays out, its values as controls; a refused one says which rule it breaks. |
| `card` › Paths | Runs of straights and bends, open or closed. |
| `card` › Möbius | Closed paths whose surface makes half twists. |
| `card` › Platforms | Places rather than paths: spheres and rings of tiles. |
| `card` › Terrain | Land made in steps: an outline, a path over it, then tiles and dunes. |
| `card` › Cameras | How the camera rides between stations: from one shot to the next on a rail of its own. |
| `card` › Openings | How a world is first seen: from the logo in space, down to the land and its first station. |
| `rule` | The world’s rules: how every card is built, and what a card may not do. |
| `rule` › Worked out | Rules the engine applies to every card: its lean, its easing, its camera. |
| `rule` › Enforced | Limits a card is refused for breaking. |

<!-- /sections -->

## What is in it

A card says only where a path goes, or what platform it is; loom (`@brgv/loom`) draws it. One schema per kind of
card, each with its example cards:

| Kind of card | What it says | Where |
|---|---|---|
| `runs` | A path: lanes, and runs of straights and bends, open or closed, maybe with half twists | `src/runs/` (`runs.ts`, `test-s.ts`, `examples.ts`) |
| `sphere` | How many tiles go round its equator | `src/sphere/sphere.ts` |
| `ring` | How many tiles go round one lane closed on a circle | `src/ring/ring.ts` |
| `terrain` | A blob's outline, its crests, and the land laid on it | `src/terrain/terrain.ts` |
| `camera` | How the home's camera rides between stations' shots: its travel, the rail's swing and lift, and its lag | `src/camera/camera.ts` |

The world's rules, every number in one place, are `src/rules.ts`, with what follows from them in `src/world.ts`.
`src/ride.ts` holds the viewer's own settings for a card (how it is drawn, its effect, its view), which are not rules.
An agent's own cards for a page belong to that page's app; the examples here are the specimens. Shipped as TypeScript
source; apps compile it.

### Terrain

A terrain is made in three steps, each seen by itself on one page, `/cards/terrain/blob`. An item can say it is made
in steps (`steps` in the item contract): swatch then shows the steps in order as a stepper, with Back and Next, and
under it only the controls of the step it is on (`components/Stepper.tsx`). The terrain has controls for each step (`packages/cards/src/terrain/terrain.ts`; the maths in `loom/src/terrain.ts`). **Outline:** a
blob, a circle pushed in and out by a few seeded waves (`blobRadius`), sized so that the path is a whole number of
tiles round; where it bends tighter than the tightest-bend rule it is drawn in red and says so, but is still built.
**Path:** the outline in space, rising and falling as its crest says (`crestHeight`, `blobPath`, a `Path` like any
other). **Land:** tiles laid along the path, leaning into its bends, on sand whose first crest runs under the path:
the path gives the sand a field (`fieldOf`, a `SandField`: how far each place is from the path and how high the path
is there), and `makeSand` bends its sheet by it. Every number is provisional. Swatch's home still rides the Ring.

### Tiles

A card's surface is drawn as tiles by default (`loom/src/make-tiles.ts`, the plain maths in `loom/src/tiles.ts`): one
tile's shape, drawn once a cell and bent onto the surface on the GPU from the surface's frames, sampled every half metre
into a float texture. Swatch's `draw` control switches to the strip; `effect` tries what tiles make possible (build,
lift, fade). Both are viewer settings, not rules.

### Platforms

A card can also be a platform rather than a path. The first is a sphere (`{ kind: 'sphere', around: 40 }`, in
`packages/cards/src/sphere/sphere.ts`): the card says only how many tiles go round its equator. The sphere is tiled in
rings round an axis that runs left and right, each ring a tile wide and a whole number of tiles round, with a round tile
closing each pole (`loom/src/sphere.ts`, the plain maths; `loom/src/make-sphere.ts` bends one tile's shape onto each cell
on the GPU). The camera does not move: the sphere rolls under it the way it is pushed (`sphereRoll`), any way and without
end. In swatch a touchpad's two fingers, a wheel, a drag or the arrow keys push it, up for ahead. Swatch
lists the spheres under cards, Platforms; `view` rides on top of the sphere or sees all of it. Two more controls are
trials, swatch's and not the card's: `tiles` bends each tile onto the sphere or lays it flat, a plate with its cell's
corners on the sphere (`flatTile`), and `gap` leaves up to 2 m between the tiles.

The second is a ring (`{ kind: 'ring', around: 20 }`, in `packages/cards/src/ring/ring.ts`): one lane closed round a
circle of whole tiles. It is built as the path it is (one run that turns once round), so its lean and camera are the
world's rules; a ring bending tighter than the tightest bend is refused, not grown, so it is at least 13 tiles round.
Swatch lists the rings under cards, Platforms, with `view` as a path's and more trials: `tiles` lays each tile flat, a
plate on the chord between its two ends leaning as the ring leans there (`makeTiles` with `flat`, and `flatPlate` for
where it lies), or bends it along the ring; `gap` leaves up to 2 m between the tiles; `bank` leans the whole ring that
many degrees (by default the lean rule's for its size, `ruleBankOf`: 36° for 20 tiles round); and `back`, `height` and
`aim` place its own camera (`ringShot`): on the ring behind the rider and above it, looking level at a point over the
rider's tile, so what stands there is seen square on. A ring is shown by default with bent tiles 0.5 m apart, the rule's
bank and the camera 28 m back, 3.6 m up, aimed 5 m over the tile (`shownRing`). The Ring example, which swatch's home
rides, is banked 16° instead (`RING_PICKED`).

### The world's rules

A card says only where a path goes. How it gets there (easing, lean, camera) and what is allowed are the world's
rules, each number in one place: `packages/cards/src/rules.ts`. Swatch lists them under cards, rule. A card may also
say how many half twists its surface makes (`twists`); where the twist happens is a rule (`TWIST_PLACE`).

## Terrain

A terrain is made in three steps, each seen by itself on one page, `/cards/terrain/blob`. An item can say it is made
in steps (`steps` in the item contract): swatch then shows the steps in order as a stepper, with Back and Next, and
under it only the controls of the step it is on (`components/Stepper.tsx`). The terrain has controls for each step (`packages/cards/src/terrain/terrain.ts`; the maths in `loom/src/terrain.ts`). **Outline:** a
blob, a circle pushed in and out by a few seeded waves (`blobRadius`), sized so that the path is a whole number of
tiles round; where it bends tighter than the tightest-bend rule it is drawn in red and says so, but is still built.
**Path:** the outline in space, rising and falling as its crest says (`crestHeight`, `blobPath`, a `Path` like any
other). **Land:** tiles laid along the path, leaning into its bends, on sand whose first crest runs under the path:
the path gives the sand a field (`fieldOf`, a `SandField`: how far each place is from the path and how high the path
is there), and `makeSand` bends its sheet by it. The field is the slow part, so swatch makes it in a worker
(`apps/swatch/workers/field.ts`, running `loom/src/field.ts`, which stands alone): the tiles change at once and the
sand follows, and no control waits. A path steeper than 30° is said as a problem too. The sand is drawn as grains, as a texture under a haze of glow, or smooth, with the glow on the sand itself (`dunes.surface`), and under the tiles it is pressed into a bed that leans as they lean (`Sand.bed`), so they rest in it. A terrain worth keeping is saved by name in `TERRAINS` and gets its own card under Terrain; swatch's home rides `TERRAINS.home`. Every number is provisional.

## Cameras

The home's camera does not ride the tiles' path. Each station has a **shot**, the terrain's own (`Terrain.shots`, set
on the terrain's Shots step, one station at a time): where the camera stands, said from the station's tile on the
level (`turn` round it from straight behind, `away`, `height`) and how high over the tile it looks (`aim`). Between
two stations the camera travels a **rail** of its own from one shot to the next (`railShot` in
`packages/cards/src/camera/camera.ts`): the straight line between the two places, bowed out from the middle of the
land (`swing`) and raised half way (`lift`), while what it looks at goes from one station's aim to the next. The
horizon is always level, and the home's cards stand straight up. A camera is a saved thing with a page under Cameras,
`/cards/camera/home` (`CAMERAS`): how long the ride between stations takes (`travel`), the rail's `swing` and `lift`,
and `lag`, how long the camera takes to catch up (`follower`), its aim going first. Its page rides a saved terrain
from shot to shot (`components/renderers/RideView.tsx`); which terrain is the frame's choice. A terrain names the
camera it is ridden with (`camera`), and its last step, Ride, shows it. A step of an item can set the same controls
for each of several parts, one at a time (`Step.pick` in the item contract), which is how the Shots step shows one
station's shot. `CAMERAS.direct` goes straight from shot to shot, to compare with. Every number is provisional.

## Openings

An opening is how a world is first seen: one camera move in four beats, from the loading screen to the first station
(`packages/cards/src/camera/opening.ts`). **Logo:** the logo stands in space, high over the land and out of its sight (level
with the camera on a wide frame, higher on a tall one, which sees further down); the camera starts where the loading screen typed the word (`word`, a `Framing`), so the terminal fades and leaves
the logo where it was, and pushes in until the logo is `logo.fill` of the frame's narrower side. **Tilt:** the camera
turns down; the logo leaves by the top of the frame as the land comes in from the bottom. **Top:** it looks straight
down from over the middle of the land, as high as it takes for the land to fill `top.fill` of the frame whatever the
frame's shape, turned `top.turn` degrees from the way it will face at the station. **Fall:** it falls, straight down
for `fall.dive` of the height, then out to `fall.glide` metres behind the first station's shot and in to it, its aim
on the station by `fall.lock` of the way; the frame's up goes from the way it faced to the sky, and the land unwinds
its turn under it. It ends exactly on the terrain's own shot of its first station, so a ride takes over with nothing
to correct. The beats run into one another: the push is still going as the tilt starts, and the camera is already
sinking before the tilt ends.

`openingOn(opening, on)` lays an opening out on a land for a frame's shape and answers what the camera sees at any
moment (`at`), when each beat runs, where the logo stands in the world, and when things happen on the land (`cues`):
when the land comes into the frame, so its tiles build as they are first seen, when they are all there, and when the
first station's tile lights, a place to fall to. An opening is a saved thing with a page under Openings,
`/cards/opening/home` (`OPENINGS`), its numbers as controls sorted by beat. Its page plays it on a saved terrain from
the loading screen on (swatch's `components/renderers/OpeningView.tsx`), with a time line that stops it anywhere, so a
beat's framing is set on the frame it is stopped at. brgv.io opens with `OPENINGS.home`. Every number is provisional.
