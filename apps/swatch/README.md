# swatch

The design system’s viewer: it draws every package’s items, and owns none.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README. A wrong renderer would misshow every item, so it is held as the design system is.

## What it shows

Its packages are listed in `packages.ts`, in the order of its navigation's bar. Each item is at
`/<package>/<item id>`, for example `/motifs/tile`, drawn by the renderer for its kind (`components/renderers/index.tsx`:
exactly one for each kind in `@brgv/item`'s `KINDS`). The navigation lists each package's sections, then their groups,
then the items, and gives each section and group the sentence its package says about it (`lib/tree.ts`).

The controls and the frame never disagree: a renderer that changes what it draws by itself (a look's Surprise me) hands
the new data back with `set`, and the controls take their values from it.

## Its home

Its home, `/`, is the cards' Ring platform as its page shows it by default (bent tiles 0.5 m apart, banked 16°), with a
card for each package standing upright on it, evenly apart round the ring: the tiles build in first, then the cards
arrive; scrolling, dragging or the arrow keys ride round without end, the camera stands on the ring behind the tile in
focus and looks level at its card, so the card is seen straight on, and settles on the nearest card's tile, whose card
hovers over it, and the card's button or Enter opens that package (`components/Home.tsx`). Under the ring is land:
motifs' sand with its crests in rings (`sandRound`), the ring lying on the first crest, set as high as it goes with
every tile still over it (`sandUnder`).

## Pages beside the items

- `/logo-lab`: the logo lab, reached from logo's `lab` item.
- `/study/logo` and `/study/echo`: studies, reached only by their address.

## Setting up

Tailwind v4 and shadcn/ui are set up; add components from `apps/swatch` with `pnpm dlx shadcn@4.23.1 add <name>` (they
land in thread: see thread's README, Upkeep). `pnpm dev` at the top runs it at http://localhost:3100.
