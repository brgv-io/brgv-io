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
| `command` › World | Commands that work on a world, or on an element for one: a draft in the checkout, drawn and saved on brgv.io's server. |

<!-- /sections -->

## What it is

The garden's door, for a person and for Hyperbase's gate (D-049). An agent may only do what the
garden declares (D-005), and this is where it declares it. M0 does one job with it: giving a thread component its
variations as controls (D-045, D-048), and checking the work. The World Building Lab adds a second: an agent's way into
a world, through brgv.io's server (W-026, W-031; "World commands" below), and shipping a world version to brgv.io as a
pull request ("Shipping a world" below). And a third: building an element for the kit while Bhargav watches it in the
lab (W-036; "Element commands" below).

Run it from the repository's top. Node 22 runs it as it is: no build step.

```sh
pnpm brgv                                         # in a terminal, the app (below); piped, what it can do, one line each
pnpm brgv capabilities --json                     # the declaration the gate loads (D-028)
pnpm brgv item list thread                        # thread's sections, what each holds, its items and their choices
pnpm brgv item show thread component/toggle       # one item: its choices, its parts' real props, its demo
pnpm brgv item choices thread toggle < choices.json   # give Toggle its choices
pnpm brgv demo write thread toggle < toggle.tsx       # give Toggle a demo that takes them
pnpm brgv check thread                            # check it all
pnpm brgv check web                               # an app: its roles, and the design rules on the lines its branch changes
pnpm brgv check me --all-lines                    # the design rules on every line, for an audit
pnpm brgv check world                             # the shipped worlds: their files, and their stills drawn again
pnpm brgv world open dunes                        # a draft of a world, from its newest round on brgv.io's server
pnpm brgv world set dunes terrain.0.settings.dunes.height 30   # change it, held to @brgv/world's check
pnpm brgv world still dunes --view top            # the server draws it on the Mac mini's GPU; the PNG is saved here
pnpm brgv world still dunes --view element dunes --stage crests
pnpm brgv world round save dunes                  # send it as a round, under the agent's own name
pnpm brgv world ship dunes 1                      # open the pull request that ships dunes v1 to brgv.io
pnpm brgv element register "Step" "A block one tile wide that things can stand on."   # its card shows in the lab
pnpm brgv element push step                       # send its file; its page in the lab draws it again
pnpm brgv element still step                      # the server draws what was sent; the PNG is saved here
pnpm brgv element show step                       # in progress, or made from the build Bhargav approved
pnpm brgv world create Avenue "A path with trees on either side."  # makes a world, when Bhargav asked for one
pnpm brgv world plan register avenue < plan.json  # the plan shows on the world's page, for Bhargav's yes
pnpm brgv world plan show avenue                  # the world's plan, and whether he approved it
```

`pnpm -s brgv …` leaves out pnpm's own first lines, for piping. The gate runs `pnpm exec brgv …`, which prints none.

## The app

`brgv` alone, typed in a terminal, opens an app: the command's home, and what it provides. Arguments, pipes and the
gate never reach it (`src/main.ts` opens it only when stdin and stdout are both a terminal), so they get the commands
as before. It shows the command and nothing else: the garden is swatch's to show, and the work agents do on it is
Hyperbase's.

- **Home** is the logo, drawn live from `@brgv/logo` in braille: the small look, its echoes coming out letter by letter.
  Tab shows the main look.
- **The wheel** is thread's wheel menu in a terminal, one layer at a time: up and down turn it, with the web wheel's
  timings; right or Enter goes in, left goes back, Escape to the top. The mouse wheel turns it too.
- **Each command** opens to its arguments and **▶ run**, and beside it its page, all from the declaration: the line a
  person types, filled in as arguments are picked, what it is for, its arguments, what it writes and needs, and the
  line the gate runs.
- **Arguments** are picked from wheels: a declared list (`package`, `lines`), thread's components by group, or every
  item by section and group. Text on stdin (`choices`, a demo) is written in the person's editor (`$VISUAL`, then
  `$EDITOR`, then `nano`), opened on what the garden holds now.
- **Run** starts the command in its own process, as a person runs it, and shows how it went and its answer. A command
  that writes shows its change line by line first, and writes only on a second Enter.

## The commands

