# @brgv/world

A 3D world as one record: its format and the check that holds it, the contract every element keeps, the land elements build, and the versions shipped to brgv.io.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README.

## What it is

The World Building Lab builds brgv's 3D worlds from a library of elements. This package holds the shapes that work
rests on. The lab, the `brgv` command and brgv.io's server all read a world with this same code, so they cannot
disagree about what a world is.

Its main entry holds shapes and checks: Zod schemas, types, and functions that answer in plain sentences. It needs
only Zod and the item contract (`@brgv/item`), and never loads three.js. Drawing a record is its own entry,
`@brgv/world/draw` (below), which draws through loom (`@brgv/loom`). Nothing here talks to a server.

It does not import the library: `@brgv/motifs` holds the elements (as `LIBRARY`) and imports this package, so whoever
checks or draws a record hands the library in.

## The record

A world's record is one JSON document. Every round stores it whole. Format 1 holds what is built so far: the world's
id, and Terrain, the elements that build the land, in build order.

```json
{
  "format": 1,
  "world": "dunes",
  "terrain": [
    { "element": "dunes", "version": 1, "settings": { "blobs": { "count": 3, "seed": 1 } } },
    { "element": "sky", "version": 1, "settings": { "light": { "strength": 1 } } }
  ]
}
```

- **A placed element** is an element's id, its version, and this placing's own settings. One element can be placed
  many times. A placed element stays on its version until it is updated.
- **The Brief is not in the record.** A world's name, description and reference pictures are saved straight to the
  server, on their own, and are the same for every round. `Brief` is here so the server's menu and a shipped version
  mean the same thing by it.
- **Stations, Path and Camera are not in format 1.** Each comes with its own step of the lab, as a new format.

`emptyRecord(world)` is the record a new world starts from. `usedBy(record)` lists the element versions it uses.

## The format number

The record says which format it is written in, so its shape can change later. A change is a new number in `FORMAT`,
a new schema, and one step in `CONVERSIONS` that turns the format before into it. Rounds are never rewritten:
`convert(stored)` takes a stored record through each step from the format it was written in, and gives it back in
today's format. Format 1 is the first, so `CONVERSIONS` is empty.

## The check

`check(record, library)` answers `{ ok, problems }`, with a plain sentence for each problem. The server stores no
record that fails it. It passes when:

| It holds | A failure reads |
|---|---|
| The record is in today's format and shape | `The record's "terrain.0.version" must be a whole number.` |
| Every placed element names a version the library holds | `Dunes v5 isn't merged yet: the library's latest is Dunes v4.` |
| That version has not been pruned | `Terrain needs Dunes v2, which is gone: the library's latest is Dunes v4.` |
| That element can go in Terrain | `Lamp v1 can't go in Terrain: it goes at a station.` |
| Its settings fit that version's own schema | `Dunes v4: the setting "blobs.count" must be at most 6.` |
| Terrain's order gives each element what it needs before it | `Sand needs a shape under it: nothing before it in Terrain shapes the land.` |

See it at work on a made-up library, from the repository's top:

```sh
node packages/world/test/show.ts
```

## The element contract

An element is a kind of thing worlds are built from, such as Dunes or Sky. The library holds it version by version.
A version is frozen when it merges; a change after that is a new version. Each version says (`ElementVersion` in
`src/element.ts`):

| It says | How |
|---|---|
| Who it is | `id` (the same in every version), `name`, `says` (one sentence), `version` (1 for v1) |
| Where it can go | `places`: `terrain`, `station` or `path`. Only Terrain is used so far |
| Its settings | `settings`, a strict Zod object, and `defaults`, what a newly placed one starts with |
| Its stages | `stages`, in order: each a value, a title, one line on what it makes, and the settings that are its own |
| What it needs and gives | `needs` and `gives`, from the four below |
| How it is made | `make(settings, land, stage?)` gives its part and the land as it leaves it |
| How to come from the version before | `from(previous)`: that version's settings in, its own out. v1 has none |
| Where its drawing is | `drawing()`: loads its own drawing (`Drawing` in `src/drawing.ts`) when it is drawn, and not before |

**Settings are controls.** Every leaf of the settings is a control as the item contract means one: a number with a
range and a step, or one of a list, with a title and a says. So the same schema checks a record, draws the lab's
controls, and tells an agent what it can set. A setting is named by its path, such as `blobs.count`.

**Stages are item steps.** Every setting belongs to exactly one stage. `itemOf(version)` gives the version as a
swatch item, its settings as the item's controls and its stages as the item's `steps`, so swatch shows it with its own
stepper.

