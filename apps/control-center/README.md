# control-center

brgv.io's control center: the application, on the Mac and the iPhone, that every lab lives in.

Role: `app`: it is built with the design system, and agents change it freely. What the roles mean: the root README.

It is a Tauri 2 app (W-034): a window drawn with the system's WebKit, and a Rust side for native work. The window shows
the control center's own page (`index.html`, `src/`), a Vite and React app built only from `@brgv/thread`, with
every lab's screens inside it. Its Rust side opens the window and prints the frame rate the World Building Lab measures
every 10 s (`frames: …`), so it can be read in the terminal on the Mac and, on the iPhone, in its system log, where
Tauri sends the app's output (Xcode's console, Console.app, or `log stream`).

## What it has

- **Home** (`#/`, `src/Home.tsx`): the brgv mark, a card for each lab with its name, its line and what the lab says
  about itself (the World Building Lab: how many worlds, and when one last changed), and a line on brgv.io's server: up
  since when and how its last backup went, or that it can't be reached from this device (`src/Server.tsx`, asked again
  every minute). Bhargav's picks, 2026-12-16.
- **The labs** (`#/<id>/…`): a lab's card opens it; every page of a lab leads with Home in its breadcrumb
  ("Home › World lab › Dunes"), the way back. An address the control center doesn't know opens Home.

## How a lab plugs in

`src/labs.ts` lists the labs, in Home's order. A lab gives an id, where its addresses start (`#/world-lab/`); its
name and line; its screens; what it says about itself on its card; and a way to be told where its addresses start and
where Home is, which the control center calls before it draws the lab. The lab's own package exports these
(`apps/lab`: `lab`, `lab/summary`, `lab/host`), and its styles in `lab/screens.css`, which the control center's
stylesheet imports. Run by itself, a lab is the whole page and has no Home.

The server line calls brgv.io's server through the World Building Lab's client (`lab/server`) and says times in its
words (`lab/when`), until a second lab needs them in a package of their own.

## Running it

- `pnpm --filter control-center dev` opens the window on the Mac with the control center's dev server inside it: the
  command starts `pnpm --filter control-center screens` itself (http://localhost:3200, the lab's own port, so the window
  keeps the drafts it kept and brgv.io's server keeps answering it), so nothing else may hold that port. A change to
  Home or to a lab reloads in the window at once.
- `pnpm --filter control-center build` builds the page into `dist`, packs those files into the app, and writes
  `src-tauri/target/release/bundle/macos/brgv control center.app`, which needs no dev server.
- `pnpm --filter control-center typecheck` checks the page's TypeScript, the labs' screens with it.
- `pnpm --filter control-center check:rust` checks the Rust side with `cargo check`. It is not called `typecheck`, so
  the repository's `pnpm typecheck`, which CI runs on Linux without Tauri's system libraries, leaves it out.

Both make the app's icons first (`pnpm icons`), from `@brgv/logo`'s icon, into `src-tauri/icons`. They, `dist`, Cargo's
`target`, and what Tauri generates in `src-tauri/gen` (the Xcode project for the iPhone, among others) are made again
from what is here, so they are not kept.

It needs Rust (`rustup`) and, for the iPhone, Xcode, the Rust iPhone targets and `xcodegen`.
