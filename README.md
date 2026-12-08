# brgv-io

brgv.io's engine, its design system packages, and the viewer that shows them.

Jacquard's loom wove patterns by reading punched cards. Here, the loom weaves a world from cards an agent writes.

## Packages

| Package | What it is |
|---|---|
| `@brgv/loom` (`packages/loom`) | The rendering engine. Knows how to draw, not what. No website code in it |
| `@brgv/item` (`packages/item`) | The item contract: the shape every package swatch shows gives its items and their docs in, and the helpers both sides use. Depends only on Zod |
| `@brgv/thread` (`packages/thread`) | The design system's basics: colours, typefaces, motion and the icon, from the approved brand kit, and the components built on them |
| `@brgv/motifs` (`packages/motifs`) | 3D elements as data: tiles and other elements, each one data the engine draws |
| `@brgv/cards` (`packages/cards`) | Layout card kinds: one schema per card kind, plus example cards |
| `@brgv/logo` (`packages/logo`) | The logo engine: settings in, the logo out as SVG text, still or at any moment of its motion (`src/engine.ts`), the springs for grab and wiggle (`src/wiggle.ts`), and the live logo that plays a look as the logo lab does: its own motion, its reactions to the pointer, grab and wiggle, and reduced motion (`src/live.ts`, wired to an `<svg>` by `src/attach.ts`, and `<Logo>` in `src/react.tsx`; its study is swatch's `/study/logo`), the loading screen, brgv typed a letter at a time in a bare terminal in the main look, cut from the one drawing so it ends as the kit's logo, then a blinking cursor for as long as the wait lasts, played by CSS from the first paint (`src/typing.ts`, `<Loading>` in `src/loading.tsx`; swatch shows it at `/logo/loading`, on its routes' `app/loading.tsx`, and on its home for 3 s at least, and longer if the stage takes longer to open), and every control of the logo lab as data (`src/controls.ts`), which swatch's `/logo-lab` draws with thread's components. In swatch it is a package like the others (`src/package.ts`, the only file that needs the item contract, `@brgv/item`): the kit's four looks drawn live with a few controls, the kit's logo files as they ship, the lab, and the loading screen. The engine has no dependencies, and only TypeScript that can be stripped (`erasableSyntaxOnly`), so Node 22 runs it as it is and the logo lab in `brand design/logo-lab/` serves it to the browser with the types stripped (it finds it through `engine-path.js`, so brgv-io must sit beside `brand design`). `looks/` holds the brand kit's logo settings, and `src/kit.ts` draws every logo file of the kit from them into the package's own `assets/` (`pnpm --filter @brgv/logo files`, also part of `pnpm build`), listed with their uses in `FILES` (`@brgv/logo/files`) and served as `@brgv/logo/assets/<file>`; its test fails unless each is byte for byte the approved file |
| `@brgv/agents` (`packages/agents`) | The six agents (Bali, Kino, Zaza, Oru, Mira, Lola), drawn live as SVG. Brought from No Origins (its `packages/ui`, as of 2026-10-19): the engine that works out any moment of an agent sitting, bouncing, jumping or diving (`src/sphere-motion.ts`, `src/agent-*.ts`) and the painter (`src/agent.tsx`), unchanged but for the paints, written out as colours so the package stands alone. Here: the six and their published looks (`src/cast.ts`, `src/looks.json`); each one's temperament as data, how it rests and how it notices the pointer (`src/temperament.ts`), played by a life that is stepped a frame at a time (`src/life.ts`); their language, procedural and always made from the real line: text in and syllables of noise out, a word the same tune wherever it is said, its consonants and its punctuation heard, a mood bending it, sound-words such as "hm" as sounds, and a voice and small sounds for each of the six (`src/voice.ts`), played with Web Audio (`src/speak.ts`); and the stage that draws a row of them in dashed-circle nests, has one say a line, and gives their small sounds to what happens to them (`<AgentStage>` in `src/react.tsx`). Who each one is, what it wants, how it carries itself and how it sounds is decided in words in `CHARACTERS.md`, and the numbers follow it; a test holds the two together. They keep their own colours. In swatch it is a package like the others (`src/package.ts`): the six together, with a roll call, then each with its look, temperament and voice as controls, and Speak; either page can turn their small sounds on |
| `@brgv/cli` (`packages/cli`) | The `brgv` command: the garden's door, for a person and for Hyperbase's gate (D-049). It declares what it can do (`brgv capabilities --json`, the declaration the gate loads), lists and shows a package's items, gives a thread component its choices (`item choices`, which writes only that component's line in `COMPONENTS`) and its one demo (`demo write`, which then remakes `docs.json`), and checks a package (`check`: docs, the item contract, D-048's two rules, tests, typecheck). A person gives the arguments as words and the choices or the demo on stdin; the gate gives one JSON object after `--json`; `--json` alone answers in JSON. In swatch it is a package like the others (`src/package.ts`): the declaration, and each command with its arguments as controls, `item list` and `item show` answering live. How to use it: `packages/cli/README.md` |
| `swatch` (`apps/swatch`) | The design system viewer: renders the items of the packages it is given. Owns no content. Its packages are listed in `apps/swatch/packages.ts`; each item is at `/<package>/<item id>`, for example `/motifs/tile`. Its home, `/`, is the cards' Ring platform as its page shows it by default (bent tiles 0.5 m apart, banked 16°), with a package's card standing upright on the middle of every fifth tile: the tiles build in first, then the cards arrive; scrolling, dragging or the arrow keys ride round without end, the camera stands on the ring behind the tile in focus and looks level at its card, so the card is seen straight on, and settles on the nearest card's tile, whose card hovers over it, and the card's button or Enter opens that package (`components/Home.tsx`). Under the ring is land: motifs' sand with its crests in rings (`sandRound`), the ring lying on the first crest, set as high as it goes with every tile still over it (`sandUnder`). The controls and the frame never disagree: a renderer that changes what it draws by itself (a look's Surprise me) hands the new data back with `set`, and the controls take their values from it. Tailwind v4 and shadcn/ui are set up; add components from `apps/swatch` with `pnpm dlx shadcn@4.23.1 add <name>` |
| `web` (`apps/web`) | brgv.io, the website. For now its home is only the logo: it starts as the kit's main look, then every 1.5 s draws a new look from a random seed, blends to it over 600 ms as Surprise me does, and rests on it, still (`components/Cycle.tsx`, with `<Logo blend>`; the reasons for the timing are written there). Where a blend runs slow, as blurred looks do in Safari, it stops choosing blurred looks. It holds still while the tab is hidden and for anyone whose system asks for less motion. What the site says about itself to search engines, link previews and home screens (its name, its description "Product engineer. Thinking in systems; building with agents.", the brand kit's link preview and icons, `robots.txt`, `sitemap.xml` and the web manifest) is set in one place, `lib/site.ts`. `pnpm --filter web dev` runs it at http://localhost:3000 |