**A stage may have a picker.** When an element has several of one thing, each with its own settings (Dunes v1 has
six blobs, each with its own seed), the stage says so with `pick`: a title, one line on what is picked, and `slots`,
each slot's name and the settings that are its own. The item gets a picker control, `picked.` and the stage's value,
and its step a `pick` (the item contract's), so the controls show only the picked slot's settings. Which slot is
picked is the viewer's: it is never in the record, and the settings schema refuses it. A slot's settings belong to
that stage like its other settings. The item's data is `ElementData`: the element's id and version, the stage shown,
the slot picked in each picking stage, and the settings.

**What an element does to the land** decides where it may come in Terrain's stack:

| Layer | An element that gives it |
|---|---|
| `shape` | Shapes the land: how high the ground is, and which way it slopes |
| `cover` | Covers the land, as sand or grass does |
| `things` | Stands things on the land, such as rocks or trees |
| `air` | Fills the air over the land with light and haze |

An element that needs a layer must come after one that gives it.

**The same settings always give the same result.** `make` uses seeds, never chance, and reads nothing from outside.
With a stage it makes the element only that far, to be seen part-made. Its part is plain data; drawing that part is
the element's own, in its own folder: `drawing()` loads it. A drawing draws a part on a stage loom opened and gives
back what it drew, how many triangles that is, how far it reaches and how high it stands, from where it asks to be
seen first, and `update`, which takes another part of the same stage as a change of numbers where it can. It is
handed the land before it and after it, the colour of each role, whether it is seen from above or across, and the
slot picked. Nothing it draws moves by itself.

**Pruning.** An old version that no shipped world uses is pruned: its drawing code and its schema go. What stays is
its name, its number and its conversion step (`Pruned`), so a round that used it can say what it needs and can still
be brought up to a later version. Every version of an element stays in the library, whole or pruned, from v1 to its
latest, and the latest is never pruned.

`elementProblems(version)` and `libraryProblems(library)` say, in sentences, what breaks any of this. `listOf(library)`
gives the library in plain values, each version's settings as JSON Schema.

## The land

Terrain's elements build one land, one after another. Each takes the land as those before it left it, and hands it on.
A land answers one question, for everything that comes after Terrain (`Land` in `src/land.ts`):

- `height(x, y)`: how high the ground is there, in metres;
- `slope(x, y)`: which way it slopes there, as its rise for each metre toward +x and toward +y.

Places are in metres, x and y on the ground and z up, as loom lays them. `FLAT` is the land before any element.
`landOf(height)` makes a land from heights alone and works the slope out from them.

## The stack

`stack(record, library, shown?)` makes Terrain's elements in Terrain's order, each handed the land as those before
it left it, and gives back what each made (`laid`: its place, version, part, and the land before and after it), the
land as the last left it, and whether anything shaped it. It runs the check first, and a record that fails is refused
in the check's own sentences. `shown` is one placed element at one of its stages: at its last stage the whole world is
made; at an earlier one the element is made only that far and is the only one laid, on the land those before it left
(they are made for their land, but are not seen), and those after it are not made.

## Drawing a record

`drawWorld(stage, record, library, { colourOf, shown?, seen?, picked? })`, from `@brgv/world/draw`, draws a record on
a stage loom opened: the stack's parts, each by its own element's drawing, in the stack's order. Where nothing drawn
shapes the land it draws a level land, and where nothing fills the air loom's neutral light. An element shown by
itself at an early stage is first seen from where its drawing asks (Dunes v1's blobs from straight above), anything
else across the land. The same record always draws the same picture.

It answers `{ ok, world }`, or `{ ok: false, problems }` for a record that fails the check. The world says its land,
reach, height, triangles and how long it took to build; `look('above')` or `look(angle)` places the camera (the angle
is a viewing aid, never the record's); `update(record, options)` draws a change, handing each part that is already
there its new numbers and drawing again only what cannot take them; `dispose()` takes it all off the stage.

`test/same-picture.mjs` draws a world of Dunes v1 under Sky v1 three times on WebGPU and on WebGL 2 and compares the
pictures pixel by pixel, and measures what it costs. It needs a browser, so it is not one of the tests; how to run it
is at its top.

## Shipped versions

A world version reaches brgv.io through git. Each shipped version is one file, with its still beside it for the
picture check:

```
packages/world/shipped/<world>/v<N>.json
packages/world/shipped/<world>/v<N>.png
```

The file (`Shipped` in `src/shipped.ts`) holds the record, the world's id and version number, and the world's name
and description, so the site can say what it shows. Reference pictures are private and never ship. A shipped version
never changes, so its record stays in the format it shipped in: `checkShipped` takes it through the conversion steps
to today's format first, then holds the file to its shape, its place, and the library. Nothing is shipped yet.

`brgv world ship <world> <N>` writes the two files, on a branch of their own, and opens the pull request Bhargav
merges. `brgv check world` holds every file here to `checkShipped` with motifs' library, draws each still again on the
Mac's GPU and compares (W-016), and lists the element versions that can be pruned (W-021): `@brgv/cli`'s README,
"Shipping a world". brgv.io draws each world's newest shipped version on its unlisted page, `/worlds/<world>`.

## Files

| File | What it holds |
|---|---|
| `src/record.ts` | Record format 1, placed elements, the conversion steps and `convert` |
| `src/check.ts` | The record's check |
| `src/element.ts` | The element contract, its check, a stage's picker, and an element version as a swatch item |
| `src/drawing.ts` | What an element's drawing is: its types only |
| `src/stack.ts` | The stack: Terrain's elements made in order, each on the land the ones before left |
| `src/draw.ts` | Drawing a record on a stage: the `@brgv/world/draw` entry |
| `src/library.ts` | A library as a list of versions, its check, and the library in plain values |
| `src/land.ts` | The land: height and slope at a point |
| `src/world.ts` | A world's id, its Brief, a stored picture's name, and the steps a world is built in |
| `src/shipped.ts` | A shipped version's file, where it lives, and its check |
| `src/sentences.ts` | A failed Zod parse as plain sentences |
| `shipped/` | The shipped versions. Empty so far |
| `test/library.ts` | A library made up for the tests, with made-up drawings. The real elements are motifs' |
| `test/stage.mjs` | A stage for the drawing's tests: loom's three.js and a real scene, with no GPU |
| `test/same-picture.mjs` | The same record, the same picture, in a browser; and what a world costs to draw |

## Tests

`pnpm --filter @brgv/world test`. They hold a record that passes, one failing case for every sentence the check
says, the conversion steps on a made-up older format, the element contract and a stage's picker, the stack's order, the
drawing's order and what it fills in (on a stage with no GPU), that the main entry never reaches three.js, a shipped
file read through the conversion steps, and the shipped folder's shape.
