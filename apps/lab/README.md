# lab

The World Building Lab's screens, which brgv.io's control center hosts.

Role: `app`: it is built with the design system, and agents change it freely. What the roles mean: the root README.

The World Building Lab is where Bhargav and agents build brgv's 3D worlds from a library of elements. It is a Vite and
React app built only from `@brgv/thread`, with no server parts: the control center (`apps/control-center`) loads it in
its window, Vite's dev server while it is built and the built files in `dist` once the app is packaged.

## What it has

- **The Gallery** (`#/`): every world, the one changed last first, as cards with the world's still, its name, the first
  line of its description, how far it is ("Step 2 of 5 · Terrain") and when it last changed. When the server can't be
  reached it shows the list it last had, and says so.
- **A new world** (`#/new`): its Brief in a card: name, description and reference pictures. The world is made on the
  server when "Next: Terrain" is pressed; then its pictures go up.
- **A world's page** (`#/world/<id>/<step>`): thread's Workbench mirrored, the column at the left and the frame at the
  right. The column leads with the way back, undo and redo, the Rounds and Save round buttons, and the five steps, of
  which Brief and Terrain are built and the other three show as next. A dot on Save round means the draft has changes
  no round holds; a dot on Rounds means a newer round was saved elsewhere.
- **The Brief**: name and description in the column, saved straight to the server a moment after each change, on their
  own (W-014): never in rounds and never undone. The column says when it was saved. If another device saved the Brief
  in between, the change is refused and the newer Brief is shown in its place. The pictures are managed on the board in
  the frame: "+ Add pictures", a picture dropped on the board, and × on each.
- **Terrain**: the world's elements in build order, each with an icon for what it gives (its still comes with the
  still renderer), its name and its stages, and ⋯ to remove it;
  "+ Add element" searches the library. What the record's check (`@brgv/world`) says is shown above them. A row opens
  its element (`#/world/<id>/terrain/<n>`): "← Terrain · Dunes ▾", its own smaller steps in a light box, and only the
  stage shown's controls. A stage with a picker (Dunes' blobs, one seed each) shows the picker, then only the picked
  slot's settings; which slot is picked is the viewer's and never in the record. The frame shows the element alone
  before its last stage, and the whole of Terrain at its last.
- **The draft**: Terrain is a draft on this device (`src/drafts.ts`, `src/draft-store.ts`), written to its storage
  after every change, so quitting loses nothing (W-013). It is read back through `@brgv/world`'s `convert`. With the
  record it keeps the round it started from and the newest round this device has taken in (W-017). A device with no
  draft starts from the world's newest round. Undo and redo are the draft's, in memory, a slider's drag one step; ⌘Z
  and ⇧⌘Z do the same outside a text field.
- **Save round** (`src/rounds/`): keeps the whole draft as a round on the server. Before it is sent the lab names it
  from what changed since the round the draft started from ("Dunes · Blobs", "Sky added", `naming.ts`), draws a still of
  it from above on a stage of its own, the frame's size, and measures the Check numbers there: frames a second over a
  short burst, the triangles drawn and the device's name ("Mac · control center", `still.ts`, `device.ts`; W-029). The
  round's id is chosen in the lab, so a save sent again, after an answer that never came, makes no second round. A toast
  says it was saved, with Rename in it.
- **The Rounds sheet**: the world's rounds, newest first, each with its still, its name, who saved it (Bhargav or the
  agent by its name), its step, when, its Check numbers, and Open. A round made a version says so, and whether the
  version is on brgv.io ("v1 · on brgv.io", "v2 · not shipped"). ⋯ holds Rename and "Make this vN", which makes the
  version at once (W-011), and, on a version, Copy ship command (`brgv world ship dunes 2`). On a phone it is a drawer
  from below.
- **Opening a round** replaces the draft with it. If the draft had changes, they are saved first as a round named
  "Before opening “…”", and the Open waits if that can't be done. A draft changed while the round is on its way is not
  replaced: nothing is opened, and Open can be pressed again. Undo (⌘Z, or Undo in the toast) takes the Open back, and
  the draft starts again from the round it started from before.
- **When things go wrong** (W-032): a round saved elsewhere since this device last took one in shows a notice above the
  step, with Open newer round and Keep working; the draft is never replaced by itself. A save that got no answer keeps
  its toast, with Try again, which sends the same round again, and counts as saved once the server lists it; one the
  server refused says why, in its words. The draft stays either way. A list of rounds or versions the server refused
  says why in the Rounds sheet, with Try again. While the server can't be reached the page says so: the world keeps
  working, saving waits.
- **The frame's Check line**: frames a second and the triangles drawn, at the frame's bottom left, from the day-one
  check (W-034). Inside the control center its terminal is told the frame rate every 10 s.

## Where its answers come from

Every call to the server goes through one client (`src/server/client.ts`), by a function on the menu (`@brgv/api`):
the arguments are held to the function's schema before they leave, and the answer to its answer's schema before it is
used. A call with no answer in 30 s counts as unanswered; one that carries a picture up or down waits 5 minutes. `src/server/index.ts` is the one place that says which server answers: brgv.io's server on this Mac, at
http://localhost:3300, unless `VITE_BRGV_SERVER` names another address when the lab is run or built.

The library is in one place too (`src/library/index.ts`): motifs' own (`@brgv/motifs`). The frame draws the draft's
record with `@brgv/world/draw`, the code every world is drawn with (`src/frame/WorldView.tsx`); dragging, the wheel and
the arrow keys turn and move the camera, which is the frame's and never the record's.

## The drawing page

`draw/` is a page of its own, apart from the lab's screens: given a record and a view, it draws them with
`@brgv/world/draw` and motifs' library, the code the lab's frame draws with, and has no controls (W-029). brgv.io's
still renderer opens it in the headless shell on the Mac mini's GPU and takes the picture. The server serves it, at
`/draw/`, from its image.

- `window.brgvDraw({ record, view })` draws one record, from the top or one placed element at one of its stages, and
  answers once the picture is on the canvas, with its numbers: `triangles`, `buildMs` (how long the land took to
  build) and `frameMs` (frames drawn back to back, timed until the GPU has done them; the scene as three.js draws it,
  without loom's glow). Calls wait their turn: one drawing at a time.
- It loads only its own files and calls no one: its content security policy says so.

`pnpm --filter lab draw` builds it into `draw/dist`, which git ignores. The server's image builds it too.

## Fonts

thread's four fonts come from font files in the lab's own packages (Fontsource, `src/fonts.ts`), so the app carries
them and never fetches one from another site.

## Running it

`pnpm --filter control-center dev` opens it in the control center's window; `pnpm --filter lab dev` serves it alone at
http://localhost:3200, in any browser. Both need the server running on this Mac.
`pnpm --filter lab test` holds the client to the menu's rules, checks the lab's addresses and what the drawing page
promises, and saves, opens and promotes rounds against a stand-in server; `pnpm --filter lab build` writes `dist`, and
`pnpm --filter lab draw` the drawing page's `draw/dist`. The root's `pnpm test` doesn't run the lab's tests yet.
