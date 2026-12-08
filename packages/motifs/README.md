# @brgv/motifs

The pieces the 3D world is made of, as data the engine draws: the tile and the sand.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README.

## Sections

What swatch lists, at `/motifs/<item id>`: a section for each kind of item (what each kind is: `KINDS` in `@brgv/item`), and its groups.

<!-- sections: made from the package's sections by `pnpm readmes`; do not edit by hand -->

| Section | What it holds |
|---|---|
| `element` | Each piece of the world, its shape, size, colour and light as controls: the tile, and the sand under everything. |

<!-- /sections -->

## What is in it

Each piece is data, and loom (`@brgv/loom`) draws it: the tile (`src/tile/tile.ts`, `TILE`), one cell of the grid, 10 m
square (`src/measures.ts`); its skin's segments (`src/skins/segments.ts`); and the sand (`src/sand/sand.ts`,
`SAND_FIELD`), dunes in the dark lit from behind, with `sandRound` for the ring of crests a round platform lies on.
Their colours are thread's 3D world roles. Their docs are read from their controls with thread's `docsOfData`
(`src/docs.ts`). Shipped as TypeScript source; apps compile it.
