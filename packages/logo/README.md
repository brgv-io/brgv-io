# @brgv/logo

The brgv marks: the logo in each of the brand kit’s looks, the logo and icon files that ship, the lab where looks are made, and the loading screen.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README.

## Sections

What swatch lists, at `/logo/<item id>`: a section for each kind of item (what each kind is: `KINDS` in `@brgv/item`), and its groups.

<!-- sections: made from the package's sections by `pnpm readmes`; do not edit by hand -->

| Section | What it holds |
|---|---|
| `look` | The logo drawn live by the engine, one for each look of the brand kit, with its main settings as controls. |
| `file` | The brand’s SVG files as they ship. |
| `file` › Logo | The logo, drawn by the engine from the kit’s looks, one file for each use. |
| `file` › App icon | The b alone, copied from the kit, for app icons, profile pictures and the browser tab. |
| `lab` | Where looks are made: every setting of the engine, starting points, Surprise me, saving and export. |
| `loading` | The loading screen, brgv typed a letter at a time. |

<!-- /sections -->

## What is in it

| Part | Where |
|---|---|
| The logo engine: settings in, the logo out as SVG text, still or at any moment of its motion | `src/engine.ts` |
| The springs for grab and wiggle | `src/wiggle.ts` |
| The live logo, which plays a look as the logo lab does: its own motion, its reactions to the pointer, grab and wiggle, and reduced motion. Its study is swatch's `/study/logo` | `src/live.ts`, wired to an `<svg>` by `src/attach.ts`; `<Logo>` in `src/react.tsx` |
| The loading screen: brgv typed a letter at a time in a bare terminal in the main look, cut from the one drawing so it ends as the kit's logo, then a blinking cursor for as long as the wait lasts, played by CSS from the first paint. Swatch shows it at `/logo/loading`, on its routes' `app/loading.tsx`, and on its home for 3 s at least, and longer if the stage takes longer to open | `src/typing.ts`; `<Loading>` in `src/loading.tsx` |
| Every control of the logo lab as data, which swatch's `/logo-lab` draws with thread's components | `src/controls.ts` |
| The brand kit's logo settings | `looks/` |
| The kit's logo files, drawn from those settings into `assets/` (`pnpm --filter @brgv/logo files`, also part of `pnpm build`), listed with their uses in `FILES` and served as `@brgv/logo/assets/<file>`. Its test fails unless each is byte for byte the approved file | `src/kit.ts`, `src/files.ts` |
| The icon, the b alone: the kit's icon files, copied as they are into `assets/` (the engine does not draw them), listed with their uses in `ICONS` and served as `@brgv/logo/assets/<file>` | `src/files.ts` |
| The package as swatch shows it, the only file that needs the item contract (`@brgv/item`) | `src/package.ts` |

The engine has no dependencies, and only TypeScript that can be stripped (`erasableSyntaxOnly`), so Node 22 runs it as it
is and the logo lab in `brand design/logo-lab/` serves it to the browser with the types stripped (it finds it through
`engine-path.js`, so brgv-io must sit beside `brand design`). So the website, the logo lab and Node scripts all draw with
this one copy. `./react` and `./loading` need React.
