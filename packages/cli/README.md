# @brgv/cli

The brgv command: what an agent may do to the garden, and the checks its work must pass.

Role: `rules`: it judges the work, and agents never change it. What the roles mean: the root README.

## Sections

What swatch lists, at `/cli/<item id>`: a section for each kind of item (what each kind is: `KINDS` in `@brgv/item`), and its groups.

<!-- sections: made from the package's sections by `pnpm readmes`; do not edit by hand -->

| Section | What it holds |
|---|---|
| `declaration` | What the command declares to Hyperbase’s gate: every function, its arguments, and what it needs. |
| `command` | Each command, its arguments as controls, the line a person types and the line the gate runs. |
| `command` › Read | Commands that read the garden and change nothing. |
| `command` › Write | Commands that change one file of thread, or one line of it. |
| `command` › Check | Commands that judge a package, pass or fail. |

<!-- /sections -->

## What it is

The garden's door, for a person and for Hyperbase's gate (D-049). An agent may only do what the
garden declares (D-005), and this is where it declares it. M0 does one job with it: giving a thread component its
variations as controls (D-045, D-048), and checking the work.

Run it from the repository's top. Node 22 runs it as it is: no build step.

```sh
pnpm brgv                                         # what it can do, one line each
pnpm brgv capabilities --json                     # the declaration the gate loads (D-028)
pnpm brgv item list thread                        # thread's sections, what each holds, its items and their choices
pnpm brgv item show thread component/toggle       # one item: its choices, its parts' real props, its demo
pnpm brgv item choices thread toggle < choices.json   # give Toggle its choices
pnpm brgv demo write thread toggle < toggle.tsx       # give Toggle a demo that takes them
pnpm brgv check thread                            # check it all
```

`pnpm -s brgv …` leaves out pnpm's own first lines, for piping. The gate runs `pnpm exec brgv …`, which prints none.

## The commands

