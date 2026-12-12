/* The bare drawing page (W-029). brgv.io's still renderer opens it in the headless shell on the Mac mini's GPU, hands
   it a record and a view through `window.brgvDraw`, and takes a picture of it. It draws with `@brgv/world/draw` and
   motifs' library, the code the lab and brgv.io draw with, so a still shows what they show. It has no controls. When
   it has drawn, it says so with its numbers: the triangles, how long the land took to build, and how long a frame
   takes to draw here. */
import { openStage, type Stage } from '@brgv/loom'
import { LIBRARY } from '@brgv/motifs'
import { Numbers, View } from '@brgv/api/stills'
import { colourOf } from '@brgv/thread'
import { WorldRecord, sentencesOf } from '@brgv/world'
import { drawWorld, type DrawnWorld } from '@brgv/world/draw'
import { z } from 'zod'

/** What the renderer hands the page: a record, in today's format, and from where to see it. */
export const Asked = z.strictObject({ record: WorldRecord, view: View })

/** What the page answers once it has drawn: its numbers and which GPU interface drew, or why it could not draw. */
export type Drawn =
  | { readonly ok: true; readonly numbers: Numbers; readonly backend: Stage['backend'] }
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

let world: DrawnWorld | null = null
let queue: Promise<unknown> = Promise.resolve()

async function draw(given: unknown): Promise<Drawn> {
  const asked = Asked.safeParse(given)
  if (!asked.success) return { ok: false, problems: sentencesOf(asked.error, given, { whole: 'What the page was handed', part: path => `The page's "${path}"`, unknown: path => `The page takes no "${path}".` }) }
  const stage = await opened
  if (typeof stage === 'string') return { ok: false, problems: [stage] }
  say('drawing')
  world?.dispose()
  world = null
  const { record, view } = asked.data
  const drew = await drawWorld(stage, record, LIBRARY, view.kind === 'top' ? { colourOf, seen: 'above' } : { colourOf, shown: { at: view.at, stage: view.stage } })
  if (!drew.ok) {
    say('ready')
    return { ok: false, problems: drew.problems }
  }
  world = drew.world
  const frameMs = await frameTime(stage)
  // The picture as loom draws it, glow included, on the canvas before the page says it has drawn.
  stage.render()
  await frames(2)
  await new Promise(done => setTimeout(done, 100))
  say('drawn')
  const round = (ms: number) => Math.round(ms * 100) / 100
  return { ok: true, numbers: { triangles: world.triangles, buildMs: round(world.buildMs), frameMs: round(frameMs) }, backend: stage.backend }
}

/** One drawing at a time, in the order they were asked for. */
window.brgvDraw = asked => {
  const done = queue.then(() => draw(asked))
  queue = done.catch(() => undefined)
  return done
}
