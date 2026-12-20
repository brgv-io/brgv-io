# @brgv/thread

The tokens, the components built on them, and the rules that make them brgv’s.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README.

## Sections

What swatch lists, at `/thread/<item id>`: a section for each kind of item (what each kind is: `KINDS` in `@brgv/item`), and its groups.

<!-- sections: made from the package's sections by `pnpm readmes`; do not edit by hand -->

| Section | What it holds |
|---|---|
| `colour` | Every colour role, with its value and where the value comes from. |
| `colour` › Interface | The roles the components read. |
| `colour` › Brand | The brand kit’s own colours, by name. |
| `colour` › 3D world | The roles of the 3D world, named by their job. |
| `colour` › Elements | The element palette: the colours only 3D elements may use, named by colour. |
| `type` | The type styles, one for each use, from hero headlines to labels. |
| `motion` | How long things take, how they ease and how far they travel; the components that apply them are under component, Motion. |
| `component` | The parts pages are built from, each with its demo, its docs and its choices as controls. |
| `component` › Actions | Things to press. |
| `component` › Inputs | Things to type in, pick from or switch. |
| `component` › Layout | Boxes that frame, divide, fold and scroll what is in them. |
| `component` › Navigation | Ways to move between pages, views and commands. |
| `component` › Overlays | Layers that open over the page. |
| `component` › Feedback | What the page says back: notes, progress, waiting, and nothing yet. |
| `component` › Data | Figures, people and labels, shown as they are. |
| `component` › Chat | The parts of a conversation with an agent. |
| `component` › Motion | Components that hand the brand’s motion to anything. |
| `rule` | How the components take the brand: each rule, why it holds, where it does not, and the test that guards it. |

<!-- /sections -->

