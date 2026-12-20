---
name: brgv-element
description: How to build or change a 3D element for brgv.io's world lab (the kit of tiles, elements and platforms shown in the control center) the way Bhargav wants it. Covers the `brgv element register / push / still` loop against brgv.io's server, the kit's sizes, the family looks (grainy storybook first), the checks before calling a build done, and how he likes to work. Use it whenever someone asks for an element for the world lab or a world, such as "build a tree element", "make a bench for the kit", "change the grid floor", "the plan needs a lamp post", or names `.brgv/elements/`, `brgv element`, the element lab, the kit or a family look, even if the word "element" is not used.
---

# Building a brgv element

brgv.io's world lab builds worlds from a kit, the way Lego builds from blocks. An **element** is one thing in the kit, such
as a tree, a bench or a floor. An agent writes it as a small three.js file, sends it to brgv.io's server, and Bhargav
watches it take shape live on its page in the control center (the World Lab's Elements tab), with its controls beside it.
He then judges it by eye. Your job is to give him a shape that is right and to show him the proof.

If you are reading this file by its path, not because it was loaded as a skill, follow it all the same. Until it
is merged to `main`, a session only gets it as a skill when it starts inside the checkout that holds it.

Bhargav is the owner and the one who decides. Refer to him by name or as "they", and never guess his pronouns.

## Before you start

Read these, in this order. They hold the details, and this skill doesn't repeat them:

1. `packages/cli/README.md` › **Element commands** (and the settings table under **World commands**). This is the
   mechanics: what each command does, what the file exports, controls, stills and families.
2. `packages/loom/src/families.ts`: the five families and their controls. Read the comment at the top of
   `packages/loom/src/dress.ts` too. It explains how a family paints your meshes, so you know what your file controls
   and what it doesn't.
3. `packages/motifs/src/kit/kit.ts`: the kit's numbers (`UNIT`, `HEIGHT_STEP`) and the tile.
4. The world lab's decision log, which is private and outside the repo:
   `~/labs/brand design/platform/projects/brgv-io/world-lab/system/`. Read `README.md`'s table, then W-036 to W-044
   in `decisions/`, then `open.md` for what is still undecided. Its sibling `../decisions.md` §8 to §12 has his words.
5. **The look** below, and the pictures in `reference/` beside this file.

If a path here doesn't exist on this Mac, say so and ask. Don't work around it.

## The look

The style reaches you in three layers. Use them in this order.

**1. The style in code: rely on it.** Everything about the look that can be a setting lives in the families
(`packages/loom/src/families.ts`, `dress.ts`): grain, the ragged outline, painted light and shade, the shadow at the
foot, and the tints. Every element gets it for free, so your file gives only shape and each part's colour. Don't
re-make any of it by hand. If you find yourself wanting to, the style probably belongs in the code: note it in your
report for Bhargav, and don't change the code.

**2. The style in words: brgv's rules for a shape.**
- **Few, chunky forms.** An element is two to five simple masses that read from their outline alone, at a glance and
  from far away. A tree is a trunk and a crown. A house is a block, a roof and a chimney.
- **Soft and slightly irregular.** The masses are rounded and a little uneven, as if made by hand: lumps that overlap,
  sizes that vary a little, nothing perfectly symmetrical or machined. Irregular doesn't mean random each time: seed it.
- **Toy proportions.** Shapes are a little stubby and generous, rather than true to life. A detail that would be lost
  at the size of one tile is left out.
- **Detail in clusters, not fine parts.** Where a thing is busy in life, such as foliage, a cloud or a hedge, give it a
  cluster of overlapping rounded lumps around a solid core, so no gap shows through. Don't model leaves, bark, bricks,
  planks or text.
- **Matte, flat surfaces.** Each part is one colour. Texture comes from the family's grain, never from geometry or
  images. There is no gloss, metal, glass or realistic material.
- **Few colours.** One main colour with at most one accent, taken from the element palette (see **Colours** below).
- **Light is painted by the family**, from the upper left of the first view: warm where it is lit, cool in the shade,
  with a soft shadow at the foot. So shape the forms to catch it, with roundness on top and on the lit side, and don't
  add lights.
- **One subject with room around it.** Nothing goes around the element that it doesn't need: no props, ground clutter
  or backdrop.
- **Avoid:** realism, sharp boxy shapes for living things, many thin parts, outlines or edges built into the geometry,
  hand-made gradients, and anything copied from a picture.

**3. The picture to match: Bhargav's tree.** `reference/tree-<family>.jpg` shows the approved tree study (W-038), his
own work, in each family: `storybook`, `soft`, `soaked`, `lines` and `points`. Before you call a build done, put your
element's still next to `tree-storybook.jpg`. It should look as if it belongs on the same table: the same chunkiness,
roundness, level of detail and grain. The study paints itself with its own colours, while the kit's families tint from
the colours they are given, so match the character, not the exact hues. The study's code is in
`~/labs/brand design/platform/projects/brgv-io/world-lab/art-style-study/main.js`. It is y-up and in GLSL, so take its
forms, not its code. The tree's forms are `profile`, the clump loop and the core, at about lines 104 to 157: swap y and z.

**The inspirations are for what these rules don't cover.** Bhargav's style pictures are in
`~/labs/brand design/inspirations/` (private, other artists' work). You don't need them for an ordinary build. Open
them only when the element is something the rules above don't yet cover, such as a first water or a first building.
Then take the style, never a piece, and **propose a new rule for this skill** in your report, in brgv's own words,
rather than giving the one element a look of its own.

## The rules of the kit

These are agreed. Each one names the decision it comes from:

- **One unit is one metre.** A tile is 1 × 1 × 0.2 m (W-037).
- **Heights go up in steps of 0.2 m**, a tile's thickness, for everything in the kit (W-037).
- **An element covers at least one tile** (W-036).
- **Every element has the family controls** (W-039). Its look is a family chosen on its page, and its shape stays the
  same in every family. Grainy storybook is the family a page starts in, and the only look he has agreed (W-038). The
  other four are proposals waiting for his eye.
- **A world is built on a floor of X × Y tiles** (W-040). A world's plan lists the elements it needs, each with a
  footprint in whole tiles and a height in 0.2 m steps (`brgv world plan show <world>`). If you are building for an
  approved plan, take the element's id, name and size from it. To know whether there is one: if he named a world, run
  `pnpm brgv world plan show <world id>`. If he named none, ask which world it is for, or build it to one tile and say so.

These are **not** agreed. They are open questions in `open.md`, so don't settle them yourself:

- Whether a footprint must be whole tiles, and whether a part may reach outside its own cells (WO-20). Keep inside
  whole tiles and say that you did.
- What is behind an element, and the light on it (WO-22). Both are the page's, so leave them alone.
- Whether an element includes the tile it stands on, and what the tile looks like (W-038's "not decided"). If you leave
  the tile out, the still has no ground, so the family's shadow at the foot doesn't show. That is expected, not a
  fault. Compare against the reference for the element itself, not for the shadow.
- Any cost limit (WO-20). Report the numbers instead.

**Colours.** Elements take their colours from the element palette (W-045, W-046): thread's `element-*` roles in
`packages/thread/src/tokens.ts`, used through `colourOf`. There are ten, named by colour: `element-olive` (usually
leaves), `element-light-green` (grass), `element-brown` (trunks, wood), `element-sand` (paths), `element-cream`
(walls), `element-grey` (stone, metal), `element-teal` (water, glass), `element-sky-blue` (sky, ice), `element-orange`
(roofs, fruit) and `element-pink` (blossom). "Usually" is a hint, not a rule: any element may use any of them. Each part
gets one colour, and the family makes its shade and light, so never add lighter or darker versions. Don't invent a hex
colour, and don't use the brand's `tile-*` roles for an element: they are no longer the elements' palette.
`ELEMENT_COLOURS` in `tokens.ts` lists the ten for a colour pick. The element file may import types only, so write the
names you offer into the pick's `options` yourself, from that list.

**Check first that the server knows the palette.** The server and the still renderer only draw `element-*` colours once
they have been rebuilt from a `main` that has it. `git show origin/main:packages/thread/src/tokens.ts | grep element-olive`
tells you whether `main` has it. If it doesn't, or the server hasn't been rebuilt since it was merged, stop and tell
Bhargav. The rebuild is his call, and falling back to `tile-*` isn't the answer.

When one of these questions blocks you, ask him one plain question about it. If he isn't there, choose the smallest
answer and list it as **your** assumption in the report.

## The loop

Run every command from the top of a brgv-io checkout that is on `main` or later, because `element push` checks your
file against that checkout's own loom. `git fetch && git merge-base --is-ancestor origin/main HEAD` succeeds when it is.
Use a git worktree of your own, never one another session is working in. In a new checkout, run
`pnpm install --frozen-lockfile` once first. Node 22 runs the command as it is, so there is no build step.

1. **Register it, and only if he asked for this element.** Run
   `pnpm brgv element register "<Name>" "<one line>"`. Its card shows in his control center within seconds, and no
   command removes it. So never register anything as a test or a guess. The answer gives you the id, the page and the
   starter file, `.brgv/elements/<id>.ts`. Git ignores that file, so the copy in this checkout is the only one you can
   edit. Registering again with the same name and line is safe: do that to get the starter file into a new checkout.
   An element is "in progress" from now on. No state for "made" exists yet, and that decision is his.

2. **Write the shape.** The file exports `draw(scene, values, colourOf)` and `controls`, as the README says. What
   matters when you write it:
   - Build everything with `scene.three`. The file may import types only:
     `import type { ColourOf, Drawn, Scene3D } from '@brgv/loom'`. It is sent as one module, so any helper it needs
     goes inside the file.
   - z is up, units are metres, and the element stands on z = 0, centred on x = y = 0 (as the tile is).
   - **Keep it inside its footprint by construction**, for example by clamping how far each part reaches from the
     middle. Nothing in the still's answer reports the element's bounds, so you can't check this afterwards.
   - **Keep geometry light.** Round lumps look round enough under the rough edge at `IcosahedronGeometry(1, 3)`. The
     study's detail 5 costs millions of triangles over a crown of clumps. The tree took about 40,000 triangles in all.
   - **Give each part that should read as its own thing its own mesh, with its own colour**, for example
     `new THREE.MeshStandardNodeMaterial({ color: colourOf('element-olive') })`, from the palette in **Colours** above.
     The family paints every mesh from that mesh's
     own colour: the material's colour, its vertex colours or its instance colours. Lights you add and a material's
     roughness won't show. What a mesh gives off (`emissive`) is kept.
   - **Don't paint the look yourself.** Grain, the ragged outline, painted shade and the shadow on what lies below all
     come from the family, so the same shape works in every family. Your file gives only shape and colour.
   - Shape it by **The look** above. The rough edge frays only rounded outlines, and a straight edge stays straight.
     So round what should read as soft.
   - Anything random is **seeded**, so the element looks the same every time it is drawn.
   - For number types in shader code (TSL), `three/webgpu` can't be imported. Use
     `type Num = Scene3D['three']['TSL']['positionLocal']['x']`.
   - `dispose()` removes the object and frees every geometry and material you made.

3. **Give it controls that are real properties of the shape**, things he would want to try: height in 0.2 m steps,
   how many, how wide, which colour. Don't add controls for the look (the family has its own), the camera or
   speed. Each control's `says` is one plain sentence a person can read.

4. **Push it** with `pnpm brgv element push <id>`. TypeScript checks the file first and answers with the line of any
   mistake. Fix it and push again. `// @ts-expect-error` with a reason is only for cases where three.js's types are
   wrong.

5. **Look at it** with `pnpm brgv element still <id>`, then **open the PNG** from `.brgv/stills/` and read it as a
   picture. The answer also gives triangles, how long `draw` took and how long a frame takes, and any console errors
   and warnings. Treat a warning as a fault until you understand it. With `--json`, the answer is JSON too: the
   picture's path is under `file`, and the errors and warnings are under `said`.
   **The still fits the camera to the element**, so a 1.2 m tree and a 2.4 m tree come out the same size. Judge size
   by the numbers you set, and shape by the picture. Look at it again:
   - at the corners of the size controls together (all smallest, all largest, and each mixed), and with each colour
     option once, not every combination: `--json '{"element":"<id>","values":{...}}'`
   - in the other families, at least once before you report: `--json '{"element":"<id>","look":{"family":"soft"}}'`,
     and so on for `soaked`, `lines` and `points`. A shape that falls apart in one of them usually means two parts
     share one mesh.

6. **Repeat** until the still sits well beside `reference/tree-storybook.jpg` and holds at every value. Each push replaces the last one
   on the server.

If the server (`BRGV_SERVER`, `http://localhost:3300` on the Mac mini by default) or the still renderer (port 3301,
started by hand in the Rex tab "still renderer") doesn't answer, stop and tell him. Starting, restarting or rebuilding
either one is his call. Set `BRGV_CALLER` to your own name, never his, such as
`BRGV_CALLER="Claude Code (tree build)"`.

## Before you call it done

The still is the proof. A build that type-checks but that you haven't seen in a picture isn't done. Before you report:

- [ ] You opened the storybook still and it reads as the thing he asked for, from its outline alone.
- [ ] It stands on z = 0 inside its footprint, and its sizes are whole tiles and 0.2 m steps.
- [ ] Every control, at its ends, still gives a sound shape.
- [ ] All five families draw it, with no errors or warnings in the answer.
- [ ] Beside `reference/tree-storybook.jpg`, it reads as the same world, and it keeps to the rules in **The look**.
- [ ] Nothing in it copies a piece from the inspirations. Take the style only.

Then report briefly, in plain words: what you built, the still's path (send it to him if you can), the numbers
(triangles, draw and frame times), the controls, and a list of **your** assumptions, kept apart from anything he
decided, plus any style you think belongs in the code or in a new rule. Then stop and let him look. He decides what comes next.

## How he works

- **One piece at a time.** Build what was asked, show it, and wait. Don't stack proposals for him to approve, and don't
  plan pieces he hasn't brought up. If something is unclear, ask one plain question about this piece only.
- **Show, don't describe.** A picture of what is decided helps him more than a list of options.
- **Register only the elements he asked for.** Building an element never involves changing the server, the CLI or
  the lab. If the pipeline lacks something you need, say so, don't build around it, and keep the work on the server
  rather than on one Mac.
- **If you touch any brgv UI at all, use thread's components** (`@brgv/thread/ui/*`) and never build your own.
- **Long-running processes go in Rex tabs**, not background shell jobs.
- **Commit, push, open a PR or rebuild the server only when he says so.** The rebuild command is
  `pnpm --filter server run up`. A bare `up` is pnpm's update command and rewrites the lock file.
- **brgv-io is a public repository.** The inspirations and the design log stay outside it. Never copy a picture into
  the repo, describe someone else's piece in detail, or put a secret in a file you write.
