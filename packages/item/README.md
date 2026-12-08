# @brgv/item

The item contract: the shape every package gives its items in, what each kind of item is, and the check that holds a package to it.

Role: `rules`: it judges the work, and agents never change it. What the roles mean: the root README.

It is the shape a package gives its items in, so swatch can list them, draw them and show their docs without knowing
what they are, and the helpers both sides use. Every package swatch shows (`thread`, `logo`, `agents`, `motifs`,
`cards`, `cli`) depends on it, and so does swatch; it depends only on Zod. A package that is not shown in swatch, such as
`loom`, does not need it.

## Packages and items

Every design system package exports `name`, `says` (what it is, in one sentence: the same as its package.json's
description and its README's first line), `icon` (the name of a lucide icon), `levels` (the item fields it is organised
by, outermost first: `kind`, `group`), `sections` (what each section holds, below) and `items`. Each item has the same
shape, `Item` in `src/item.ts`:

| Field | What it is |
|---|---|
| `id` | Unique within the package: lower case words and dashes, in parts split by `/` (`colour/background`, `tile`) |
| `name` | Its name |
| `kind` | What it is: one of the kinds below. It is also the section it is listed in, and tells a viewer which renderer draws it |
| `group` | Optional heading it is listed under within its kind |
| `says` | One line on what it is |
| `data` | The item itself, as plain values |
| `controls` | A Zod object: one control per path into `data` (`shape.cornerRadius`), a number with a range and step or one of a list, defaulting to the value in `data` |

## Kinds

A kind names what an item is, not how it is drawn, and means the same in every package that uses it. An item's kind
must be one of these (`KINDS` in `src/item.ts`), and swatch has exactly one renderer for each. A new kind is a new line
there, and a renderer in swatch.

<!-- kinds: made from KINDS by `pnpm readmes`; do not edit by hand -->

| Kind | What one item is |
|---|---|
| `colour` | A colour token: a role, its value, and where the value comes from. |
| `type` | A type style: its typeface, weight, size and line height. |
| `motion` | A set of motion tokens: how long things take, how they ease, or how far they travel. |
| `component` | A React part pages are built from, with its demo and its docs. |
| `rule` | Something that must always hold, with its numbers or the test that guards it. |
| `look` | The logo drawn live from a set of settings. |
| `file` | A file that ships as it is, such as a logo or icon SVG. |
| `lab` | A workshop where every setting of something is changed, saved and exported. |
| `loading` | A loading screen. |
| `cast` | The agents together. |
| `agent` | One agent: its look, its temperament and its voice. |
| `element` | A piece of the 3D world, as data the engine draws. |
| `card` | A layout of the 3D world an agent writes: a path, a platform or a terrain. |
| `declaration` | What a command declares it can do. |
| `command` | One command and its arguments. |

<!-- /kinds -->

## Sections

A package's sections are its kinds: what it lists first. `sections` says, in one sentence each, what every section
holds in that package, and what every group within one holds (`Section` in `src/item.ts`). Its README shows them as a
table, written by `pnpm readmes` (`sectionsTable`, `withSectionsTable`).

## Helpers

`controlsFor(data, controls)` makes the controls with their defaults, `withValues(data, values)` puts changed values back, `fieldsOf(controls)` reads them as plain fields for a form, and `problems(pkg)` lists, in sentences, whatever breaks the contract: among the rest, a kind that is not one of
`KINDS`, a section or group with no sentence, a sentence for one no item uses, and a package or section that takes more
than one sentence to say what it is. Each package's tests check `problems` is empty. `@brgv/item` re-exports `z` so every package uses the same Zod.

An item may also work some of its values out from the others (`follow`) and refuse values its own rules do not allow
(`allows`); `limitsOf(item, values)` gives how far each number control can go now, so a form never offers a value the
item would move or refuse.

## Docs

A package may also export `docs`: a function that loads the docs of its items, by item id (`Docs` in `src/item.ts`). A viewer shows them under the item, and an agent can read them to learn what values a part takes.

| Field | What it is |
|---|---|
| `import` | The line that imports it |
| `parts` | Each exported part: what it draws, whose props it also passes on, its `data-slot` and other `data-` attributes, and its props (type, allowed values, default, required, one line on what it does) |
| `examples` | Labelled examples and their code |
| `tokens` | The design tokens it reads, as CSS variables |
| `source` | Where its code is |
| `playground` | Optional: one part drawn live, the props a viewer may set on it, and its code with `{...props}` where they go |

How a package fills them in is its own: thread reads its components' docs from their code, and items made of data use
thread's `docsOfData` (see thread's README).