The colours, typefaces and motion come from the approved brand kit (the logo and the icon are `@brgv/logo`'s). Where the brand kit has no value for a role yet, the role holds an interim neutral until it does. Dark only: brgv never has a light theme.

## What it gives

- `src/tokens.ts`: every token with its value, the one source of truth. Exported as `tokens`, `colours`, `colourGroups`, `radius`, `control`, `row`, `typography` and `motion`.
- `@brgv/thread/tokens.css`: the same tokens as CSS variables in `:root`, mapped into Tailwind v4 with `@theme inline` (so `bg-background`, `text-muted-foreground`, `border-line`, `bg-blue`, `font-display` and so on work). Import it after `tailwindcss`.
- `colourOf(role)`: a role's colour as an opaque `#rrggbb` for the 3D engine. Translucent colours come back as they look on the background. Throws on an unknown role.
- `items`: the package's items for the viewer, one per colour, type style, motion token set, component and rule.
- `@brgv/thread/ui/<name>`: the components (see Components below).
- `@brgv/thread/demos`: `DEMOS`, one React demo per component, by file name, each loaded when first shown. A demo is a specimen sheet: every variant side by side, then the states.

## Components

Every component is in `src/ui` (with `src/hooks` and `src/lib`), so the viewer and the site share one set. Import each from `@brgv/thread/ui/<name>`, and import `@brgv/thread/ui.css` after `tokens.css`: it tells Tailwind where the components' classes are and brings the animations and variants they use. An app needs nothing else. React is a peer dependency. The main entry, `@brgv/thread`, never imports them, so packages and tools that run in Node without React can use it; a test keeps it that way.

Each component has a row in `src/components.ts` (its name, its group in the viewer, one line on what it is, and what its demo lets a viewer change) and a demo of the same file name in `src/demos`; a test fails if either is missing. A component item's data is `{ component: '<file>' }` plus those choices. Adding or updating one is under Upkeep below.

### The parts of a page that changes one thing

Three components make the page that shows one thing and lets it be changed. swatch builds every item's page from them, and the World Building Lab builds a world's page from them, so the two never drift apart. They are thread's own, not the CLI's.

- `Workbench` (`ui/workbench`): the page. The thing is drawn in a bordered frame, with its controls in a column beside it on a large screen and under it on a small one, where the frame stays pinned. The frame stands at the left, or at the right with `side="right"`. `lead` is what leads the column, such as a title row and the steps; `tools` is what belongs to the frame, such as playback; `below` is what comes after, such as the docs. The frame's own settings, speed and zoom, sit behind a button in its corner: they change what the frame shows and nothing else. It is the page's contents, not the page: the app puts it in what scrolls.
- `Stepper` (`ui/stepper`): the steps a thing is made in, in order, as the item contract's `Step`s. `dense` is for many steps in a narrow row, `size="sm"` for the steps of one part inside a larger step, and `soon` names the steps that are not built yet.
- `Controls` (`ui/controls`): a row for each thing that can be changed, drawn from the item contract's fields (`fieldsOf` in `@brgv/item`): a slider for a number, a list, or swatches for a colour role. It keeps no value itself, so the controls and what they change never disagree.

## The item contract and docs

thread's `items` and `docs` follow the item contract every package swatch shows follows: `Item`, `Package` and `Docs`
in `@brgv/item` (`packages/item`), whose README describes them. thread fills them in two ways of its own:

**Components** (`@brgv/thread/docs`, made into `src/docs.json` by `pnpm --filter @brgv/thread docs`, also part of `build`): `scripts/docs.mjs` reads every file in `src/ui` with ts-morph, which carries its own TypeScript, so it works while the repository is on TypeScript 7. Parts are the exported functions; props are the part's own, its variants and its primitive's (Radix, Base UI and so on), leaving out the plain HTML props it passes on. Variant values keep the order the code writes them in. Examples are the labelled rows of the component's demo, with the demo's own helpers they use. The one line on each prop thread adds is in `src/notes.ts`; a primitive's props bring their library's own line. A demo of a component without choices that exports `Playground` (and is listed in `PLAYGROUNDS` in `src/demos/index.ts`) gets a playground. A component with choices has none: its choices are its live controls, and a Playground would repeat them (`brgv check thread` refuses one). Tests fail if `docs.json` is out of step with the code, if a prop thread adds has no line, if a component has no example, or if a playground's prop cannot be set from a control.

**Items made of data** (such as `@brgv/motifs`' tile): `docsOfData(item, { name, from, source, examples })` reads the docs from the item's controls: each control is a prop at its path with its range or values and its default, the item's data is the first example, and the colour roles it names are its tokens.

## Keeping the CSS in step

`src/tokens.css` is made from `src/tokens.ts`: change `tokens.ts`, then run `pnpm --filter @brgv/thread build` (the workspace's `pnpm build` and `pnpm dev` run it first). A test fails if the two ever disagree, and another fails if the table below does.

## Colours

Grouped as the viewer lists them: **Interface**, the roles the components read; **Brand**, the brand kit's own colours by name; **3D world**, the roles of the 3D world, named by their job. The tile is black on black and shows only by its edge.

Source: **brgv** is a value from the approved brand kit (the brand token it comes from is named); **interim** is a neutral stand-in where the brand kit has no value yet; **element** is a colour of the element palette (world lab W-046), for 3D elements only: pages get no CSS variable or Tailwind colour for it. The last column is what `colourOf` gives the 3D engine.

<!-- colours: made from tokens.ts by `pnpm --filter @brgv/thread build`; do not edit by hand -->

### Interface

| Name | Value | Source | Brand token | colourOf |
|---|---|---|---|---|
| `background` | `#000000` | brgv | `ground` | `#000000` |
| `foreground` | `#ffffff` | brgv | `text` | `#ffffff` |
| `card` | `#141414` | brgv | `raised` | `#141414` |
| `card-foreground` | `#ffffff` | brgv | `text` | `#ffffff` |
| `popover` | `#141414` | brgv | `raised` | `#141414` |
| `popover-foreground` | `#ffffff` | brgv | `text` | `#ffffff` |
| `primary` | `oklch(0.922 0 0)` | interim |  | `#e5e5e5` |
| `primary-foreground` | `oklch(0.205 0 0)` | interim |  | `#171717` |
| `secondary` | `oklch(0.269 0 0)` | interim |  | `#262626` |
| `secondary-foreground` | `#ffffff` | brgv | `text` | `#ffffff` |
| `muted` | `oklch(0.269 0 0)` | interim |  | `#262626` |
| `muted-foreground` | `#c4c4c4` | brgv | `text-muted` | `#c4c4c4` |
| `accent` | `oklch(0.269 0 0)` | interim |  | `#262626` |
| `accent-foreground` | `#ffffff` | brgv | `text` | `#ffffff` |
| `destructive` | `#ff3b1f` | brgv | `red` | `#ff3b1f` |
| `border` | `oklch(1 0 0 / 10%)` | interim |  | `#191919` |
| `input` | `oklch(1 0 0 / 15%)` | interim |  | `#262626` |
| `ring` | `#3d70ff` | brgv | `blue` | `#3d70ff` |
| `chart-1` | `#3d70ff` | brgv | `blue` | `#3d70ff` |
| `chart-2` | `#ff3b1f` | brgv | `red` | `#ff3b1f` |
| `chart-3` | `#4df590` | brgv | `green` | `#4df590` |
| `chart-4` | `#dea2fd` | brgv | `violet` | `#dea2fd` |
| `chart-5` | `#757575` | brgv | `line` | `#757575` |
| `sidebar` | `#141414` | brgv | `raised` | `#141414` |
| `sidebar-foreground` | `#ffffff` | brgv | `text` | `#ffffff` |
| `sidebar-primary` | `#3d70ff` | brgv | `blue` | `#3d70ff` |
| `sidebar-primary-foreground` | `#000000` | brgv | `on-bright` | `#000000` |
| `sidebar-accent` | `oklch(0.269 0 0)` | interim |  | `#262626` |
| `sidebar-accent-foreground` | `#ffffff` | brgv | `text` | `#ffffff` |
| `sidebar-border` | `oklch(1 0 0 / 10%)` | interim |  | `#191919` |
| `sidebar-ring` | `#3d70ff` | brgv | `blue` | `#3d70ff` |

### Brand

| Name | Value | Source | Brand token | colourOf |
|---|---|---|---|---|
| `blue` | `#3d70ff` | brgv | `blue` | `#3d70ff` |
| `red` | `#ff3b1f` | brgv | `red` | `#ff3b1f` |
| `green` | `#4df590` | brgv | `green` | `#4df590` |
| `violet` | `#dea2fd` | brgv | `violet` | `#dea2fd` |
| `overlap` | `#ffffff` | brgv | `overlap` | `#ffffff` |
| `line` | `#757575` | brgv | `line` | `#757575` |
| `text-blue` | `#8fb0ff` | brgv | `text-blue` | `#8fb0ff` |
| `text-red` | `#ff7a63` | brgv | `text-red` | `#ff7a63` |
| `on-bright` | `#000000` | brgv | `on-bright` | `#000000` |
| `selected` | `#3d70ff` | brgv | `blue` | `#3d70ff` |
| `selected-foreground` | `#000000` | brgv | `on-bright` | `#000000` |

### 3D world

| Name | Value | Source | Brand token | colourOf |
|---|---|---|---|---|
| `world-ground` | `#000000` | brgv | `ground` | `#000000` |
| `tile-black` | `#000000` | brgv | `ground` | `#000000` |
| `tile-white` | `#ffffff` | brgv | `overlap` | `#ffffff` |
| `tile-blue` | `#3d70ff` | brgv | `blue` | `#3d70ff` |
| `tile-red` | `#ff3b1f` | brgv | `red` | `#ff3b1f` |
| `tile-green` | `#4df590` | brgv | `green` | `#4df590` |
| `tile-violet` | `#dea2fd` | brgv | `violet` | `#dea2fd` |

### Elements

| Name | Value | Source | Brand token | colourOf |
|---|---|---|---|---|
| `element-olive` | `#749237` | element |  | `#749237` |
| `element-light-green` | `#98b960` | element |  | `#98b960` |
| `element-brown` | `#8f613d` | element |  | `#8f613d` |
| `element-sand` | `#ccb66c` | element |  | `#ccb66c` |
| `element-cream` | `#d0cab4` | element |  | `#d0cab4` |
| `element-grey` | `#98969c` | element |  | `#98969c` |
| `element-teal` | `#5fa3b8` | element |  | `#5fa3b8` |
| `element-sky-blue` | `#76b8d2` | element |  | `#76b8d2` |
| `element-orange` | `#e48d07` | element |  | `#e48d07` |
| `element-pink` | `#e2a0a7` | element |  | `#e2a0a7` |

<!-- /colours -->

## How components take the brand

Four rules turn the components into brgv's. They are written once, in `src/rules.ts`, and shipped as items of kind `rule`, so swatch shows each at `/thread/rule/<name>` with why it holds, where it does not apply, the test that guards it, and the way before the rule beside brgv's.

- **Blue is the one colour of state** (`rule/blue-is-state`), guarded by `test/state.test.mjs`.
- **Arrival** (`rule/arrival`), with `useArrive` and `arrive` in `lib/arrive.ts`, or the `Arrive` component (see Motion below), guarded by `test/motion.test.mjs`. The echo itself, one smear that every component takes, is drawn and moved by `lib/echo.ts`, guarded by `test/echo.test.mjs`.
- **One Muted** (`rule/one-muted`), guarded by `test/muted.test.mjs`.
- **Reading text starts at the left** (`rule/reading-left`), guarded by `test/align.test.mjs`.

A component added or updated with the CLI is not done until those four tests pass. A new rule is a new entry in `src/rules.ts`, its demo in `src/demos/rules/`, and its guarding test.

## Radius

`--radius`: 20px, the control's corner, with the corner scale `--radius-sm` to `--radius-4xl` worked out from it (sm 12, md 16, lg 20, xl 28, 2xl 36). Source: **brgv**. One base for both means boxes and the controls in them share one rhythm: a box is never less round than what it holds. Menus and popovers (`lg`, 20) hold rows (16) with 4px around them, so their corners are concentric; cards and dialogs (`xl`, 28) hold full-size buttons.

## Controls

The one size of the things people press and fill in: buttons, button groups, toggles, toggle groups, tabs, the menubar, navigation menu triggers, pagination, inputs, text areas, input groups, one-time codes, selects, comboboxes, the command search and the questionnaire all read it. A button or toggle with only an icon takes `size="icon"`: a 40px square. Source: **brgv**.

| Token | Value | Source |
|---|---|---|
| `--control-height` | 40px | brgv |
| `--control-padding` | 16px: on each side | brgv |
| `--control-radius` | 20px: half the height, so the ends are round | brgv |

## Rows

The rows of menus and lists: pressed like controls, but stacked, so shorter. The items of dropdown menu, context menu, menubar, select, combobox and command, the menubar's triggers, the navigation menu's links, the sidebar's rows and the calendar's days all read it. Source: **brgv**.

| Token | Value | Source |
|---|---|---|
| `--row-height` | 32px: the least height of a row | brgv |
| `--row-padding` | 12px: on each side | brgv |
| `--row-radius` | 16px: half the height, so rows have round ends like controls | brgv |

Small buttons (`xs`, `sm`, `icon-xs`, `icon-sm`) are only for secondary actions inside another component: a dialog's close, a copy button, an alert's undo. A component's main action (a card's or an item's) is full size.

## Type

| Token | Value |
|---|---|
| `--font-display` | Yatra One: hero and display headlines only |
| `--font-title` | Tenor Sans: titles and subtitles |
| `--font-text` | Geist: everything people read or press. Also `font-sans` and `font-heading` |
| `--font-label` | Geist Mono: small print, labels, numbers. Also Tailwind's `font-mono` |
| `--type-hero` | 400 48px/60px display |
| `--type-display` | 400 36px/48px display |
| `--type-title` | 400 30px/40px title |
| `--type-heading` | 600 20px/28px text |
| `--type-body` | 400 16px/24px text |
| `--type-caption` | 400 12px/16px text |
| `--type-label` | 500 12px/16px label, in capitals with `--label-tracking` (0.08em) |
| `--type-mono` | 400 12px/16px label |

The CSS names the families; the app loads them (swatch uses `next/font/google`). The logo is never set in these: it keeps its own drawn letters.

## Motion

| Token | Value |
|---|---|
| `--time-quick` | 160ms: hover, press |
| `--time-arrive` | 420ms: a thing travelling into place |
| `--time-draw` | 560ms: kept for later |
| `--time-settle` | 900ms: a thing settling after its motion |
| `--time-stagger` | 160ms: the gap between one letter's turn and the next |
| `--time-chase` | 70ms: the far end of a smear catching the thing up |
| `--ease-out` | cubic-bezier(.22, 1, .36, 1): arriving |
| `--ease-in-out` | cubic-bezier(.65, 0, .35, 1): a thing moving from one place to another |
| `--travel` | 24px: things arrive from this far down and right |
| `--echo-step` | 5px: between one outline and the next behind a stacked card, at rest |

Nothing bounces or overshoots.

### The echo

The brand's mark of motion is one smear, the same for every component, settled in the echo study of 2026-12-15 (`lib/echo.ts`). A thing that moves leaves a streak between where it was a moment ago and where it is: in its own colour, faint (55% against the thing, fading to nothing at its far end) and as wide as the thing all the way. Its far end chases the thing, closing a fixed share of the gap every moment (`--time-chase`), so it is longest while the thing is fastest and has drawn in just after it stops. There are no outlines and no copies.

- A thing that **travels** smears behind it, on the side it comes from: the switch's thumb, a card on first sight, a dialog, a sheet, the wheel menu's lens, the scroll bar's thumb, anything in `Arrive` or `Trail`.
- A shape that **grows** smears on its own face, behind its moving edge: the select's list, and the slider's fill, whose end goes soft while it moves and leaves a streak where it pulls back.
- A **press** leaves none.
- At **rest** nothing wears one. The one exception is a card given `stack`: three outlines behind it, `--echo-step` apart, at 12, 8 and 4%, for the one card on a screen that stands for a group.
- A smear is the **colour** of what it echoes. A thing filled with that colour smears in it; a thing only edged in it, such as a card or a dialog, smears its whole shape in its edge's colour, at the same strength. Blue stays the colour of state: the select's smear is its blue ring's, which grows and folds with the list.
- The cursor keeps its own comet tail of dots.

### Motion components

The viewer's Motion group. Each hands a piece of the brand's motion to anything, and adds none of its own: the times, the travel and the smear are the tokens above and `lib/echo.ts`.

- `Arrive` (`ui/arrive`): the arrival around anything that is not already a layer of thread's. It travels in from the side it comes from (`from`), smearing as it goes, once, when it is shown or when it first scrolls into view (`when="seen"`). The brand keeps one moment per page: use it when the page opens or a section first appears, not on every block.
- `Stagger` (`ui/arrive`): gives each `Arrive` inside it its turn, in the order they stand on the page, `--time-stagger` apart. It draws nothing itself.
- `Trail` (`ui/trail`, with `useTrail` and `trailBehind` in `lib/trail.ts`): the smear of a shape that is moved about where it stands, by a drag, a key or a transition of its own. None at rest; a streak in its colour lies on the side it comes from while it moves and draws in a moment after it stops (`--time-chase`). Scrolling smears nothing.

Each one's motion can be given its own values as props, to try another out; left out, it is the brand's. `Arrive`: `distance`, `time`, `ease`, `delay`, `fade`. `Stagger`: `gap`. `Arrive` and `Trail`, for their smear: `length` (how long its far end takes to catch up), `strength`, `taper` and `colour`. In `lib/`, `arrive`, `trailBehind` and `useTrail` take the same. Every one of them is a control on the component's page in the viewer; a value that proves better there belongs in the tokens or in `feel`, not on each use.

To look at motion closely, `--slow` set on a box slows the design system's motion inside it that many times (`slowAt` in `lib/echo.ts`): arrivals, and smears stepped by hand. Swatch's frame sets it from its speed control, and slows every other animation and transition in the frame with it.

Under reduced motion all three show their contents at rest.

## Upkeep

To add or update a component, run the CLI from `apps/swatch`, whose `components.json` (the only one) points `ui`, `lib`, `hooks` and `utils` here: `pnpm exec shadcn add <name>`. The CLI is swatch's dev dependency; thread depends on the same package for `shadcn/tailwind.css`, and a test keeps the two at one version.

Changes made after adding, to redo if the CLI overwrites a file: the button has one size, read from the control tokens (no `lg`; `xs`, `sm`, `icon-xs` and `icon-sm` stay only for buttons inside other components, and every size has round ends); toggle and toggle group have only `default` and `icon`, select and native select no `size`; the components listed under Controls and Rows below read those tokens in place of the CLI's fixed heights, paddings and corners (button group, menubar, command, navigation menu, sidebar, pagination, questionnaire and calendar included); carousel arrows are full-size icon buttons; input, textarea, input group, input OTP, select, native select, combobox, toggle, toggle group and tabs take their height, side padding and corners from the control tokens; the items of dropdown menu, context menu and menubar are set in the title typeface (`font-title`), their shortcuts in the text typeface; the toaster is always dark (no `next-themes`); the slider is rebuilt as the white pill (`slider.css`), handing its `aria-label` or `label` to its thumbs; the switch is rebuilt as the blue pill that drags (`switch.css`, `lib/switch.ts`), with one size and no `size`; the select is rebuilt as a button that grows into its list (`select.css`, `lib/select.ts`), its list always placed over the button, and native select wears the same button; overlays use tokens (`bg-background/10`, `bg-foreground`) instead of black and white.

Then run the four rule tests, and `pnpm --filter @brgv/thread build` to remake `tokens.css`, the colour table above and `docs.json`. A test fails if `ui.css` ever gains a theme of its own: colours belong to `tokens.css` alone.

## Decisions

- 2026-12-03, Bhargav: the four rules, from the wheel menu study.
- 2026-12-03, Bhargav: the one control size (`--control-height`, `--control-padding`, `--control-radius`).
- 2026-12-03, Claude, when Bhargav handed over the system's upkeep: the row size. Change freely.
- 2026-12-11, Bhargav: the wheel menu opens from a menu button, every level down to the item on screen; pointing at it opens nothing, because opening on hover was uncomfortable. Closed, the button stands in the selected row of the level it keeps, outlined like the lens, its left edge where the level's words begin: the selected entry moves aside to stand just right of it, and turning the wheel brings the next entry beside it. Open, the button is gone and the bar takes its place; Escape or a press outside closes it. Claude's calls with it: with no level kept (narrower screens) the closed menu is the button alone, an open menu stays open when the cursor leaves, pressing an item closes it, pressing the button opens at the entry the kept wheel was turned to, focus moves from the button into the menu and back, and search stands at the bottom of the left edge.
- 2026-12-11, Bhargav: on every level the entry in focus stands apart from the entries above and below it, with more room than the rest of the list. Claude's call with it: a quarter of the control height on each side (`--rest-room`), twice the room there was, so 20 px between the lens and the words next to it.
- 2026-12-11, Bhargav (the World Building Lab's W-022): `Workbench`, `Stepper` and `Controls` move here from swatch, so the lab and swatch share them. Claude's calls with the move, each his to change: `Workbench` no longer brings swatch's page with it, so an app puts it in its own scrolling page and gives its width with `className`; its name is optional and `lead` takes its place for a page with a title row; `side` puts the frame at the right, for the lab only so far; `Stepper` gains the small size and the steps marked Next.
- 2026-12-13, Bhargav, over four study rounds (`brand design/platform/projects/brgv-io/cursor-study`): brgv's cursor, `Cursor` (`ui/cursor`, `lib/cursor.ts`, `cursor.css`). An 8 px white dot exactly under the hand, with a comet tail of 8 filled echoes along its path that closes up when it stops; over words a blue I-beam as tall as the line, with 8 px caps, and selected words in blue; over anything to press a blue ring, 3 px off its edge and 1.5 px wide, growing out of the dot, which hides; pressing tightens the ring. Filled echoes off the down-and-right line are the brand's one exception, for the tail alone (`07-elements.md`). Claude's calls with it, each his to change: fields keep the system's cursor; nothing is drawn on touch or with forced colours; under reduced motion there is no tail and nothing springs; a button's own hover outline is left out while the ring is drawn; what is to press is any button, link, summary, label, pressable role, or `data-cursor="ring"`, and `data-cursor="system"` gives a part back to the system's cursor.
- 2026-12-14, Bhargav: brgv's cursor on every app, not only on its own page in swatch. web, me and swatch wrap their pages in one `Cursor` at the root layout, the whole window its scope (`asChild` on `body`), and the lab wraps its screens, so the control center, which shows the lab, has it too. On 2026-12-15 he kept the dot over the 3D views one drags to turn, in place of the system's grab hand. Claude's calls with it, each his to change: a `Cursor` inside another draws its own part and the outer one leaves it (swatch's Cursor page, whose controls change only its own); something an app makes pressable without a button, link or role takes `data-cursor="ring"` (the lab's terrain rows).
- 2026-12-13, Bhargav (the slider study): the slider is a white pill at the control height, round, on the raised grey. Its fill keeps a circle at the lowest value and ends round where the thumb is; it turns blue while dragged, with the blue focus ring around the pill. The name sits above the pill in label type (round 3) and the value inside, riding the fill's end. Steps get a dot each and snap. Claude's calls with it, each his to change: words show only when `label` is given (`format` writes the value); dots and the glide to a step only up to 20 steps; an upright slider has no words; a range writes both ends.
- 2026-12-15, Bhargav (the switch study, two rounds, `brand design/platform/projects/brgv-io/switch-study`): the switch is a blue pill with a white thumb, at the control height and 1.8 times as long, the thumb 4 px inside it; off, the pill is the raised grey. The thumb follows the finger and lands with a bump that passes the end a little; the pill turns blue as the thumb crosses it; only past halfway does it flip, however fast it is flicked; a tap flips it too. Three echoes, outlines of the thumb in its colour, trail it close together (32 ms apart) whenever it moves, and close up into it as it stops. Pointed at, it shows only the cursor's ring; nothing more on press or while dragged; no name or state words of its own. Claude's calls with it, each his to change: without brgv's cursor the pill draws that ring itself when pointed at, and keyboard focus shows it too; an invalid switch's ring is red; a move of 4 px makes a press a drag; the echoes stand where the thumb was a moment ago, not on `lib/echo.ts`'s springs, as the study drew them; one size, so `size` is gone; right to left, on is at the left; under reduced motion the thumb jumps and there are no echoes.
- 2026-12-15, Bhargav, over three study rounds (`brand design/platform/projects/brgv-io/select-study`): the select's button is a grey line on the raised grey, like the outline button, with the value in text and no name. Opening, the button grows down into the list in 280 ms on the brand's ease-out (closing takes 196 ms): the list keeps the value on top, rows in text below, an 8 px blue dot at the left of the one chosen, and a blue ring 3 px off while open. Its moving edge leaves a blue smear behind it, a motion blur, opening and closing: the long, bright soft tail of round 3, in place of the outline echoes he found not smooth. Claude's calls with it, each his to change: with no room below, the list grows up from the button and keeps the value at the bottom; pressing the value at the top closes it, as pressing outside does; a list that turns back half way leaves no smear; under reduced motion the list just shows; group labels line up with the rows' words; native select wears the same button, its list being the device's; the arrival rule lists the select as an exception.
- 2026-12-15, Bhargav, over two study rounds (`brand design/platform/projects/brgv-io/echo-study`): one echo for all of thread, a smear. Six kinds were in use (outlines on springs and a rope for layers and the scroll bar, the card's own bursts, its stacked rings, the cursor's comet, the switch's three outlines by time, the select's blue blur); he picked the smear for all of them, on its face for a shape that grows, none for a press, and none at rest but for a card that is given `stack`. Its settings: long (the far end takes 100 ms to catch up), bright (95%), the far end a little narrower (60%), and an outlined thing's whole shape smeared more quietly (40% of that). The slider's fill, which had no echo, goes soft at its leading end. A card's first sight is an arrival from the left with a smear; converging outlines, the press's hop and its trailing outlines, and the outlines of an opening card are gone (`converge` and `echo` are no longer props; `arrive` is). The stacked card keeps three outlines at the brand's 62, 36 and 18%, 5 px apart, fanning out on hover, one on a screen at most; he marked no kind of card to wear them by default. `lib/echo.ts` holds the one engine, and `Arrive` and `Trail` take `length`, `strength`, `taper` and `colour` in place of the outlines' six props. The select's tail is a little fuller than the select study drew it, since it now takes the shared strengths.
- 2026-12-16, Bhargav, revisiting the echo study's tuner after seeing the build: the smear is medium (`--time-chase` 70 ms, was 100), faint (55%, was 95%), full width to its end (it narrowed to 60%), and an outlined thing smears at the same strength as a filled one (it was 40%). A stacked card's outlines go back to faint, 12, 8 and 4% (were 62, 36 and 18%), still 5 px apart and fanning out. The same day, on the select: "the cursor create a blue outline right, that outline should create the echoes", so the select's smear is its ring's: the ring grows and folds with the list and fades off the button once shut.
- 2026-12-16, Bhargav: the white dot went missing on white. Over something white (an ink card, the white pill, a white button's edge) a white or grey dot turns black, the black of words on a bright surface, and its tail with it; it eases between the two in 120 ms. Claude's calls with it, each his to change: what counts is every surface painted under the point, laid one over another down to the first solid one, and white is past 0.3 relative luminance; a picture, a canvas or a gradient cannot be read, so over them the dot stays white (the 3D worlds among them); a blue or letter-coloured dot keeps its colour. `overWhite` keeps the other ways to swatch's controls: a thin black edge everywhere, as a system cursor has, or nothing.
- 2026-12-16, Bhargav: the cursor's ring is a pill around everything it wraps, half its height at each end, so a circle around an icon: buttons, rows, a link in a line and the wheel menu's entries alike. `shape` keeps the old look, the corners of what it wraps, among swatch's controls.
- 2026-12-18, Bhargav: on a card the ring follows the card's own rounded corners, 3 px out, not a pill, which around a tall card was a circle spilling past its edges (the lab's world and element cards, the control center's lab cards). Buttons, rows, links and the wheel menu's entries keep the pill. Claude's call with it, his to change: a card is thread's `Card` or `MetalCard` being pressed itself, so `Card`'s rows in a list follow their corners too, a few px short of a pill.
