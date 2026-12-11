# control-center

brgv.io's control center: the application, on the Mac and the iPhone, that every lab lives in.

Role: `app`: it is built with the design system, and agents change it freely. What the roles mean: the root README.

It is a Tauri 2 app (W-034): a window drawn with the system's WebKit, and a Rust side for native work. For now it hosts
one lab, the World Building Lab (`apps/lab`), and nothing else. Its Rust side opens the window and prints the frame
rate the lab measures every 10 s (`frames: …`), so it can be read in the terminal on the Mac and, on the iPhone, in
its system log, where Tauri sends the app's output (Xcode's console, Console.app, or `log stream`).

- `pnpm --filter control-center dev` opens the window on the Mac with the lab's dev server inside it: the command starts
  `pnpm --filter lab dev` itself (http://localhost:3200), so nothing else may hold that port. A change to the lab
  reloads in the window at once.
- `pnpm --filter control-center build` builds the lab into `apps/lab/dist`, packs those files into the app, and writes
  `src-tauri/target/release/bundle/macos/brgv control center.app`, which needs no dev server.
- `pnpm --filter control-center check:rust` checks the Rust side with `cargo check`. It is not called `typecheck`, so
  the repository's `pnpm typecheck`, which CI runs on Linux without Tauri's system libraries, leaves it out.

Both make the app's icons first (`pnpm icons`), from `@brgv/logo`'s icon, into `src-tauri/icons`. They, Cargo's
`target`, and what Tauri generates in `src-tauri/gen` (the Xcode project for the iPhone, among others) are made again
from what is here, so they are not kept.

It needs Rust (`rustup`) and, for the iPhone, Xcode, the Rust iPhone targets and `xcodegen`.