| Command | What it does | Writes | Safe to repeat |
|---|---|---|---|
| `capabilities` | The declaration: each function, its arguments as JSON Schema, whether it is safe to repeat, its level and its needs. It reads nothing, so it is always the same | nothing | yes |
| `item list <package>` | The package's sections, each with what it holds there and its groups; then every item: id, name, kind, group, and the names of its choices | nothing | yes |
| `item show <package> <id>` | One item: what it is, its choices now in the form `item choices` takes, its docs (each part's real props, their types, values and defaults), and for a component its demo's code | nothing | yes |
| `item choices <package> <component>` | Replaces a component's choices with the ones given on stdin. `{}` removes them | its line in `packages/thread/src/components.ts` | yes: the same choices again change nothing |
| `demo write <package> <component>` | Replaces the component's demo with the text given on stdin, then remakes `docs.json`. When the component has choices and its demo drops its Playground, it takes the Playground's line out of `PLAYGROUNDS` | `packages/thread/src/demos/<component>.tsx`, that one line of `packages/thread/src/demos/index.ts`, `packages/thread/src/docs.json` | yes: the same text again changes nothing |
| `check <package>` | Six checks, in order: docs, contract, props, demos, tests, typecheck. Pass or fail, a sentence for each problem | nothing | yes |

Every function is at level **allowed** (D-035). What each needs (memory, disk, time, a checkout) is in the declaration,
measured on Bhargav's Mac and given room.

## Arguments and answers

- **A person** gives the short arguments as words, and the long one on stdin: the choices as JSON, or the demo's text.
- **The gate** gives every argument as one JSON object: `brgv item show --json '{"package":"thread","id":"component/toggle"}'`.
- `--json` alone means "answer in JSON". Without it a person gets short sentences and plain tables.
- Every answer has `ok`. A refusal is `{ "ok": false, "problems": ["<sentence>", …] }`.
- `item choices` adds `warnings`, a sentence each, when the line it wrote no longer follows something it did.
- Exit codes: **0** it worked or the check passed, **1** it refused or the check failed, **2** the arguments are wrong.

## Choices

A choice is one real prop of the component, named as the prop. It is a pick (one of a list; the first is the default)
or a range (a number):

```json
{
  "variant": { "title": "Variant", "says": "How it looks: plain, or with a border.", "options": ["default", "outline"] },
  "size": { "title": "Size", "says": "Default for words, icon for a square with only an icon.", "options": ["default", "icon"] }
}
```

A range is `{ "title": "Value (%)", "says": "…", "value": 60, "min": 0, "max": 100, "step": 5 }`.

`item choices` writes them as `pick(…)` and `range(…)` on the component's one line, as the others are written. A choice
it keeps as it was keeps its text; nothing else in the file changes. A choice it changes keeps the text of each value
that stays: raising only Merged by's `max` keeps its value as `time('settle')`, so it still follows the motion token.
When a value that was worked out gets a new one, it is written as the number, and the answer says so in `warnings`
(`!` lines in words):

```
! The settle choice's value was time('settle'); it is now the number 1200, so a change to time('settle') no longer reaches it.
```

Changing one of the choices a spread such as `...echoes` brings writes them all out on the line, each with its text as
the spread had it, and says that a change to `echoes` no longer reaches them. It writes a new file beside the old one, reads it
back, then puts it in place in one step, so a crash leaves the old file or the new one, never half of one.

## What it refuses

| Rule | Where |
|---|---|
| A choice must be a real prop of one of the component's parts, of a type that fits (a range needs a number; a pick on a prop with values offers only those) | `item choices`, `check` (D-048 rule 1) |
| A choice keeps the item contract: a title, and a says of one or two sentences | `item choices`, `check` |
| The demo takes every choice as a prop and uses it, and every element of the part a choice sets takes it from the choice: no row per value, no value set by hand | `check` (D-048 rule 2); `item choices` says what the demo still needs |
| A demo is only `packages/thread/src/demos/<component>.tsx`, an existing file and not a link | `demo write` |
| A component with choices has no `Playground`: its choices are its live controls, so a Playground would repeat them | `demo write`, `check` |
| A demo parses, keeps its default export (and its `Playground` if it had one and the component has no choices), and imports only React, thread's own dependencies and files in thread's `src`: nothing from Node | `demo write` |

Rule 2 is read from the code by scope (`src/rules.ts`). It catches the ways seen so far; a reviewer catches the rest.

## Files

| File | What it holds |
|---|---|
| `src/main.ts` | The bin |
| `src/run.ts` | Reads the arguments, runs the command, writes the answer |
| `src/declaration.ts` | Each function: description, arguments (Zod), safe to repeat, level, needs, what it writes. Runs in a browser |
| `src/read.ts` | `item list` and `item show` as plain functions of a package. Runs in a browser |
| `src/choices.ts` | Choices as JSON, written as `COMPONENTS`' line |
| `src/rules.ts` | D-048's two rules |
| `src/text.ts` | An answer as a person reads it |
| `src/commands/*.ts` | What reads and writes the checkout |
| `src/package.ts` | The command as swatch shows it (D-050) |
| `src/roles.ts` | Each package's role, read from its package.json, and the role that holds a file (Node only) |

## In swatch

`@brgv/cli/package` is a package like the others: at `/cli/declaration`, the declaration as a table and word for word;
at `/cli/command/<command>`, each command with its arguments as controls (package, item, component), the line a person
types, the line the gate runs, and what it promises. `item list` and `item show` answer live, from the same code on the
thread swatch has loaded. `item choices` shows the component's choices now, `demo write` the choices its demo must take,
and `check` the checks it runs.

## Roles

Every package of the workspace, the top included, says its role in its package.json: `"brgv": { "role": … }`, one of
`design-system`, `rules` or `app` (what each means: the root README). `src/roles.ts` reads them (`packagesOf`), says in
sentences what is wrong (`roleProblems`: a package with none, or an unknown one), and gives the role that holds a file
from its path (`roleOf`: its innermost package's, and `rules` for a package with none). Its test fails when a package has
no role, or a README that does not open with its package.json description and say its role.

## Tests

`pnpm --filter @brgv/cli test`. The commands that write run on a copy of thread in a temporary folder (`BRGV_ROOT`), so
the real one is never touched.