| Command | What it does | Writes | Safe to repeat |
|---|---|---|---|
| `capabilities` | The declaration: each function, its arguments as JSON Schema, whether it is safe to repeat, its level and its needs. It reads nothing, so it is always the same | nothing | yes |
| `item list <package>` | The package's sections, each with what it holds there and its groups; then every item: id, name, kind, group, and the names of its choices | nothing | yes |
| `item show <package> <id>` | One item: what it is, its choices now in the form `item choices` takes, its docs (each part's real props, their types, values and defaults), and for a component its demo's code | nothing | yes |
| `item choices <package> <component>` | Replaces a component's choices with the ones given on stdin. `{}` removes them | its line in `packages/thread/src/components.ts` | yes: the same choices again change nothing |
| `demo write <package> <component>` | Replaces the component's demo with the text given on stdin, then remakes `docs.json`. When the component has choices and its demo drops its Playground, it takes the Playground's line out of `PLAYGROUNDS` | `packages/thread/src/demos/<component>.tsx`, that one line of `packages/thread/src/demos/index.ts`, `packages/thread/src/docs.json` | yes: the same text again changes nothing |
| `check <package> [--all-lines]` | The package's checks, in order. Every package: roles (each package of the workspace declares its role). thread and the apps: design (the design rules below). thread then: docs, contract, props, demos, tests, typecheck. world: shipped and pictures, the world versions shipped to brgv.io ("Shipping a world"). It takes thread, world and every `app` package (`web`, `me`, `lab`, `control-center`, `server`). Pass or fail, a sentence for each problem | nothing | yes |
| `world create <name> <description>` | Makes a world on brgv.io's server, when Bhargav asked for it, under the agent's name. It shows in the World Lab's gallery. Never over a world that is there | nothing | yes: the same again, while the world is as it was made, makes nothing |
| `world open <world> [<round>]` | Starts a draft of the world from one of its rounds on brgv.io's server, the newest unless one is given, and notes which. Never replaces a draft with changes not saved | `.brgv/worlds/<world>.json` | yes: the same round again changes nothing |
| `world set <world> <path> <value>` | Changes one value of the draft by its path in the record, held to `@brgv/world`'s check; nothing is written when it fails | `.brgv/worlds/<world>.json` | yes: the same value again changes nothing |
| `world still <world> [--view top \| --view element <element> --stage <stage>]` | Has the server draw the draft, with its renderer on the Mac mini's GPU, and saves the PNG, with the renderer's numbers | `.brgv/stills/<world>-<view>-<picture>.png` | yes: it only draws, and the server draws the same once |
| `world round save <world> [<name>]` | Sends the draft as a round, under the agent's name, with an id it chose and kept first; then saves the round's still | `.brgv/worlds/<world>.json`, `.brgv/stills/…` | yes: a retry sends the same round |
| `world ship <world> <version>` | Opens the pull request that ships a world version Bhargav made to brgv.io, once `check world` passes with it, and tells the server it is shipping. It never merges | `packages/world/shipped/<world>/v<N>.json` and `.png`, on a branch of its own, never in the checkout it is run from | yes: it finds what an earlier run did by its branch |
| `element register <name> <says>` | Registers an element to build for the kit on brgv.io's server, in progress, under the agent's name, and writes its starter file. Never over a file that is there | `.brgv/elements/<id>.ts` | yes: the same name and line again register nothing |
| `element push <element>` | Sends the element's file to the server as its code and controls, in place of what was sent before. A file that does not load, has no `draw`, imports anything but types, or has controls out of shape is refused | nothing | yes: the same file again changes nothing |
| `world plan register <world>` | Registers the plan given on stdin for the world on brgv.io's server, under the agent's name: what Bhargav said, the floor in tiles, the elements, where they stand, what was assumed. It shows on the world's page, waiting for his yes | nothing | yes: the same plan again, while it is the world's latest, registers nothing |
| `world plan show <world>` | The world's plan, whole, with where it stands (none, waiting, approved) and the elements still to build | nothing | yes: it only reads |

Every function is at level **allowed** (D-035), but `world ship`, which is **ask first** (D-013): its pull request puts
the world on the public repository before Bhargav merges it. What each needs (memory, disk, time, a checkout) is in the declaration,
measured on Bhargav's Mac and given room. The declaration also says which functions of brgv.io's server each one calls
(`calls`): the server is where the world commands read and write, besides their files (W-010).

## World commands

An agent works on a world the way the lab does, through brgv.io's server, never its database (W-009): it reads
rounds, has stills drawn, and saves rounds, and it ships a version once Bhargav has made it. It makes a world when he asks
for one (W-049). Changing its Brief, archiving it, making a version and approving its plan are Bhargav's, in the
lab (W-031), and the server refuses an agent that tries.

- **The draft** is `.brgv/worlds/<world>.json` in the checkout: the record being changed, the record of the round it
  started from, and that round's id (W-026). The folder holds a `.gitignore` of its own, made with it, so git ignores it
  in every checkout and nothing in it reaches the public repository. Stills are saved beside it, in `.brgv/stills`.
- **`world set`** takes a path in the record, places counted from 0, as `@brgv/world`'s sentences count them:
  `terrain.0.settings.dunes.height`, or `terrain.2` for an element added at the end. By hand, the value is read as JSON
  when it can be (`30`, `-45`, `true`, `'"red"'`), and as text when not; given with `--json`, it is taken as it is. The
  whole record is checked with motifs' library before anything is written.
- **`world still`** draws the draft as it is, saved or not: from the top, or one element (by its id, or its place when
  it is placed twice) at one of its stages. The same draft seen the same way is drawn once on the server.
- **`world round save`** names the round from what changed, as the lab does ("Dunes · Blobs"), unless a name is given.
  Before sending, it keeps the round's id and name in the draft; if the answer is lost, or the server cannot save it
  now, the next `world round save` sends the same round, and the server answers with the one it saved, so a retry never
  makes two (W-032). A round renamed in the lab since is found by its id. Until then `world set` and `world open` wait.
  A refusal of the round itself, its record or its world, saves nothing and leaves the draft as it was. The round's
  still is drawn after it is saved; if the renderer is away, the round is saved anyway and the server draws its still
  later.

Who and where come from the environment:

| Setting | What it says | Unless it is set |
|---|---|---|
| `BRGV_CALLER` | The agent's own name, sent with every call. It may not be Bhargav | `Claude Code` |
| `BRGV_SERVER` | brgv.io's server | `http://localhost:3300`, the Mac mini's |

## Element commands

An agent builds an element for the kit in the open: Bhargav sees it on the Elements tab of the World Lab from the
moment it is registered, and its page draws it again each time the agent sends it (W-036).

1. **Register it.** `pnpm brgv element register "<Name>" "<one line>"`. The server keeps it as an element in
   progress, and its card shows in the lab within a few seconds. The answer gives its id (`step` from "Step"), its
   file and its page.
2. **Draw it.** The file is `.brgv/elements/<id>.ts`, in the folder git ignores. It exports
   `draw(scene, values, colourOf)`, which builds the element with `scene.three` (three.js) and returns
   `{ object, dispose }`. Units are metres, z is up, a tile is 1 by 1, and the element stands on z = 0.
   `pnpm brgv element push <id>` sends it, and the page draws it. Before it is sent, the file is held to TypeScript's
   check: a three.js name that is not there, or an argument of the wrong kind, is answered with its line, and nothing
   is sent.
3. **Give it controls.** The file exports `controls`, each by the name its value comes under in `values`: a range
   (`{ title, says, value, min, max, step }`) or a pick (`{ title, says, options }`, the first the one it starts at; a
   list of thread's colour roles is shown as colours). An element's colours come from the element palette, thread's
   `element-*` roles (world lab W-046), such as `element-olive` or `element-brown`. Push again: the controls show beside the frame, in the order
   the file gives them.
4. **Look at it.** `pnpm brgv element still <id>` has the server draw what was sent, on the Mac mini's GPU, and saves
   the picture in `.brgv/stills/`. Open the PNG. The answer also gives the build that was drawn, the value each
   control was drawn at, the element's triangles, how long `draw` took and how long a frame takes, and the errors and
   warnings said while it drew, three.js's among them. Code that cannot be loaded or drawn is refused with what went wrong. To
   see it at other values, give them as JSON:
   `pnpm brgv element still --json '{"element":"step","values":{"height":2}}'`. It is drawn in the family its page starts
   in, Grainy storybook; to see it in another, give its look:
   `pnpm brgv element still --json '{"element":"step","look":{"family":"soft"}}'`.
   Bhargav can save a set of control values and a look under a name on the element's page; to see one of those saved
   versions, give its id: `pnpm brgv element still step --saved wide-floor`.
5. **Repeat** until it is right. Every push replaces the last; the server keeps only the latest.
6. **He approves it.** When the build is right, Bhargav approves it on its page, and it is made (W-047): that build's
   code and controls are kept as the made element, and the gallery shows it as made. `pnpm brgv element show <id>`
   says where it stands. Approving is his alone: no command does it, the server refuses it to an agent, and `brgv`
   refuses to call as him. A build pushed after it is in progress, and the made build stays, until he approves the
   newer one.

**The file gives the shape, and each part's colour; the family gives the look** (W-039). Every element's page has the
family controls by itself, above the element's own: Grainy storybook (`storybook`, with `grain` and `edge`), Soft and
glowing (`soft`), Soaked in colour (`soaked`), Glowing lines (`lines`) and Points of light (`points`). A family paints
each mesh over, from the mesh's own colour (its material's, its vertices' or its instances'). What a mesh gives off
(`emissive`) and how far it can be seen through are kept, except in Points of light, which draws no surface; a
material's roughness and a light in the file do not show. Soaked, Lines and Points bring their own colours. Give each part that should read as its own thing its own mesh.

The file is sent as one JavaScript module: its types are taken out, and it may import types only
(`import type { Drawn, Scene3D, ColourOf } from '@brgv/loom'`). `element push` loads it once, to read its controls and
see that it has a `draw`, and refuses it otherwise, so nothing broken in those ways is sent. It then holds the file to
TypeScript's check, with the settings every package shares and the checkout's own loom, whose `Scene3D` brings
three.js's types: `scene.three.BoxGeometri` is refused with its line and what TypeScript suggests. Where the types
are wrong about three.js, `// @ts-expect-error` and why, on the line above, lets the line through. It does not draw it:
`element still` does, on the server, and the element's page does, which says what failed and keeps the last picture
that worked. The still is drawn by the server's own drawing page, with the code the element's page draws with, from
the front left and above, as the page first shows it. That page holds nothing and may fetch from no one. A still is
not kept on the server.

Nothing here checks an element against the kit's rules. A world plan draws a made element as it is, and one not
made yet as a plain block of its size.
The settings are the world commands' (`BRGV_CALLER`, `BRGV_SERVER`).

## Plan commands

A world starts from a plan (W-040 to W-044). Bhargav says what he wants in the world in words, to an agent: what is
in it, what it might look like, perhaps pictures. He does not fill in a form. The agent writes the plan, registers it,
and only then does it show on the world's page in the World Lab, where he approves it.

1. **Write the plan**, as JSON:
   - `said`: what he said, in his words.
   - `floor`: `{ "x": 10, "y": 6 }`. Every world is built on a floor of X by Y tiles, each 1 m by 1 m (W-040).
   - `elements`: what the world needs, each `{ id, name, says, size: { x, y, steps } }`: its footprint in whole tiles
     and its height in steps of 0.2 m. An element need not exist: the plan draws one the kit does not have as a plain
     block of its size, and marks it to build.
   - `places`: where each stands, `{ element, x, y }`: the tile its nearest corner is on, counted from 0. One entry
     each time it stands, so ten trees are ten places.
   - `assumed`: what was decided that he did not say, a sentence each ("The path is 2 tiles wide."). He reads these to
     catch a wrong guess.
2. **Register it.** `pnpm brgv world plan register <world> < plan.json`. The answer gives the plan's number, the
   elements to build and its page. A plan with two elements of one id, a place that names no element, or an element
   past the floor's edge is refused, and nothing is sent.
3. **Wait for his yes.** `pnpm brgv world plan show <world>` says where it stands: `waiting` or `approved`. Only he
   approves, on the world's page. His yes approves that plan of how the world looks and nothing else (W-043); how the
   agents then build it is theirs to plan.
4. **To change it**, he says so in words, and the agent registers the plan again, changed. That is the world's next
   plan, waiting for his yes in its turn; the earlier ones are kept, and a plan never changes.

The world must be there first: `pnpm brgv world create "<Name>" "<what it is>"` makes it, when he asked for that world
(W-049). Nothing here starts building once a plan is approved, and nothing tells the agent but asking. The settings are the world commands' (`BRGV_CALLER`, `BRGV_SERVER`).

## Shipping a world

A world version is what Bhargav made in the lab, with "Make this vN" on a round. Shipping it puts it in git, where
brgv.io draws it from (W-011): `packages/world/shipped/<world>/v<N>.json`, its record with the world's name and
description, and `v<N>.png` beside it, its top-view still as brgv.io's still renderer drew it (W-018). Its element
versions are named in the record, by id and number; their code stays in motifs, and the site loads only the drawings a
record names. `world ship <world> <N>` does it as a pull request, which Bhargav reads and merges (W-022):

1. It reads the version from brgv.io's server (`versions_list`). One already shipped is left as it is.
2. It asks GitHub, with `gh`, for the pull requests of the version's branch, `ship/<world>-v<N>`. Only one from
   brgv.io's own repository into `main` counts: the repository is public, and anyone can open one from a fork on a
   branch of the same name. A merged one marks the version shipped once its file is on `main`; an open one is the one
   it is shipping in, and none is opened twice. One closed without merging, or merged and then taken back off `main`,
   leaves it not shipped, and a new one is opened.
3. It reads the world's name and description (`worlds_show`), the round's record (`rounds_show`) and the still the
   server's renderer draws of it from the top (`world_still`), and holds the file to `@brgv/world`'s check.
4. It fetches main from origin and makes a checkout of its own from it in a temporary folder (a git worktree), writes
   the two files there, installs it (`pnpm install --frozen-lockfile`) and runs `brgv check world` in it. When that
   fails, nothing is pushed.
5. It commits "Ship <name> v<N>", pushes the branch over only what it saw there (`--force-with-lease`), opens the
   pull request into main (`gh pr create`) and tells the server the version is shipping, with its link
   (`versions_shipping`). It takes its checkout away.

The checkout it is run from is never changed. A run that stops partway says what it did and what is left, and running it
again finishes: a branch pushed with no pull request gets one, a pull request the server was not told about is told.
Once Bhargav merges, `world ship` again marks the version shipped. It needs `gh`, signed in to GitHub, and the Mac's
GPU for `check world`.

`check world` holds what is shipped:

- **shipped** reads every file in the shipped folder, with no GPU, so it runs anywhere: a folder for each world named
  by its id, and in it `v<N>.json`, each with its `v<N>.png`. Each file is held to `@brgv/world`'s `checkShipped`: its
  place, its shape, and its record, taken from the format it shipped in to today's and checked against motifs'
  library, so a version naming an element version the code does not carry fails (W-032). It lists the element versions
  that can be pruned: those that are not their element's latest and that no shipped world uses (W-021). That is a flag,
  not a failure.
- **pictures** draws each shipped version again and compares it with its still (W-016), the way the still renderer drew
  it: the lab's drawing page, built from this checkout, in the Playwright headless shell on the Mac's GPU, at the
  still's own size, on the GPU interface the page picks (WebGPU on the Mac mini). A pixel counts as the same when no
  channel is more than 1/255 off, and at most 100 may not: the same record has drawn the same picture, or one a pixel
  off, run after run, and a real change moves hundreds of thousands. A picture that differs is kept in a temporary
  folder, named in the sentence. It needs the Mac, not CI: there it fails, saying so. With nothing shipped, it draws
  nothing.

CI runs neither: its tests hold the checkout's own shipped folder to **shipped** (`test/shipped.test.mjs`), and the
pictures are drawn on the Mac, before a pull request that changes loom, motifs or world merges.

## Arguments and answers

- **A person** gives the short arguments as words, and the long one on stdin: the choices as JSON, or the demo's text.
- **The gate** gives every argument as one JSON object: `brgv item show --json '{"package":"thread","id":"component/toggle"}'`.
- `--json` alone means "answer in JSON". Without it a person gets short sentences and plain tables.
- A flag sets one argument: `--all-lines` to one value, and `--view` and `--stage` to the word after them.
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
that stays: raising only Smear's `max` keeps its value as `time('chase')`, so it still follows the motion token.
When a value that was worked out gets a new one, it is written as the number, and the answer says so in `warnings`
(`!` lines in words):

```
! The length choice's value was time('chase'); it is now the number 150, so a change to time('chase') no longer reaches it.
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

## Design-system rules

`check`'s design check holds code to the design system (D-056): an app's code, all of it, and thread's component demos
(`src/demos/*.tsx`; the rule demos in `src/demos/rules/` show what is refused, on purpose). What it holds them to is read
from thread each time: the elements it has components for from `COMPONENTS` and `docs.json`, the libraries its parts are
built on from `docs.json`, and its colour, motion, type and radius tokens. Nothing is kept by hand but the CSS colour
names and the names of other UI kits and icon sets (`src/design.ts`).

| Rule | Refuses | Example failure |
|---|---|---|
| components | A plain element thread has a component for: `<button>`, `<input>`, `<textarea>`, `<label>`, `<select>`, `<dialog>`, `<progress>`, `<kbd>`, `<table>` and its rows and cells. `<input type="checkbox">` points to Checkbox, `type="radio"` to RadioGroup | Use `<Button>` from `@brgv/thread/ui/button`, not `<button>` (apps/web/app/page.tsx:14). |
| imports | A primitive thread's parts are built on (radix-ui's `Dialog`, cmdk, vaul, …), all of such a library (`import * as`), another UI kit, another icon set | Use icons from `lucide-react`, the one icon set brgv uses, not `react-icons/fa` (apps/me/app/Cv.tsx:3). |
| colour | Hex, `rgb()`, `hsl()`, `oklch()` and the other colour functions, named colours, Tailwind palette classes (`bg-red-500`, `text-white`) | `#3d70ff` is thread's `blue`: use `var(--blue)`, not the value (apps/me/app/globals.css:11). |
| arbitrary | A `[…]` value where a scale exists: colour, spacing and size, type, radius, motion. One that only reads a variable passes (`rounded-(--control-radius)`, `w-[var(--at)]`), and so does one with no number in it (`grid-cols-[auto_1fr]`) | Use the spacing scale, Tailwind's 4px steps, not `p-[13px]`: the nearest step is `p-3.5` (14px) (apps/web/app/page.tsx:9). |
| style | Colour, spacing, type and radius in `style={{…}}`. A custom property (`'--dot': …`) passes: it is how a value worked out at run time reaches a class | Move `background` out of `style` into a class that reads a colour token, such as `bg-background`, or `var(--background)` in the app's CSS (apps/web/app/layout.tsx:26). |
| motion | Durations (`320ms`, `0.3s`, `duration-300`, `{ duration: 300 }`) and easings (`ease-out`, `cubic-bezier(…)`) written out | `320ms` is not a motion token: use the nearest, `var(--time-arrive)` (420ms), or ask Bhargav for a new one (apps/me/app/page.css:36). |

A value thread has no token for is answered with the nearest token, and the sentence says to ask Bhargav for a new one.

- **Spacing.** Thread has no spacing tokens of its own: Tailwind's 4px scale (`p-4`, `gap-6`, `h-136`) counts as brgv's
  spacing token, and the rule holds spacing and sizes to it. A scale of brgv's own would be a design-system change, made
  later as a proposal (D-053).
- **asChild.** A plain element directly inside a thread part with `asChild` passes: the part gives it its look and
  behaviour (`<DialogTrigger asChild><button>…</button></DialogTrigger>`).
- **Icons.** lucide-react is brgv's one icon set; any other is refused.
- **Waits for its tokens.** Type in classes: thread has the type tokens (`--type-*`) but not the `type-*` classes (swatch
  defines them), so `text-[15px]` is refused but Tailwind's own `text-sm` is not, until thread ships the classes. CSS
  files get the colour and motion rules only: spacing, type and radius in CSS wait for tokens CSS can read.
- **Not caught.** A duration kept as a bare number in a constant (`const BLEND = 600`). The rules read the code, not its
  types, so they catch the usual ways; a reviewer catches the rest.

### Changed lines

By default the rules read only the lines the branch changes: compared with the commit where it left `main` (else
`origin/main`), the lines `git diff` shows as added or changed, whether committed, staged or not, and new files whole. A
moved file counts only where it changed. With no main to compare with, the check fails and says so. `--all-lines`
(`"lines": "all"` from the gate) reads every line, for an audit.

### The escape mark

`// brgv-allow: <reason>` at the end of a line passes it; `/* brgv-allow: <reason> */` where `//` can't go (CSS, or
`{/* … */}` in JSX). A mark alone on its line passes the next line too. A mark with no reason fails, and so does one that
passes nothing. Every mark in the files read is listed, in words and in `--json` (`allowed: { count, marks }`), each with
its file and line, its reason, the rules it passes, and whether the branch adds it:

