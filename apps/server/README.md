# server

brgv.io's server: it carries out the menu in @brgv/api, keeps worlds, rounds and versions in Postgres and pictures in a folder, and answers only on the Mac mini and on Tailscale.

Role: `app`: agents change it freely. What it offers is the menu, `@brgv/api`, which is Bhargav's. What the roles mean:
the root README.

## What it is

The World Building Lab, `brgv world`, `brgv element` and, later, MCP all call this server, and only this server touches the database
(W-009). It runs on the Mac mini, in its own container beside its own Postgres (W-024). There are no logins yet: the
network is the lock, and every caller names itself (W-031).

It is a NestJS app (W-027), one Nest module for each file of the menu: `worlds`, `references`, `rounds`, `versions`,
`library`, `elements`, `plans`, `stills`, `pictures` and `status`. Each function's route, its arguments and its answer come from the menu
itself, so they cannot drift from it: arguments are held to the function's Zod schema by nestjs-zod's validation
pipe, and answers by its serializer, refusals included.

Stills are drawn beside it, not in it: by the still renderer, a small process on the Mac itself, where the GPU is
(W-029). See "Stills and the renderer".

## Start it

On the Mac mini, from the repository's top, with OrbStack and Tailscale running:

```sh
pnpm --filter server run up   # build, start both containers, and wait until they are healthy (`run`: a bare `up` is pnpm's own update)
pnpm --filter server down     # stop and remove the containers; the data stays in its volumes
pnpm --filter server compose logs -f server   # anything else docker compose takes: ps, logs, restart
```

The server's image builds the lab's drawing page in, so `up` needs nothing built first. Stills also need the still
renderer running on the Mac (below); without it the server runs, saves rounds, and draws their stills once it is back.

`up` makes `apps/server/.env` the first time, with a new random database password and the Mac mini's ts.net name
(`BRGV_HOSTS`), read from the `tailscale` command. Neither is ever written into the repository: `.env` is ignored by git,
and only `.env.example`, with no values, is committed. After starting, `up` says whether `tailscale serve` forwards to
the server, and gives the command if it does not.

**Keep `.env`.** The database keeps the password it was first made with. If `.env` is lost, or `up` is run from another
checkout of the repository that has no `.env` of its own, a new password would lock the server out of its database, so
`up` refuses to make one while the database exists. Copy `.env` along with the checkout you run it from.

## Where it answers

