# @brgv/api

The menu of brgv.io’s server: every function it offers, with its arguments and its answer as Zod schemas, whether it is safe to repeat, what it writes, and who may call it.

Role: `design-system`: agents build with it, and a change to it is a proposal Bhargav merges. What the roles mean: the root README.

## What it is

brgv.io's server keeps the World Building Lab's worlds, rounds and pictures. This package says what the server
offers, and nothing about how. The server carries the functions out. The lab, `brgv world` and, later, MCP are made
from this same list, so they never drift apart.

It is a package of its own so that the lab and `brgv` can know what to call without importing a server. It needs only
Zod and `@brgv/world`. Nothing in it reads a file or opens a connection, so it runs in a browser as well as in Node.

How the server works is an app, which agents change freely. What it offers is this menu: adding a function, or
letting an agent call one, is Bhargav's decision.

## A function

Each function is one value (`Fn` in `src/function.ts`):

| It says | How |
|---|---|
| Its name | `name`: two words joined by `_`, such as `rounds_save` |
| Its module | `module`: the server module that carries it out, and the file here it is in |
| What it does | `description`, with every rule a caller can run into |
| Its arguments | `args`, one strict Zod object: an argument it does not know is refused |
| Its answer | `answer`: what it gives when it worked, or a refusal |
| Whether it is safe to repeat | `safeToRepeat`, and `repeat`, the reason |
| What it writes | `writes`: `worlds`, `rounds` or `versions` in the database, or `pictures`, the picture folder |
| Who may call it | `callers`: `owner`, or `owner` and `agent` |

Every answer has `ok`. A refusal is `{ "ok": false, "problems": ["<sentence>", …] }`, as `brgv` answers.

One file per server module, each exported by name:

```ts
import { save, Round } from '@brgv/api/rounds'
import { FUNCTIONS, menu, callerProblems, parseArgs } from '@brgv/api'
```

## The functions

| Function | What it does | Who | Writes | Safe to repeat |
|---|---|---|---|---|
| `worlds_list` | The worlds that are not archived, as the Gallery shows them | owner, agent | nothing | yes: it only reads |
| `worlds_show` | One world, with its whole Brief | owner, agent | nothing | yes: it only reads |
| `worlds_create` | Makes a world from its Brief's name and description, by Bhargav when "Next: Terrain" is pressed, or by an agent (W-049) | owner, agent | worlds | yes: the same again, while the world is as it was made, answers with that world |
| `worlds_brief` | Changes a world's name and description, saying which Brief it started from | owner | worlds | yes: a change the Brief already says changes nothing |
| `worlds_archive` | Archives a world: hidden from the list, and kept | owner | worlds | yes: archiving an archived world changes nothing |
| `references_add` | Adds a reference picture to a Brief | owner | worlds, pictures | yes: a picture is named from its bytes, so the same one again changes nothing |
| `references_remove` | Takes a reference picture out of a Brief. Its file stays | owner | worlds | yes: taking out one that is not there changes nothing |
| `rounds_list` | A world's rounds, newest first, without their records | owner, agent | nothing | yes: it only reads |
| `rounds_show` | One round whole, with its record in today's format | owner, agent | nothing | yes: it only reads |
| `rounds_save` | Saves a round under an id the caller chose, once its record passes the check | owner, agent | rounds, pictures | yes: the same id again answers with the round saved the first time |
| `rounds_rename` | Gives a round a new name, the one thing in it that can change | owner | rounds | yes: the same name again changes nothing |
| `versions_make` | Makes the next world version from a round: "Make this vN" | owner | versions | yes: the caller says the number, so the same again answers with that version |
| `versions_list` | A world's versions, each with the round it came from and where it stands on its way to git | owner, agent | nothing | yes: it only reads |
| `versions_shipping` | Says where a version's pull request stands: shipping, shipped, or not shipped | owner, agent | versions | yes: the same state and link again change nothing |
| `library_list` | The element versions this server knows, with their stages and settings | owner, agent | nothing | yes: it only reads |
| `elements_register` | Registers an element to build, with its name and one line; it starts in progress | owner, agent | elements | yes: the same name and line again answer with the element as it is |
| `elements_list` | The elements in progress, the one registered first first | owner, agent | nothing | yes: it only reads |
| `elements_push` | Sends an element in progress its code and controls, whole; only the latest is kept | owner, agent | elements | yes: the same code and controls again change nothing |
| `elements_show` | One element in progress, with the latest code and controls sent for it | owner, agent | nothing | yes: it only reads |
| `elements_still` | Draws an element in progress from its latest code, at its controls' values or given ones, in the family it starts in or a given look, or as one of its saved versions, and answers with the picture, its numbers and the errors and warnings said while it drew | owner, agent | nothing | yes: it only reads, and keeps nothing |
| `elements_save` | Saves an element, of the kit or in progress, at one set of control values and in one look, under a name: a saved version | owner | elements | yes: the same name again saves over the saved version with that name |
| `elements_saved` | An element's saved versions, the one saved first first | owner, agent | nothing | yes: it only reads |
| `elements_unsave` | Puts one of an element's saved versions away; nothing is deleted | owner | elements | yes: one already put away stays put away |
| `elements_approve` | Approves a build of an element in progress, by its number: that build's code and controls are kept as the made element (W-047) | owner | elements | yes: approving the build already made changes nothing |
| `elements_made` | The made elements, each with the build approved, who approved it and when | owner, agent | nothing | yes: it only reads |
| `elements_approved` | One made element whole: the approved build's code and controls, whatever was sent since | owner, agent | nothing | yes: it only reads |
| `plans_register` | Registers a plan for a world: what Bhargav said, the floor in tiles, the elements, where they stand, and what was assumed; it waits for his yes | owner, agent | plans | yes: the same plan again, while it is the world's latest, registers nothing |
| `plans_show` | A world's plan: the latest registered, waiting for his yes or approved; null before any | owner, agent | nothing | yes: it only reads |
| `plans_approve` | Approves a world's plan, by its number: his yes, and nothing else | owner | plans | yes: approving an approved plan changes nothing |
| `world_still` | Draws a round or a bare record, from the top or one element at one stage, and answers with the picture and its numbers | owner, agent | pictures | yes: the same record and view give the same picture, which is kept |
| `pictures_show` | One stored picture's bytes, by its name | owner, agent | nothing | yes: it only reads |
| `status_show` | That the server is up, and how its last backup and restore test went | owner, agent | nothing | yes: it only reads |

