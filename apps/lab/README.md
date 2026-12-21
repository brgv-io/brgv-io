# lab

The World Building Lab's screens, which brgv.io's control center hosts.

Role: `app`: it is built with the design system, and agents change it freely. What the roles mean: the root README.

The World Building Lab is where Bhargav and agents build brgv's 3D worlds from a library of elements. It is a Vite and
React app built only from `@brgv/thread`, with no server parts: the control center (`apps/control-center`) shows its
screens in its window, under its Home, and the lab still runs by itself as a page of its own.

## What it has

- **The Gallery** (`#/`): every world, the one changed last first, as cards with the world's still, its name, the first
  line of its description, how far it is ("Step 2 of 5 · Terrain") and when it last changed. When the server can't be
  reached it shows the list it last had, and says so.
- **A new world** (`#/new`): its Brief in a card: name, description and reference pictures. The world is made on the
  server when "Next: Terrain" is pressed; then its pictures go up.
- **A world's page** (`#/world/<id>/<step>`): thread's Workbench mirrored, the column at the left and the frame at the
  right. The column leads with the way back, undo and redo, the Plan, Rounds and Save round buttons, and the five steps, of
  which Brief and Terrain are built and the other three show as next. A dot on Save round means the draft has changes
  no round holds; a dot on Rounds means a newer round was saved elsewhere; a dot on Plan means a plan waits for his yes.
- **A world's plan** (`#/world/<id>/plan`, the Plan button on the world's page; W-040 to W-044). Bhargav says what he
  wants in a world in words, to an agent, and fills nothing in here. The agent registers a plan with the server
  (`brgv world plan register`), and it shows on this page within a few seconds: the page asks for the world's latest
  plan every 3 s while it is in sight (`plans_show`, `src/plans/index.ts`), so a plan registered again takes the last
  one's place by itself. The column (`src/screens/Plan.tsx`) says what the plan is: what he said, with the Brief's
  pictures as his inspirations; the floor's size, read and never set ("10 × 6 tiles · 10 m × 6 m"); the elements, each
  with its line, how often it stands, and Have (the kit has it) or To build; and what the agent assumed. The frame
  draws it live (`src/frame/PlanView.tsx`): the floor, every tile of it, and each element where the plan stands it.
  A made element is drawn once and copied to each of its places (loom's `drawAt`), so a lawn of grass stays quick.
  One the kit has is drawn as it is; one not built yet is a plain block of its size, see-through, with a dashed
  outline. "Approve plan" is his yes to that plan (`plans_approve`, by the plan's number, so a plan registered since
  is never approved unseen). What the lists and the frame are made from is in `src/plans/plan.ts`. Not yet: what he
  sees while agents build, and the earlier plans of a world.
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
- **Elements in progress** (`#/elements`, `#/elements/<id>`; W-036): the Elements tab of the home shows the kit's
  elements, then a card for each element an agent is building, marked "In progress". The tab asks the server for them
  every 3 s while it is in sight (`elements_list`, `src/kit/in-progress.ts`), so a card shows by itself when an agent
  registers an element (`brgv element register`). Its page shows its name, its one line, its own controls and the
  frame, and asks every second whether the agent has sent newer code (`brgv element push`). When it has, the page
  loads the code as a module (`elements_show`) and draws the element again, with the controls the code gives
  (`src/kit/controls.ts`, drawn by thread's `Controls`). The page keeps one set of values, which the controls show
  and the frame draws from; a value set stays when the controls change, where it still fits. The camera frames
  whatever is drawn (`src/frame/bounds.ts`). Code that can't be loaded or drawn is said above the controls, and the
  last build that drew stays, with its own controls. The code is an agent's, and runs in the page as the lab's own
  does; the control center's window allows it with `blob:` in its `script-src` (`src-tauri/tauri.conf.json`). A server that does not know elements in progress yet is asked once, and the tab shows the kit alone.
- **The family controls** (W-039): every element's page, the kit's and one in progress alike, has a Look above the
  element's own controls: the family it is drawn in (Grainy storybook, Soft and glowing, Soaked in colour, Glowing
  lines, Points of light) and that family's own values, such as Grain and Rough edge
  (`src/screens/FamilyControls.tsx`, `src/kit/family.ts`). The families are loom's (`FAMILIES`), and `dress` puts one on
  an element already drawn, so no element's code knows of them and changing one does not draw the element again. The
  choice is the page's: it is not kept, and the page starts in the first family each time. Reset puts that back.
- **Saved versions**: every element's page has a Saved versions section above the Look
  (`src/screens/SavedVersions.tsx`, `src/kit/saved.ts`, `src/kit/shown.ts`). "Save as…" saves the controls and the
  look as they are now under a name, on brgv.io's server (`elements_save`), so every device has them and an agent can
  draw one by name. Picking one sets the controls, the look and the frame together. The one named as shown is the one
  whose values the page has now, so it is worked out, never kept: moving a control leaves none shown. Remove puts one
  away. A saved version holds values only, so it follows the element's code; a value the controls no longer take goes
  back to the control's own.

## Inside the control center

The control center (`apps/control-center`) draws the lab's screens in its own page, under its Home, and tells the lab so
before it draws it (`src/host.ts`). Then the lab's addresses start at `#/world-lab/` (the Gallery is `#/world-lab/`,
Dunes' Brief `#/world-lab/world/dunes/brief`), and every page's breadcrumb leads with Home, the way back to the
control center's Home; the Gallery gets a breadcrumb for it. Run by itself, the lab is the whole page and has neither.
It exports what the control center needs: the lab (`lab`), the line its card on Home shows (`lab/summary`: how many
worlds, and when one last changed, or the count the Gallery last saw while the server is away), how it is told where
it lives (`lab/host`), its client and its words for times (`lab/server`, `lab/when`), and its styles
(`lab/screens.css`; `src/lab.css` is the lab's own page, which takes them too).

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
- `window.brgvDraw({ element: { code, values, look } })` draws an element in progress alone (W-036), from the code an
  agent sent and a value for each of its controls, in the family `look` names (W-039): loaded, held, dressed, lit and looked at as the element's page does
  (`src/kit/code.ts`, `src/frame/bounds.ts`), from the front left and above. It answers with the element's triangles,
  how long its `draw` took (`buildMs`), `frameMs`, and what was said on the console while it drew, errors and
  warnings. Code that cannot be loaded or drawn is the answer's problem, and the page stays ready for the next.
- It loads only its own files and calls no one: its content security policy says so. The one code it runs that is
  not its own is an element in progress's, handed to it as text, which may fetch from no one there either.

`pnpm --filter lab draw` builds it into `draw/dist`, which git ignores. The server's image builds it too.

## Fonts

thread's four fonts come from font files in the lab's own packages (Fontsource, `src/fonts.ts`), so the app carries
them and never fetches one from another site.

## Running it

`pnpm --filter control-center dev` opens it in the control center's window, under its Home; `pnpm --filter lab dev`
serves it alone at http://localhost:3200, in any browser. Both use that port, so only one runs at a time. Both need the server running on this Mac.
`pnpm --filter lab test` holds the client to the menu's rules, checks the lab's addresses, what a plan's page lists
and where its frame stands things, and what the drawing page promises, and saves, opens and promotes rounds against a stand-in server; `pnpm --filter lab build` writes `dist`, and
`pnpm --filter lab draw` the drawing page's `draw/dist`. The root's `pnpm test` doesn't run the lab's tests yet.