| From | Address |
|---|---|
| The Mac mini itself | `http://127.0.0.1:3300` or `http://localhost:3300` |
| Bhargav's other devices, on Tailscale | `https://<the Mac mini's ts.net name>`, through `tailscale serve` |

The container is published only on the Mac mini's localhost, port **3300** (brgv.io is 3000, swatch 3100, the lab
3200), never on every address, so neither the home Wi-Fi's address nor the Tailscale address reaches it directly.

Other devices come in through `tailscale serve` on the Mac mini: https on port 443 of its ts.net name, with Tailscale's
own certificate, forwarded to `http://127.0.0.1:3300`. It is open only to devices on Bhargav's tailnet; Funnel, which
would open it to the internet, is not used. The lab's pages and the iPhone need https, which is why it is served this
way. To set it up again (it needs MagicDNS and HTTPS certificates on in Tailscale's admin console), on the Mac mini:

```sh
tailscale serve --bg --https=443 http://127.0.0.1:3300
tailscale serve status        # https://<name> (tailnet only) |-- / proxy http://127.0.0.1:3300
```

Two more locks, because a label is not a proof:

- **Its own names only.** A call addressed to any host name but localhost, 127.0.0.1, ::1 and the names in
  `BRGV_HOSTS` is refused (421), so a web page that points its own name at this Mac (DNS rebinding) gets nothing.
  `tailscale serve` passes on the ts.net name a device called, so that name must be in `BRGV_HOSTS` in `.env`.
- **The lab's pages only.** A browser may call only from the lab: `http://localhost:3200` while it is built, and the
  control center's window (`tauri://localhost`, `http://tauri.localhost`). The caller's header is not one a page can
  send without asking first, so a page from anywhere else cannot call at all.

## Calling it

As the menu says: `POST` the function's route (its name with `/` for `_`, so `rounds_save` is `POST /rounds/save`) with
the arguments as one JSON object, and the caller's name in the `x-brgv-caller` header. `Bhargav` is the owner; any
other name is an agent.

```sh
curl -s -X POST -H 'x-brgv-caller: Claude Code' http://127.0.0.1:3300/status/show
```

`GET /menu` gives the whole menu as JSON, for Hyperbase's gate and anyone who names itself.

Every answer is the menu's: `{ "ok": true, … }`, or `{ "ok": false, "problems": [ … ] }` in plain sentences. The HTTP
status only sorts it; read the body.

| Status | When |
|---|---|
| 200 | It worked, or it was a repeat of a call that worked |
| 400 | The arguments do not fit the function, the body is not JSON, or a picture's bytes are not the kind it says |
| 403 | The call does not say who is calling, or the caller may not call the function |
| 404 | No such world, round, version or picture, or no function at that route |
| 409 | It clashes with what is stored: a stale Brief (the answer carries the newer one), a taken id, an archived world, a version that is not the next, a shipped version moved back |
| 413 | The call is larger than the server takes (one picture at its largest, and a record) |
| 421 | The call is addressed to a host name that is not the server's |
| 422 | The record fails `@brgv/world`'s check, or is not the world's own, or a still's view names a place or stage the record lacks |
| 503 | The database cannot be reached, or `world_still` or `elements_still`: the still renderer cannot be reached or cannot draw |

## The rules it holds

- **A record is checked before it is stored**, with `@brgv/world`'s own `check` and the server's library. Nothing that
  fails is stored, and the answer is the check's own sentences.
- **Saving a round is safe to repeat.** The caller chooses the round's id. The same round again answers with the round
  saved the first time; another round under that id is refused.
- **A stale Brief is refused.** A change to the Brief says the revision it started from. If another device saved the
  Brief since, the change is refused and the answer carries the newer Brief (W-032). Adding or removing a reference
  picture counts as a revision too, as the menu says.
- **Nothing is deleted**, only archived (W-017). The database itself refuses a delete from worlds, rounds and versions,
  refuses to change what a round holds but its name (and its still, once), and refuses to change a version but where
  it stands on its way to git. A reference taken out of a Brief keeps its file.
- **A shipped version stays shipped**, with its pull request. The whole rule is `shippingProblems` in
  `src/modules/versions.ts`.
- **A still is drawn once.** The same record, seen the same way, by the same drawing page, is answered with the picture
  drawn the first time. Stills are drawn one at a time, in the order they were asked for.
- **A round saves without its still** (W-032). An agent sends none, so the server draws the round's top-view still after
  saving it. If the renderer cannot be reached or is busy, the round waits, and the server tries again every minute, and
  at start. A round whose record the renderer answers it cannot draw goes to the back of the line, so the rounds behind
  it are drawn, and after three tries it is set aside until the server starts again.

Not yet: `status_show` says that no backup and no restore test has run.

## Stills and the renderer

`world_still` draws a saved round or a bare record, from the top or one placed element at one of its stages, and
answers with a PNG and what the renderer measured: triangles, how long the land took to build, and how long a frame
takes (W-029). The drawing is `@brgv/world`'s, the code the lab draws with, so a still shows what the lab shows.

A container on macOS cannot reach the Mac's GPU, and the server stays walled off in its container (W-024). So the one
renderer is a small process on the Mac itself, beside the container, and the server asks it for pictures:

```
brgv-server (container) ── POST host.docker.internal:3301/draw ──▶ still renderer (on the Mac, 127.0.0.1:3301)
        ▲                                                                  │ headless shell, Metal, one page
        └──────────── GET 127.0.0.1:3300/draw/ (the drawing page) ◀────────┘
```

- **The drawing page** is the lab's (`apps/lab/draw`), built into the server's image and served at `/draw/`: its files
  and nothing else. The page and the library the server checks records with come from the same source, so they never
  differ. A still is kept under the build of the page that drew it, so a new build draws afresh. The server names that
  build in every call; the renderer opens the page afresh when the build it has open is another, and draws only once
  the page it opened is that build.
- **The renderer** (`renderer/main.ts`) drives the Playwright headless shell already on the Mac, as
  `checks/browser.mjs` does, on Metal. It holds nothing: no database, no password, no pictures. It listens only on the
  Mac's loopback, answers only calls addressed to it there that say who is calling (a web page cannot send that header
  without asking first, and it never says yes), and opens only the drawing page of the servers it was started for.
  It speaks to the shell over a pipe, not a port, so no other program can drive it, and the page draws inside Chromium's
  own sandbox. It draws one picture at a time; a picture that fails or takes over a minute leaves the shell to be
  opened afresh. It answers 422 when it could not draw that record, and 503 when it cannot draw now, whatever the
  record: it is busy, or its shell or its page is not ready. It takes a call of at most 2 MB, and the server sends no
  larger one.
