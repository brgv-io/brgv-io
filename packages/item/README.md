# @brgv/item

The item contract: the shape a package gives its items in, so swatch can list them, draw them and show their docs
without knowing what they are, and the helpers both sides use. Every package swatch shows (`thread`, `logo`, `motifs`,
`cards`) depends on it, and so does swatch; it depends only on Zod. A package that is not shown in swatch, such as
`loom`, does not need it.

## Packages and items

Every design system package exports `name`, `says` (one line), `icon` (the name of a lucide icon), `levels` (the item fields it is organised by, outermost first: `kind`, `group`) and `items`. Each item has the same shape, `Item` in `src/item.ts`:

| Field | What it is |
|---|---|
| `id` | Unique within the package: lower case words and dashes, in parts split by `/` (`colour/background`, `tile`) |
| `name` | Its name |
| `kind` | Which renderer draws it: `colour`, `type`, `motion`, `icon`, `component`, `element`, `card`, `look`, … |
| `group` | Optional heading it is listed under within its kind |
| `says` | One line on what it is |
| `data` | The item itself, as plain values |
| `controls` | A Zod object: one control per path into `data` (`shape.cornerRadius`), a number with a range and step or one of a list, defaulting to the value in `data` |

`controlsFor(data, controls)` makes the controls with their defaults, `withValues(data, values)` puts changed values back, `fieldsOf(controls)` reads them as plain fields for a form, and `problems(pkg)` lists, in sentences, whatever breaks the contract. Each package's tests check `problems` is empty. `@brgv/item` re-exports `z` so every package uses the same Zod.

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