The packages ship TypeScript source; `swatch` and `web` compile them with Next.js `transpilePackages`.

## Commands

Needs Node 22 or later and pnpm 10.33.0.

```sh
pnpm install     # install everything (one lockfile for the workspace)
pnpm dev         # run swatch at http://localhost:3100
pnpm build       # make thread's tokens.css and docs and logo's files, then build swatch
pnpm typecheck   # tsc --noEmit in every package and the app
pnpm test        # every package's tests (node --test)
pnpm brgv        # the brgv command, by hand: pnpm brgv check thread, pnpm brgv item show thread component/toggle
                 # (every command: packages/cli/README.md)
pnpm check       # build, then check swatch in headless Chromium on port 3199: the tile shows by its edge and
                 # redraws when a control moves, the test S card's ribbon is drawn and rebuilt, scrolling (wheel,
                 # keys, touch) rides the camera along it, every item page loads cleanly, every example card is
                 # drawn or refused by the world's rules, the ring platform is drawn as bent tiles, the home ring builds in and rides between its package cards (a Möbius strip's ride is two laps long), every rule's page
                 # shows its numbers, cards are drawn as tiles and the draw control switches to the strip, each tile
                 # effect changes the picture and settles, a sphere card is drawn as tiles and rolls any way, without
                 # end, as it is scrolled, dragged or pushed with the arrow keys, its tiles can be laid flat and
                 # set apart, nothing scrolls sideways
                 # at 375 px; saves checks/tile-desktop.png, checks/tile-375.png, checks/ribbon-desktop.png,
                 # checks/ribbon-375.png, checks/ride-start.png, checks/ride-roll-strip.png (8 frames along the S),
                 # checks/ride-bend.png, checks/ride-overview.png, checks/sphere-ride.png, checks/sphere-pole.png,
                 # checks/sphere-gap.png, checks/sphere-flat.png, checks/sphere-overview.png, checks/ring-ride.png, checks/home-desktop.png,
                 # checks/home-375.png and checks/colour-blue.png
node checks/rules-pictures.mjs [folder]  # after a build: an overview and two ride frames of each example card,
                 # the refused ones' sentences, and a contact sheet (default folder: the plan's swatch-pictures)
node checks/mobius-pictures.mjs [folder] # after a build: the twisted loops with each place a twist may happen
                 # (?twist=even or straights, for these pictures only): an overview and ride frames lap by lap
node checks/tiles-pictures.mjs [--no-measure] [folder] # after a build: tiles against the strip, the trial
                 # effects over time, a close-up with and without a gap (?gap=), and what tiles cost against the strip
                 # (scripted riding in headless Chromium, CPU at full speed and slowed 4 times, WebGPU and WebGL 2,
                 # with a 4.9 km stress card given by ?card=; indicative only), on one contact sheet
```