- **Inside the container** the server reaches the renderer as `host.docker.internal:3301` (compose.yaml says so), and
  tells it to open its page at `http://127.0.0.1:3300/draw/`, where its published port is.

Run the renderer by hand, in a Rex tab, from the repository's top:

```sh
node apps/server/renderer/main.ts
```

It listens on 127.0.0.1:3301 and opens the pages of the server on port 3300. `BRGV_RENDERER_PORT` moves it,
`BRGV_RENDERER_SERVES` lists other servers' ports (a throwaway one, say), and `BRGV_HEADLESS_SHELL` names another
headless shell. To start it at login instead, `renderer/io.brgv.renderer.plist` is a launchd agent: nothing installs it,
and the file says how. It runs in Bhargav's session, so only while he is logged in to the Mac mini.

## Where its data lives

| What | Where |
|---|---|
| Worlds, their Briefs, rounds with their records, versions | Postgres 18, in the container `brgv-postgres`, on the named volume `brgv-database` |
| Pictures: references and stills, named by the SHA-256 of their bytes | The named volume `brgv-pictures`, at `/var/lib/brgv/pictures` in `brgv-server` |
| Which still was drawn from what, with its numbers | The table `stills` in Postgres, by the SHA-256 of the drawing page, the size, the record and the view |
| The database's password | `apps/server/.env`, readable by its owner only, ignored by git |

The pictures sit behind one interface, `PictureStore` in `src/pictures.ts`, so the folder can become S3 if the server
moves to AWS (W-028). The database is plain Postgres; its shape is in `src/database.ts`, brought up to date at each
start.

## Walled off

Neither container mounts any folder of the Mac: each sees only its own named volume. So the server cannot read the home
folder, iCloud, SSH or GitHub keys, or the brand folder (W-024). The server runs as an unprivileged user, on a
read-only file system, with every Linux capability dropped.

- **Postgres** is on an inside-only network: no port on the Mac's addresses, and no way out to the internet or the home
  network. OrbStack still lets programs on the Mac mini itself reach it by its container's name
  (`brgv-postgres.orb.local`), with the password.
- **The server** is on that network and on one more, which its published port needs. Through that one it can
  reach the internet and the Mac's own ports (`host.docker.internal`). It calls out to one: the still renderer's.

## Restarts

Both containers have Docker's restart policy `unless-stopped`: they come back after a crash, and when Docker starts
again, as it does when the Mac restarts, as long as OrbStack opens. Whether OrbStack opens at login is OrbStack's own
setting (`orb config get app.start_at_login`). `docker stop` and `docker kill` count as stopping on purpose, so Docker
leaves a container down until it is started again. The server waits for the database for a minute at start, and
answers 503 while it is gone.

`tailscale serve --bg` keeps its setting in Tailscale itself, so it comes back with Tailscale after a restart. It
forwards to localhost, so if Tailscale is up before the containers, a device waits only until the server answers.

## Run it outside its container

For speed while working on it, with a Postgres of your own:

```sh
BRGV_DATABASE_URL=postgres://… BRGV_PICTURES=/a/folder pnpm --filter server start
```

It then listens on 127.0.0.1:3300. `BRGV_LISTEN`, `BRGV_PORT`, `BRGV_HOSTS` and
`BRGV_ORIGINS` change the rest; `src/config.ts` says each one. Stills need the drawing page built
(`pnpm --filter lab draw`) and the renderer running; `BRGV_RENDERER`, `BRGV_DRAW` and `BRGV_DRAW_PAGE` say where they
are.

