# brgv-io

brgv.io's engine, its design system packages, and the viewer that shows them.

Jacquard's loom wove patterns by reading punched cards. Here, the loom weaves a world from cards an agent writes.

## Packages

| Package | What it is |
|---|---|
| `@brgv/loom` (`packages/loom`) | The rendering engine. Knows how to draw, not what. No website code in it |
| `@brgv/thread` (`packages/thread`) | The design system's basics: colours, typefaces, motion, logo and icon, from the approved brand kit, and the components built on them |
| `@brgv/motifs` (`packages/motifs`) | 3D elements as data: tiles and other elements, each one data the engine draws |
| `@brgv/cards` (`packages/cards`) | Layout card kinds: one schema per card kind, plus example cards |
| `@brgv/logo` (`packages/logo`) | The logo engine: settings in, the logo out as SVG text, still or at any moment of its motion (`src/engine.ts`), the springs for grab and wiggle (`src/wiggle.ts`), and the live logo that plays a look as the logo lab does: its own motion, its reactions to the pointer, grab and wiggle, and reduced motion (`src/live.ts`, wired to an `<svg>` by `src/attach.ts`, and `<Logo>` in `src/react.tsx`; its study is swatch's `/study/logo`), and every control of the logo lab as data (`src/controls.ts`), which swatch's `/logo-lab` draws with thread's components. In swatch it is a package like the others (`src/package.ts`, the only file that needs thread): the kit's four looks drawn live with a few controls and a way into the lab, and the lab itself. thread's `scripts/logos.mjs` reaches the engine by path, so the two packages do not depend on each other both ways. The engine has no dependencies, and only TypeScript that can be stripped (`erasableSyntaxOnly`), so Node 22 runs it as it is and the logo lab in `brand design/logo-lab/` serves it to the browser with the types stripped (it finds it through `engine-path.js`, so brgv-io must sit beside `brand design`). `looks/` holds the brand kit's logo settings, and `src/kit.ts` draws every logo file of the kit from them (thread writes them to its `assets/` with `pnpm --filter @brgv/thread logos`, also part of `pnpm build`); its test fails unless each is byte for byte the approved file |
| `swatch` (`apps/swatch`) | The design system viewer: renders the items of the packages it is given. Owns no content. Its packages are listed in `apps/swatch/packages.ts`; each item is at `/<package>/<item id>`, for example `/motifs/tile`. The controls and the frame never disagree: a renderer that changes what it draws by itself (a look's Surprise me) hands the new data back with `set`, and the controls take their values from it. Tailwind v4 and shadcn/ui are set up; add components from `apps/swatch` with `pnpm dlx shadcn@4.23.1 add <name>` |

The packages ship TypeScript source; `swatch` compiles them with Next.js `transpilePackages`.

## Commands

Needs Node 22 or later and pnpm 10.33.0.

```sh
pnpm install     # install everything (one lockfile for the workspace)
pnpm dev         # run swatch at http://localhost:3100
pnpm build       # make thread's tokens.css, docs and logo files, then build swatch
pnpm typecheck   # tsc --noEmit in every package and the app
pnpm test        # every package's tests (node --test)
pnpm check       # build, then check swatch in headless Chromium on port 3199: the tile shows by its edge and
                 # redraws when a control moves, the test S card's ribbon is drawn and rebuilt, scrolling (wheel,
                 # keys, touch) rides the camera along it, every item page loads cleanly, every example card is
                 # drawn or refused by the world's rules (a Möbius strip's ride is two laps long), every rule's page
                 # shows its numbers, cards are drawn as tiles and the draw control switches to the strip, each tile
                 # effect changes the picture and settles, a sphere card is drawn as tiles and rolls any way, without
                 # end, as it is scrolled, dragged or pushed with the arrow keys, its tiles can be laid flat and
                 # set apart, nothing scrolls sideways
                 # at 375 px; saves checks/tile-desktop.png, checks/tile-375.png, checks/ribbon-desktop.png,
                 # checks/ribbon-375.png, checks/ride-start.png, checks/ride-roll-strip.png (8 frames along the S),
                 # checks/ride-bend.png, checks/ride-overview.png, checks/sphere-ride.png, checks/sphere-pole.png,
                 # checks/sphere-gap.png, checks/sphere-flat.png, checks/sphere-overview.png and
                 # checks/colour-blue.png
node checks/rules-pictures.mjs [folder]  # after a build: an overview and two ride frames of each example card,
                 # the refused ones' sentences, and a contact sheet (default folder: the plan's swatch-pictures)
node checks/mobius-pictures.mjs [folder] # after a build: the twisted loops with each place a twist may happen
                 # (?twist=even or straights, for these pictures only): an overview and ride frames lap by lap
node checks/tiles-pictures.mjs [--no-measure] [folder] # after a build: tiles against the strip, the trial
                 # effects over time, a close-up with and without a gap (?gap=), and what tiles cost against the strip
                 # (scripted riding in headless Chromium, CPU at full speed and slowed 4 times, WebGPU and WebGL 2,
                 # with a 4.9 km stress card given by ?card=; indicative only), on one contact sheet
```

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

## The world's rules

A card says only where a path goes. How it gets there (easing, lean, camera) and what is allowed are the world's
rules, each number in one place: `packages/cards/src/rules.ts`. Swatch lists them under cards, rule. A card may also
say how many half twists its surface makes (`twists`); where the twist happens is a rule (`TWIST_PLACE`).

## The plan

The plan lives in `/Users/hiddenstack/labs/brand design/platform/projects/brgv-io/04-engine-plan.md`.