## Terrain

A terrain is made in three steps, each seen by itself on one page, `/cards/terrain/blob`. An item can say it is made
in steps (`steps` in the item contract): swatch then shows the steps in order as a stepper, with Back and Next, and
under it only the controls of the step it is on (`components/Stepper.tsx`). The terrain has controls for each step (`packages/cards/src/terrain/terrain.ts`; the maths in `loom/src/terrain.ts`). **Outline:** a
blob, a circle pushed in and out by a few seeded waves (`blobRadius`), sized so that the path is a whole number of
tiles round; where it bends tighter than the tightest-bend rule it is drawn in red and says so, but is still built.
**Path:** the outline in space, rising and falling as its crest says (`crestHeight`, `blobPath`, a `Path` like any
other). **Land:** tiles laid along the path, leaning into its bends, on sand whose first crest runs under the path:
the path gives the sand a field (`fieldOf`, a `SandField`: how far each place is from the path and how high the path
is there), and `makeSand` bends its sheet by it. Every number is provisional. Swatch's home still rides the Ring.

## Tiles

A card's surface is drawn as tiles by default (`loom/src/make-tiles.ts`, the plain maths in `loom/src/tiles.ts`): one
tile's shape, drawn once a cell and bent onto the surface on the GPU from the surface's frames, sampled every half metre
into a float texture. Swatch's `draw` control switches to the strip; `effect` tries what tiles make possible (build,
lift, fade). Both are viewer settings, not rules.

## Platforms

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

## The world's rules

A card says only where a path goes. How it gets there (easing, lean, camera) and what is allowed are the world's
rules, each number in one place: `packages/cards/src/rules.ts`. Swatch lists them under cards, rule. A card may also
say how many half twists its surface makes (`twists`); where the twist happens is a rule (`TWIST_PLACE`).

## The plan

The plan lives in `/Users/hiddenstack/labs/brand design/platform/projects/brgv-io/04-engine-plan.md`.