Nothing on the menu deletes. A world is archived, a reference leaves its Brief, and rounds and versions stay.

## Who is calling

There are no logins yet. The server answers only on the Mac mini itself and on Bhargav's Tailscale network, so the
network is the lock. Every call says who is calling with a label, in the `x-brgv-caller` header. The label is a name,
not a proof. A round's "who saved it" is the label, as given.

- **`Bhargav`** is the owner: the lab sends it. The owner may call everything.
- **Any other label** is an agent's own name, such as `Claude Code`. An agent may read, ask for stills, make a world,
  save a round, say where a version's pull request stands, register and build an element in progress, and register a
  plan. Changing a Brief, archiving, renaming a round, making a version and approving are the owner's.

`callerProblems(fn, label)` gives the sentence for a call that may not be made. The server asks it in one place, its
"who's calling" step, which is the one place logins will change later.

## How a function is called

`POST` the function's route with the arguments as one JSON object. The route is the name with `/` for `_`:
`rounds_save` is `POST /rounds/save`, and `world_still` is `POST /world/still`. The answer is JSON.
`parseArgs(fn, given)` holds arguments to the schema and says what is wrong in the menu's own sentences.

## Pictures

A picture's bytes travel inside the JSON, as base64, with its kind (`Picture` in `src/pictures.ts`): PNG, JPEG or
WebP, at most 12 MB. They go in when a reference is added, or a round is saved with its still. They come out when a
still is drawn, or from `pictures_show`.

Everywhere else a stored picture is named, not sent. The server names a picture from its own bytes: their SHA-256 in
hex, then `.png`, `.jpg` or `.webp`. So the same picture always has the same name, a picture never changes under its
name, and sending one twice stores it once. A Brief lists its references by name, and a round its still.

## The Brief, from two devices

A Brief is saved straight to the server, apart from rounds. The server counts its savings: `revision` is 1 when the
world is made, and one more with every change to its name, its description or its pictures. `worlds_brief` says the
revision it started from. If the Brief has been saved since, the change is refused, and the refusal carries the
newer Brief, so nothing is overwritten unseen. Adding or removing a picture overwrites nothing, so it does not say
where it started from.

## The menu as JSON

`menu()` gives the whole menu as plain JSON, for the server to serve and for Hyperbase's gate to load, the way
`brgv capabilities --json` gives the command's declaration. For each function: its name, module and route, its
description, its arguments and its answer as JSON Schema, whether it is safe to repeat and why, what it writes, who
may call it, and `level`, an agent's permission in the garden's words: `allowed`, or `not possible`.

The JSON Schema says what the Zod says, with one exception: `worlds_create` also refuses a name with no letter or
digit in it, because no id can be made from it. The server holds that rule itself.

## Files

| File | What it holds |
|---|---|
| `src/function.ts` | What a function says about itself, a refusal, the callers and the label, and what may be written |
| `src/worlds.ts` | Worlds and their Briefs: list, show, create, change the Brief, archive |
| `src/references.ts` | A Brief's reference pictures: add, remove |
| `src/rounds.ts` | Rounds: list, show, save, rename |
| `src/versions.ts` | World versions: make, list, and where one stands on its way to git |
| `src/library.ts` | The element versions the server knows |
| `src/elements.ts` | Elements in progress: register, list, send code and controls, show, a still of what the code draws, and the look it is drawn in |
| `src/plans.ts` | A world's plan: register, show, approve; and what is wrong with a plan beyond its shape |
| `src/stills.ts` | `world_still`: a picture of a world, and its numbers |
| `src/pictures.ts` | A picture as it travels, and reading a stored one |
| `src/status.ts` | Whether the server is well |
| `src/index.ts` | Every function in one list, and the menu as JSON |

## Tests

`pnpm --filter @brgv/api test`. They hold, for every function: arguments and an answer that fit and arguments that
do not, whether it is safe to repeat, what it writes, and who may call it. They read the menu's JSON Schema back and
check it takes and refuses the same. Every sample in them is made up.
