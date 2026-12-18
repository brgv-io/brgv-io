/* The bare drawing page (W-029). brgv.io's still renderer opens it in the headless shell on the Mac mini's GPU, hands
   it a record and a view through `window.brgvDraw`, and takes a picture of it. It draws with `@brgv/world/draw` and
   motifs' library, the code the lab and brgv.io draw with, so a still shows what they show. It has no controls. When
   it has drawn, it says so with its numbers: the triangles, how long the land took to build, and how long a frame
   takes to draw here.

   It also draws an element in progress (W-036), alone, from the code an agent sent, a value for each control and
   the family to dress it in (W-039): as the element's page in the lab first shows it, from the front left and above. That is how an agent sees what it
   built. It answers with what was said on the console while it drew, since code can draw and still be wrong. */
import { FIELD_OF_VIEW, LIGHT, THREE_QUARTER, dress, familyLook, light, openStage, type Stage } from '@brgv/loom'
import { LIBRARY } from '@brgv/motifs'
import { ElementLook, ElementValues, SAID_LINE_MOST, SAID_MOST } from '@brgv/api/elements'
import { Numbers, View } from '@brgv/api/stills'
import { colourOf } from '@brgv/thread'
import { WorldRecord, sentencesOf } from '@brgv/world'
import { drawWorld, type DrawnWorld } from '@brgv/world/draw'
import { z } from 'zod'
import { boundsOf, viewOf } from '../src/frame/bounds.ts'
import { held, load, trianglesOf, type Draw } from '../src/kit/code.ts'

/** An element in progress to draw: its code, one JavaScript module as text, a value for each of its controls, and the
 * family it is drawn in. */
const AskedElement = z.strictObject({ code: z.string().min(1), values: ElementValues, look: ElementLook })
type AskedElement = z.infer<typeof AskedElement>

/** What the renderer hands the page: a record, in today's format, and from where to see it; or an element in
 * progress. */
export const Asked = z.union([z.strictObject({ record: WorldRecord, view: View }), z.strictObject({ element: AskedElement })], { error: 'must be a record and a view, or an element.' })

/** What the page answers once it has drawn: its numbers and which GPU interface drew, with what was said while an
 * element was drawn; or why it could not draw. */
export type Drawn =
  | { readonly ok: true; readonly numbers: Numbers; readonly backend: Stage['backend']; readonly said?: readonly string[] }
  | { readonly ok: false; readonly problems: readonly string[] }

/** How many frames are drawn back to back to time one, after how many drawn to warm up. */
const FRAMES = 30
const WARM = 3

declare global {
  interface Window {
    brgvDraw?: (asked: unknown) => Promise<Drawn>
  }
}

const say = (state: 'opening' | 'ready' | 'drawing' | 'drawn' | 'failed') => void (document.documentElement.dataset.state = state)
const frames = (n: number) => new Promise<void>(done => {
  const next = (left: number) => (left ? requestAnimationFrame(() => next(left - 1)) : done())
  next(n)
})

say('opening')
const canvas = document.getElementById('stage') as HTMLCanvasElement
const opened: Promise<Stage | string> = openStage(canvas, { background: colourOf('world-ground') }).then(
  stage => (say('ready'), stage),
  (error: unknown) => (say('failed'), `3D can't run here: ${(error as Error).message}`),
)

/** How long one frame takes to draw, in milliseconds: frames drawn back to back, timed until the GPU has done them,
 * as `@brgv/world`'s same-picture check times them. It times the scene as three.js draws it, without loom's glow
 * pass, which the stage keeps to itself. */
async function frameTime(stage: Stage): Promise<number> {
  const backend = stage.renderer.backend as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } }; gl?: WebGL2RenderingContext }
  const finish = async () => {
    if (backend.device) await backend.device.queue.onSubmittedWorkDone()
    else backend.gl?.readPixels(0, 0, 1, 1, backend.gl.RGBA, backend.gl.UNSIGNED_BYTE, new Uint8Array(4))
  }
  // The first frames build the shaders and upload the land: they are drawn, and waited for, before the timing.
  await stage.renderer.compileAsync(stage.scene, stage.camera)
  for (let i = 0; i < WARM; i++) {
    stage.renderer.render(stage.scene, stage.camera)
    await finish()
  }
  const from = performance.now()
  for (let i = 0; i < FRAMES; i++) stage.renderer.render(stage.scene, stage.camera)
  await finish()
  return (performance.now() - from) / FRAMES
}

/** Frees what the last drawing left in the scene. */
let clear: (() => void) | null = null
let queue: Promise<unknown> = Promise.resolve()

const round = (ms: number) => Math.round(ms * 100) / 100
const why = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** The picture as loom draws it, glow included, on the canvas before the page says it has drawn. */
async function settle(stage: Stage) {
  stage.render()
  await frames(2)
  await new Promise(done => setTimeout(done, 100))
}