```
✓ design     The code keeps to the design system: thread's components and tokens, nothing in their place.
    Read the lines changed since main (fba0d14) of 12 files.
    brgv-allow: 1 mark:
      apps/me/app/cv.css:32 passes colour, new: the print colour, which thread has no token for
```

## Files

| File | What it holds |
|---|---|
| `src/main.ts` | The bin |
| `src/run.ts` | Reads the arguments, runs the command, writes the answer |
| `src/declaration.ts` | Each function: description, arguments (Zod), safe to repeat, level, needs, what it writes. Runs in a browser |
| `src/read.ts` | `item list` and `item show` as plain functions of a package. Runs in a browser |
| `src/choices.ts` | Choices as JSON, written as `COMPONENTS`' line |
| `src/rules.ts` | D-048's two rules |
| `src/design.ts` | D-056's design rules and the escape mark: what thread holds code to, and the sentence for each failure |
| `src/changed.ts` | The lines a branch changes since main, from git |
| `src/text.ts` | An answer as a person reads it |
| `src/commands/*.ts` | What reads and writes the checkout; `world.ts` the world commands, and their drafts; `ship.ts` shipping a world; `element.ts` the element commands; `plan.ts` the plan commands |
| `src/shipped.ts` | The shipped folder as `check world` reads it, and the element versions that can be pruned |
| `src/pictures.ts` | The picture check: each shipped still drawn again on the Mac's GPU, and compared |
| `src/server.ts` | brgv.io's server, as the world and element commands call it: the menu in `@brgv/api`, under the caller's name |
| `src/package.ts` | The command as swatch shows it (D-050) |
| `src/roles.ts` | Each package's role, read from its package.json, and the role that holds a file (Node only) |
| `src/app/app.ts` | The app: input, layers, drawing and its loop |
| `src/app/wheel.ts` | One wheel's motion, with the web wheel's timings, in entries |
| `src/app/tree.ts` | What the wheel turns through: home, the commands, their arguments and values |
| `src/app/command.ts` | A command's page, from the declaration |
| `src/app/runs.ts` | What is picked for each command, and its runs, each in its own process |
| `src/app/diff.ts` | The change a write will make, line by line |
| `src/app/logo.ts` | The logo in braille, from the logo engine's letters |
| `src/app/screen.ts` | The grid a frame is drawn in, in thread's brand colours |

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
the real one is never touched. The world commands run on an empty folder, against a stand-in for brgv.io's server that
answers as the menu says (`test/world.test.mjs`): opening, setting, drawing, saving, a retry after a lost answer, and
each refusal. The element commands run the same way (`test/element.test.mjs`): registering, the starter file, a
repeat, sending a file with its types taken out, TypeScript's check, a still and its saved picture, and each refusal. The plan commands too (`test/plan.test.mjs`): registering from stdin and from the gate, a repeat, the next plan, his yes read back, and each refusal. `world ship` runs on a checkout in a temporary folder whose origin is a bare repository beside it, with
stand-ins for `gh` and the server, so nothing reaches GitHub (`test/ship.test.mjs`): the pull request and what it
changes, a second run, a server not told, a check that fails, a pull request gh could not open, merged, closed, and
each refusal. `test/shipped.test.mjs` holds the shipped folder's check, pruning and the comparison of two pictures. `test/app.test.mjs` holds the app's parts to what they promise: the wheel's motion, the
tree of commands and values, picking and running, the change shown, the logo and a command's page. What the app draws
as a whole is checked by eye, in a terminal.