## Tests

`pnpm --filter server test` starts a throwaway Postgres in Docker (`brgv-server-test-…`, on a free port of localhost,
its data in memory), runs the tests, and removes it. Each test file gets its own database and picture folder. Given
`BRGV_TEST_DATABASE_URL`, a Postgres a test may make databases on, it uses that instead.

They call the server over HTTP as a client would, and hold every answer to its function's own answer schema. They
cover every function on the menu and each of its refusals: a record that fails the check, a repeated round save and
another round under a taken id, a stale Brief, a caller who may not call, and the rest; and that the database refuses
a delete or a change to a round.

`test/stills.test.mjs` draws with a stand-in for the renderer: a still drawn once and answered again, stills asked for
at once drawn one at a time, an agent's round getting its still after it is saved, waiting for it while the renderer is
away or busy, and a round it cannot draw set aside after three tries. `test/renderer.test.mjs` runs the renderer itself
with a stand-in for the headless shell (`test/shell.mjs`), so with no browser and no GPU: the build it draws with, what
it answers 422 and 503, a caller that goes mid-call, and a shell that does not open or does not stop. The real renderer,
on the GPU, is tried by hand: start it, start a server, and call `world_still`.

## The library

`src/library/library.ts` is the one place the server takes element versions from: `@brgv/motifs`' library, Dunes v1
and Sky v1. Reading it loads no drawing code, so the server never loads three.js or React; a version's drawing is
loaded only when it is drawn, which the server never does. Through the drawing's types, the server's typecheck reads
`@brgv/loom`'s stage, which is written for a browser, so the server's `tsconfig.json` has `DOM` in its `lib`.

## Elements in progress

An agent registers an element it is building for the kit with `elements_register` (its name and one line), then
sends its code and controls with `elements_push` as it builds (W-036). The lab lists them with `elements_list` and
reads one with `elements_show`, asking again every second or two, so it draws the element live. The table `elements`
keeps one row for each: only the latest code sent, and a `build` that goes up by one each time the code or the
controls change. The controls are kept as `json`, so they keep the order they were sent in, which is the order they
are shown in. An id the kit already has (`tile`) is refused. Nothing is deleted. A record still names only the
library's versions.

The server stores the code as text and never runs it. The lab runs it, in the page, when the element is looked at.

Saved versions: `elements_save` keeps an element at one set of control values, in one look, under a name, such as
Wide floor; `elements_saved` lists them and `elements_unsave` puts one away (archived, never deleted). They are in
the table `element_saves`, by the element's id and the id made from the name, so saving under a name again saves over
it. The element is one in progress or one of the kit's, which the database does not hold. A saved version holds
values only, held to the element's controls when it is saved; when it is drawn, a value the controls no longer take
is left out. Saving and putting away are the owner's; agents read the list and draw from it: `elements_still` with
`saved` draws that saved version, with any values or look given in place of its own.

`elements_still` is how an agent sees what it built: the server hands the latest code, and a value for each control
(the one it starts at, or a given one the control takes), and the family to draw it in (W-039; the first, or a given
one, held to what loom says it takes), to the still renderer, which draws the element alone on the
drawing page and answers with the picture, its numbers and the errors and warnings said on the page's console while
it drew, three.js's among them. It waits its turn in the
line a world's stills wait in. The picture is answered and not kept, so the same build is drawn again each time. Code
the page cannot load or draw is refused 422 in the page's words; a renderer that is away or busy, 503. The code runs
in the renderer's page, inside Chromium's sandbox: the page holds nothing, and its content security policy lets it
fetch from no one.

## Made elements