async function drawRecord(stage: Stage, record: WorldRecord, view: View): Promise<Drawn> {
  const drew = await drawWorld(stage, record, LIBRARY, view.kind === 'top' ? { colourOf, seen: 'above' } : { colourOf, shown: { at: view.at, stage: view.stage } })
  if (!drew.ok) return { ok: false, problems: drew.problems }
  const world: DrawnWorld = drew.world
  clear = () => world.dispose()
  const frameMs = await frameTime(stage)
  await settle(stage)
  return { ok: true, numbers: { triangles: world.triangles, buildMs: round(world.buildMs), frameMs: round(frameMs) }, backend: stage.backend }
}

/** Notes what is said while an element is drawn, errors and warnings, and what fails unheard, until the function it
 * returns is called. three.js says what it cannot do on the console, and draws on. */
function listen(said: string[]): () => void {
  const was = { error: console.error, warn: console.warn }
  const words = (word: unknown) => {
    if (word instanceof Error) return word.message
    if (typeof word === 'string') return word
    try {
      return JSON.stringify(word) ?? String(word)
    } catch {
      return String(word)
    }
  }
  const note = (kind: 'error' | 'warning', given: readonly unknown[]) => void (said.length < SAID_MOST && said.push(`${kind}: ${given.map(words).join(' ')}`.slice(0, SAID_LINE_MOST)))
  console.error = (...given: unknown[]) => (note('error', given), was.error(...given))
  console.warn = (...given: unknown[]) => (note('warning', given), was.warn(...given))
  const failed = (event: ErrorEvent) => note('error', [event.error ?? event.message])
  const refused = (event: PromiseRejectionEvent) => note('error', [event.reason])
  addEventListener('error', failed)
  addEventListener('unhandledrejection', refused)
  return () => {
    Object.assign(console, was)
    removeEventListener('error', failed)
    removeEventListener('unhandledrejection', refused)
  }
}

/** An element in progress, alone: lit and looked at as its page in the lab does, from the front left and above, with
 * the camera standing where all of it is seen. Code that cannot be loaded or drawn is the answer's problem, with
 * what was said. */
async function drawElement(stage: Stage, { code, values, look: asked }: AskedElement): Promise<Drawn> {
  const said: string[] = []
  const quiet = listen(said)
  const no = (problem: string): Drawn => ({ ok: false, problems: [problem, ...said.map(line => `Said while it drew: ${line}`)] })
  try {
    const taken = familyLook(asked)
    if (!taken.ok) return { ok: false, problems: taken.problems }
    let draw: Draw
    try {
      draw = await load(code)
    } catch (error) {
      return no(`The element's code could not be loaded: ${why(error)}`)
    }
    const from = performance.now()
    let made
    try {
      made = held(draw(stage, values, colourOf))
    } catch (error) {
      return no(`The element's draw failed: ${why(error)}`)
    }
    const buildMs = performance.now() - from
    // The element is measured as it was drawn, then dressed.
    const [triangles, view] = [trianglesOf(made.object), viewOf(boundsOf(stage, made), FIELD_OF_VIEW, THREE_QUARTER)]
    const removeLight = light(stage, 1, LIGHT.bounce)
    stage.scene.add(made.object)
    const dressed = dress(stage, made.object, taken.look, colourOf)
    clear = () => {
      removeLight()
      dressed.undress()
      made.dispose()
      made.object.removeFromParent()
    }
    stage.look(view.from, view.at)
    let frameMs: number
    try {
      frameMs = await frameTime(stage)
      await settle(stage)
    } catch (error) {
      return no(`The element was made, and could not be drawn: ${why(error)}`)
    }
    return { ok: true, numbers: { triangles, buildMs: round(buildMs), frameMs: round(frameMs) }, backend: stage.backend, said }
  } finally {
    quiet()
  }
}

async function draw(given: unknown): Promise<Drawn> {
  const asked = Asked.safeParse(given)
  if (!asked.success) return { ok: false, problems: sentencesOf(asked.error, given, { whole: 'What the page was handed', part: path => `The page's "${path}"`, unknown: path => `The page takes no "${path}".` }) }
  const stage = await opened
  if (typeof stage === 'string') return { ok: false, problems: [stage] }
  say('drawing')
  clear?.()
  clear = null
  const drawn = 'element' in asked.data ? await drawElement(stage, asked.data.element) : await drawRecord(stage, asked.data.record, asked.data.view)
  // A record or an element that could not be drawn leaves the page ready for the next: only 3D that cannot start
  // says failed.
  say(drawn.ok ? 'drawn' : 'ready')
  return drawn
}

/** One drawing at a time, in the order they were asked for. */
window.brgvDraw = asked => {
  const done = queue.then(() => draw(asked))
  queue = done.catch(() => undefined)
  return done
}
