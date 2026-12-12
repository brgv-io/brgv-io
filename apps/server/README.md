# server

brgv.io's server: it carries out the menu in @brgv/api, keeps worlds, rounds and versions in Postgres and pictures in a folder, and answers only on the Mac mini and on Tailscale.

Role: `app`: agents change it freely. What it offers is the menu, `@brgv/api`, which is Bhargav's. What the roles mean:
the root README.

## What it is

The World Building Lab, `brgv world` and, later, MCP all call this server, and only this server touches the database
(W-009). It runs on the Mac mini, in its own container beside its own Postgres (W-024). There are no logins yet: the
network is the lock, and every caller names itself (W-031).

It is a NestJS app (W-027), one Nest module for each file of the menu: `worlds`, `references`, `rounds`, `versions`,
`library`, `stills`, `pictures` and `status`. Each function's route, its arguments and its answer come from the menu
itself, so they cannot drift from it: arguments are held to the function's Zod schema by nestjs-zod's validation
pipe, and answers by its serializer, refusals included.

## Start it

On the Mac mini, from the repository's top, with OrbStack and Tailscale running:

```sh
pnpm --filter server up       # build, start both containers, and wait until they are healthy
pnpm --filter server down     # stop and remove the containers; the data stays in its volumes
pnpm --filter server compose logs -f server   # anything else docker compose takes: ps, logs, restart
```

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
| 422 | The record fails `@brgv/world`'s check, or is not the world's own |
| 501 | `world_still`: the renderer is a later piece of work |
| 503 | The database cannot be reached |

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

Not yet: `world_still` refuses plainly until the renderer exists (a later piece of work), and `status_show` says that no
backup and no restore test has run.

## Where its data lives

| What | Where |
|---|---|
| Worlds, their Briefs, rounds with their records, versions | Postgres 18, in the container `brgv-postgres`, on the named volume `brgv-database` |
| Pictures: references and stills, named by the SHA-256 of their bytes | The named volume `brgv-pictures`, at `/var/lib/brgv/pictures` in `brgv-server` |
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
  reach the internet and the Mac's own ports (`host.docker.internal`), though it never calls out.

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
`BRGV_ORIGINS` change the rest; `src/config.ts` says each one.

## Tests

`pnpm --filter server test` starts a throwaway Postgres in Docker (`brgv-server-test-…`, on a free port of localhost,
its data in memory), runs the tests, and removes it. Each test file gets its own database and picture folder. Given
`BRGV_TEST_DATABASE_URL`, a Postgres a test may make databases on, it uses that instead.

They call the server over HTTP as a client would, and hold every answer to its function's own answer schema. They
cover every function on the menu and each of its refusals: a record that fails the check, a repeated round save and
another round under a taken id, a stale Brief, a caller who may not call, and the rest; and that the database refuses
a delete or a change to a round.

## The library

`src/library/library.ts` is the one place the server takes element versions from: `@brgv/motifs`' library, Dunes v1
and Sky v1. Reading it loads no drawing code, so the server never loads three.js or React; a version's drawing is
loaded only when it is drawn, which the server never does. Through the drawing's types, the server's typecheck reads
`@brgv/loom`'s stage, which is written for a browser, so the server's `tsconfig.json` has `DOM` in its `lib`.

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
| `src/modules/*.ts` | One Nest module for each file of the menu |
| `src/library/library.ts` | The library the server knows: `@brgv/motifs`' |
| `scripts/compose.ts` | Runs docker compose with `.env`, and says whether `tailscale serve` forwards to the server |
| `scripts/tailscale.ts` | Reads the Mac mini's ts.net name and the serve setting; changes nothing |
| `scripts/env.ts` | Makes `.env` with a new password, never over one that exists |
| `compose.yaml`, `Dockerfile`, `Dockerfile.dockerignore` | The two containers, their volumes and networks, and the server's image |
| `test/` | The tests, and `run.ts`, which starts their Postgres |
