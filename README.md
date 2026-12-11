# brgv-io

brgv.io’s design system, the engine that draws its 3D world, the viewer that shows them, and the sites built with them.

Jacquard's loom wove patterns by reading punched cards. Here, the loom weaves a world from cards an agent writes.

Role: `rules`: the workspace, its scripts and the checks in `checks/` judge the work, and agents never change them.

## Roles

Every package says its role in its package.json (`"brgv": { "role": … }`): what an agent may do to it. A file takes the
role of the innermost package it is in (`@brgv/cli/roles`).

| Role | What it means |
|---|---|
| `design-system` | What everything is built with, tokens included. Agents build with it; a change to it is a proposal Bhargav merges (D-053) |
| `rules` | What judges the work: the item contract, the brgv command and its checks. Agents never change it |
| `app` | What is built with the design system. Agents change it freely (D-052) |
| none | Held as `rules`, and the cli's test fails until the package says its role |

## Packages

| Package | Role | What it is |
|---|---|---|
| [`@brgv/thread`](packages/thread/README.md) (`packages/thread`) | `design-system` | The tokens, the components built on them, and the rules that make them brgv’s. |
| [`@brgv/logo`](packages/logo/README.md) (`packages/logo`) | `design-system` | The brgv marks: the logo in each of the brand kit’s looks, the logo and icon files that ship, the lab where looks are made, and the loading screen. |
| [`@brgv/agents`](packages/agents/README.md) (`packages/agents`) | `design-system` | What the six agents (Bali, Kino, Zaza, Oru, Mira and Lola) look, move and sound like. |
| [`@brgv/motifs`](packages/motifs/README.md) (`packages/motifs`) | `design-system` | The pieces the 3D world is made of, as data the engine draws: the tile and the sand. |
| [`@brgv/cards`](packages/cards/README.md) (`packages/cards`) | `design-system` | The layouts an agent writes for the 3D world (paths, platforms and terrain), and the world’s rules they keep. |
| [`@brgv/loom`](packages/loom/README.md) (`packages/loom`) | `design-system` | The engine that draws the 3D world from data: it knows how to draw, not what. |
| [`@brgv/world`](packages/world/README.md) (`packages/world`) | `design-system` | A 3D world as one record: its format and the check that holds it, the contract every element keeps, the land elements build, and the versions shipped to brgv.io. |
| [`@brgv/api`](packages/api/README.md) (`packages/api`) | `design-system` | The menu of brgv.io’s server: every function it offers, with its arguments and its answer as Zod schemas, whether it is safe to repeat, what it writes, and who may call it. |
| [`swatch`](apps/swatch/README.md) (`apps/swatch`) | `design-system` | The design system’s viewer: it draws every package’s items, and owns none. |
| [`@brgv/item`](packages/item/README.md) (`packages/item`) | `rules` | The item contract: the shape every package gives its items in, what each kind of item is, and the check that holds a package to it. |
| [`@brgv/cli`](packages/cli/README.md) (`packages/cli`) | `rules` | The brgv command: what an agent may do to the garden, and the checks its work must pass. |
| [`web`](apps/web/README.md) (`apps/web`) | `app` | brgv.io, the website. |
| [`me`](apps/me/README.md) (`apps/me`) | `app` | me.brgv.io: the CV as a page, and the printable CV it is made into a PDF from. |
| [`lab`](apps/lab/README.md) (`apps/lab`) | `app` | The World Building Lab's screens, which brgv.io's control center hosts. |
| [`control-center`](apps/control-center/README.md) (`apps/control-center`) | `app` | brgv.io's control center: the application, on the Mac and the iPhone, that every lab lives in. |
| [`server`](apps/server/README.md) (`apps/server`) | `app` | brgv.io's server: it carries out the menu in @brgv/api, keeps worlds, rounds and versions in Postgres and pictures in a folder, and answers only on the Mac mini and on Tailscale. |

Each package's README opens with that sentence, and for a package swatch shows, lists its sections: what each holds
there, and its groups. A section is a kind of item; what each kind is, one sentence each, is in the item contract's
README. The packages ship TypeScript source; `swatch`, `web` and `me` compile them with Next.js `transpilePackages`,
and `lab` with Vite.

## Commands

Needs Node 22 or later and pnpm 10.33.0.

```sh
pnpm install     # install everything (one lockfile for the workspace)
pnpm dev         # run swatch at http://localhost:3100
pnpm build       # make thread's tokens.css and docs and logo's files, then build swatch
pnpm typecheck   # tsc --noEmit in every package and the app
pnpm test        # every package's tests (node --test)
pnpm brgv        # the brgv command, by hand: pnpm brgv check thread, pnpm brgv item show thread component/toggle
                 # (every command: packages/cli/README.md)
pnpm readmes     # write the tables READMEs take from the code: the kinds (item's README) and each package's sections
pnpm check       # build, then check swatch in headless Chromium on port 3199: the tile shows by its edge and
                 # redraws when a control moves, the test S card's ribbon is drawn and rebuilt, scrolling (wheel,
                 # keys, touch) rides the camera along it, every item page loads cleanly, every example card is
                 # drawn or refused by the world's rules, the ring platform is drawn as bent tiles, the home opens on the logo in space and falls to its first station, then rides between its package cards (a Möbius strip's ride is two laps long), every rule's page
                 # shows its numbers, cards are drawn as tiles and the draw control switches to the strip, each tile
                 # effect changes the picture and settles, a sphere card is drawn as tiles and rolls any way, without
                 # end, as it is scrolled, dragged or pushed with the arrow keys, its tiles can be laid flat and
                 # set apart, nothing scrolls sideways
                 # at 375 px; saves checks/tile-desktop.png, checks/tile-375.png, checks/ribbon-desktop.png,
                 # checks/ribbon-375.png, checks/ride-start.png, checks/ride-roll-strip.png (8 frames along the S),
                 # checks/ride-bend.png, checks/ride-overview.png, checks/sphere-ride.png, checks/sphere-pole.png,
                 # checks/sphere-gap.png, checks/sphere-flat.png, checks/sphere-overview.png, checks/ring-ride.png, checks/home-desktop.png,
                 # checks/home-375.png and checks/colour-blue.png
node checks/rules-pictures.mjs [folder]  # after a build: an overview and two ride frames of each example card,
                 # the refused ones' sentences, and a contact sheet (default folder: the plan's swatch-pictures)
node checks/mobius-pictures.mjs [folder] # after a build: the twisted loops with each place a twist may happen
                 # (?twist=even or straights, for these pictures only): an overview and ride frames lap by lap
node checks/tiles-pictures.mjs [--no-measure] [folder] # after a build: tiles against the strip, the trial
                 # effects over time, a close-up with and without a gap (?gap=), and what tiles cost against the strip
                 # (scripted riding in headless Chromium, CPU at full speed and slowed 4 times, WebGPU and WebGL 2,
                 # with a 4.9 km stress card given by ?card=; indicative only), on one contact sheet
```

## The plan

The plan lives in `/Users/hiddenstack/labs/brand design/platform/projects/brgv-io/04-engine-plan.md`.
