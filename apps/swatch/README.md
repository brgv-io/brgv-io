# swatch

The design system’s viewer: it draws every package’s items, and owns none.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README. A wrong renderer would misshow every item, so it is held as the design system is.

## What it shows

Its packages are listed in `packages.ts`, in the order of its navigation's bar. Each item is at
`/<package>/<item id>`, for example `/motifs/tile`, drawn by the renderer for its kind (`components/renderers/index.tsx`:
exactly one for each kind in `@brgv/item`'s `KINDS`). The navigation lists each package's sections, then their groups,
then the items, and gives each section and group the sentence its package says about it (`lib/tree.ts`).

An item's page is built from three of thread's components: `Workbench` (the frame, with the controls beside it),
`Stepper` (an item made in steps) and `Controls` (a row for each control). swatch adds only its own page around them
(`components/Page.tsx`), which keeps clear of the navigation.

The controls and the frame never disagree: a renderer that changes what it draws by itself (a look's Surprise me) hands
the new data back with `set`, and the controls take their values from it.

## Its home

Its home, `/`, rides the cards' saved Home terrain (`TERRAINS.home`, shown at `/cards/terrain/home`): one lane of
tiles round a blob, rising and falling, on dunes whose first crest runs under it, with a package's card standing
upright at each station. The first time it is shown after the page loads, it opens as the cards' saved opening has it
(`OPENINGS.home`, shown at `/cards/opening/home`): the loading screen leaves the logo standing in space, the camera
turns down to the terrain seen from above and falls to the first station, where the cards, the header and the wheel
menu arrive; a key, a press or a scroll hurries it, and asked for less motion there is none of it. Coming back to the
home from a package, the tiles build in under the first card, then the cards arrive. Either way the sand follows once
its field is made;
scrolling, dragging or the arrow keys ride round without end, the camera goes from one station's shot to the next on a
rail of its own (Cameras, in the cards README), and settles on the nearest card's tile, whose card hovers over it, and
the card's button or Enter opens that package (`components/Home.tsx`).

## Pages beside the items

- `/logo-lab`: the logo lab, reached from logo's `lab` item.
- `/study/logo` and `/study/echo`: studies, reached only by their address.

## Setting up

Tailwind v4 and shadcn/ui are set up; add components from `apps/swatch` with `pnpm dlx shadcn@4.23.1 add <name>` (they
land in thread: see thread's README, Upkeep). `pnpm dev` at the top runs it at http://localhost:3100.
