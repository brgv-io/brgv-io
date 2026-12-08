# @brgv/loom

The engine that draws the 3D world from data: it knows how to draw, not what.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README.

It is not in swatch: it has no items of its own. What it draws is motifs' pieces and cards' layouts, and swatch's
renderers call it to draw them. No website code in it, and nothing about what brgv draws: the numbers that rule the
world are cards' (`packages/cards/src/rules.ts`). Everything it exports is listed in `src/index.ts`. It depends only on
three.js. Shipped as TypeScript source; apps compile it.
