# @brgv/loom

The engine that draws the 3D world from data: it knows how to draw, not what.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README.

It is not in swatch: it has no items of its own. What it draws is motifs' pieces and cards' layouts, and swatch's
renderers call it to draw them. No website code in it, and nothing about what brgv draws: the numbers that rule the
world are cards' (`packages/cards/src/rules.ts`). Everything it exports is listed in `src/index.ts`. It depends only on
three.js. Shipped as TypeScript source; apps compile it.

A part of the page can stand in the world: its corners are placed in the world (`sheetCorners`), the stage says where
each lands on the canvas (`onScreen`, the only place the camera is read), and `cssOnto` gives the CSS transform that
lays the part's box onto them (`src/lay.ts`). Swatch's home stands its cards on their tiles this way, and an opening
stands the logo in space.

An element can be drawn in a family (W-039): a look that leaves its shape alone. `FAMILIES` (`src/families.ts`) is what
each family is and what can be set on it, and `dress` (`src/dress.ts`) paints one onto an element already drawn, from
each mesh's own colour, and takes it off again. It writes no colour: its tints are the brand's roles, mixed.
