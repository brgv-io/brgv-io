# @brgv/motifs

The pieces the 3D world is made of, as data the engine draws: the tile and the sand.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README.

## Sections

What swatch lists, at `/motifs/<item id>`: a section for each kind of item (what each kind is: `KINDS` in `@brgv/item`), and its groups.

<!-- sections: made from the package's sections by `pnpm readmes`; do not edit by hand -->

| Section | What it holds |
|---|---|
| `element` | Each piece of the world, its shape, size, colour and light as controls: the tile, the sand under everything, and the elements a world’s Terrain is built from, each made in stages. |

<!-- /sections -->

## What is in it

Each piece is data, and loom (`@brgv/loom`) draws it: the tile (`src/tile/tile.ts`, `TILE`), one cell of the grid, 10 m
square (`src/measures.ts`); its skin's segments (`src/skins/segments.ts`); and the sand (`src/sand/sand.ts`,
`SAND_FIELD`), dunes in the dark lit from behind, with `sandRound` for the ring of crests a round platform lies on.
Their colours are thread's 3D world roles.

The world's elements, which a world's Terrain is built from (`@brgv/world`'s element contract), are each in their own
folder, a folder for each version: Dunes v1 (`src/dunes/v1/`), blobs lifted into paths of crests and troughs and then
piled into dunes, up to six of them, each blob with its own seed, lobes and depth, and each path its own seed; and Sky v1 (`src/sky/v1/`), the sky's colour, the
daylight, the sun and the haze, the sky the grass carried without its clouds and mist. Each version's settings, stages
and land are in its own file (`dunes.ts`, `sky.ts`), and its drawing beside it (`draw.ts`), loaded only when it is
drawn. `LIBRARY` (`src/library.ts`) is every version, as `@brgv/world`'s `Library`: the one name the lab and brgv.io's
server read it from. Each version is a swatch item at `/motifs/<element>/v<version>`, with its stages as its stepper. Their docs are read from their controls with thread's `docsOfData`
(`src/docs.ts`). Shipped as TypeScript source; apps compile it.