Bhargav makes an element by approving one of its builds on its page in the lab: `elements_approve`, with the build's
number (W-047). It is the owner's alone; an agent is refused 403, and `brgv` has no command for it. The build named
must be the element's latest, so his yes goes to what the page drew: a newer build sent since is refused 409. The
build's code and controls are copied into the table `element_approvals`, one row per approval, with who approved it
and when. The table is only ever added to: a trigger refuses any delete, truncate or update. The element's latest
approval is its made build. Agents may keep sending builds with `elements_push`; those are in progress, and the made
build stays as it was until he approves a newer one, which adds a row. `elements_made` lists the made elements (the
build, who, when), and `elements_approved` answers one whole, with the approved code and controls, which is what a
world draws it from. `elements_list` and `elements_show` are as they were, so a lab built before made elements reads
them as it always did.

## Plans

Bhargav says what he wants in a world in words, to an agent; the agent writes a plan and registers it with
`plans_register`, as it registers an element (W-041, W-044). A plan is what he said, the floor the world is built on
(X tiles by Y tiles, W-040), the elements the world needs with one line and a size each, where each stands on the
floor, and what the agent assumed. The lab reads the world's latest plan with `plans_show`, asking again every few
seconds, and draws it on the world's page; `plans_approve` is his yes, the owner's alone, and it approves that plan
and nothing else (W-043).

The table `plans` keeps every plan, by its world and a number that goes up by one with each registering. A plan
never changes: to change it, the agent registers the next, which waits for his yes in its turn. The database itself
refuses a delete, and refuses a change to a plan but its one approval. The same plan sent again while it is the
latest registers nothing. `plans_approve` names the plan by its number, so a yes given to an older plan than the
latest is refused 409 and says so. What is wrong with a plan beyond its shape (an id twice, a place that names no
element of the plan, an element past the floor's edge) is `planProblems` in `@brgv/api/plans`, refused 422.

Not yet: nothing tells an agent that its plan was approved but asking `plans_show`, and nothing here starts the
building that follows a yes.

## Nest without a build step

The repository runs TypeScript on Node with no build step, and Node does not run decorators. Nest's decorators are plain
functions, so the server calls them as functions on the classes it builds (`src/menu.ts`): `Post(route)(prototype,
name, descriptor)` is all `@Post(route)` does. Constructor injection names its tokens with `Inject`, since nothing
emits decorator metadata. So the server runs, in its container and out of it, from the same source as everything else.

## Files

| File | What it holds |
|---|---|
| `src/main.ts` | Starts the server: settings, database, picture folder, library, then listens |
| `src/app.ts` | The Nest application: its modules, the host and browser locks, JSON bodies, the guard, the serializer, the filter |
| `src/menu.ts` | How a file of the menu becomes a Nest module, with a route for each function |
| `src/caller.ts` | The "who's calling" guard: the one place logins will change (WO-17) |
| `src/answers.ts` | Keeps every answer in the menu's shape: bad arguments, unknown routes, failures |
| `src/refusal.ts` | A refusal and its HTTP status |
| `src/config.ts` | The settings, from the environment |
| `src/database.ts` | Postgres: queries, transactions, and the database's shape |
| `src/pictures.ts` | The picture store, and the folder that is it today |
| `src/rows.ts` | The database's rows as the menu's values |
| `src/stills.ts` | Stills: drawn one at a time, kept and answered again, a round's drawn after it is saved; an element in progress drawn and not kept; and the drawing page served at `/draw/` |
| `src/renderer.ts` | The still renderer as the server sees it: what it is asked and answers, and how it is called |
| `renderer/main.ts`, `renderer/browser.ts` | The still renderer, which runs on the Mac beside the container, and the headless shell it drives |
| `renderer/io.brgv.renderer.plist` | The renderer as a launchd agent, for when Bhargav wants it at login: nothing installs it |
| `src/modules/*.ts` | One Nest module for each file of the menu |
| `src/library/library.ts` | The library the server knows: `@brgv/motifs`' |
| `scripts/compose.ts` | Runs docker compose with `.env`, and says whether `tailscale serve` forwards to the server |
| `scripts/tailscale.ts` | Reads the Mac mini's ts.net name and the serve setting; changes nothing |
| `scripts/env.ts` | Makes `.env` with a new password, never over one that exists |
| `compose.yaml`, `Dockerfile`, `Dockerfile.dockerignore` | The two containers, their volumes and networks, and the server's image |
| `test/` | The tests, and `run.ts`, which starts their Postgres |
