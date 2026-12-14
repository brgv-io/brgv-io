/* What a round saved in the lab carries besides its record (W-029, W-032): a still of the world from straight above,
   drawn here, and the Check numbers this device measured with it. Both come from one drawing of the whole record, by
   `@brgv/world/draw` as everywhere, on a stage of its own off the screen, so the frame Bhargav is looking at never
   moves. That stage is as large as the frame, so drawing it costs what drawing the frame does: the record is drawn
   again and again for half a second, and the frames a second it held, its triangles and the device's name are the
   Check numbers. The last of those frames is the still.
   The stage is opened on the first save and closed a while after the last, so it holds no memory while no one saves. */
import { isTauri } from '@tauri-apps/api/core'
import { PICTURE_TYPES, type Picture, type PictureType } from '@brgv/api/pictures'
import type { Check } from '@brgv/api/rounds'
import { openStage, type Stage } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import type { WorldRecord } from '@brgv/world'
import { drawWorld, type DrawnWorld } from '@brgv/world/draw'
import { LIBRARY } from '../library/index.ts'
import { deviceName } from './device.ts'

/** The still as it is sent: its size in pixels, and its kind. JPEG, which every engine the lab runs in can write. */
const STILL = { width: 800, height: 500, type: 'image/jpeg', quality: 0.85 } as const
/** The drawing's shape, which the still keeps. */
const ASPECT = STILL.width / STILL.height
/** Frames drawn before measuring, while the drawing's shaders are made; then how many are measured, and for at most
 * how long, in ms. */
const MEASURE = { warm: 3, frames: 30, most: 2000 } as const
/** How long a still may take before the round is saved without one, in ms. The first takes longest: it loads three.js
 * and makes the drawing's shaders. */
const TOO_LONG = 15_000
/** How long the stage stays open after the last still, in ms. */
const KEPT_OPEN = 30_000
/** The frame's place on the page, to draw at its size. */
export const FRAME = 'data-lab-frame'

export interface Taken {
  readonly still?: Picture
  readonly check?: Check
  /** Why there is no still or no numbers, when there are none. */
  readonly problems: readonly string[]
}

interface Open {
  readonly box: HTMLDivElement
  readonly canvas: HTMLCanvasElement
  readonly stage: Stage
  world: DrawnWorld | null
}

let open: Promise<Open> | null = null
let closing: ReturnType<typeof setTimeout> | undefined
/** One still at a time. */
let queue: Promise<unknown> = Promise.resolve()

const frame = () => new Promise<number>(done => requestAnimationFrame(done))

/** The size to draw at: the frame's area, in the still's shape. */
function sizeOf(): { width: number; height: number } {
  const box = document.querySelector(`[${FRAME}]`)?.getBoundingClientRect()
  const area = box && box.width > 0 && box.height > 0 ? box.width * box.height : 1280 * 800
  const width = Math.min(2400, Math.max(STILL.width / 2, Math.round(Math.sqrt(area * ASPECT))))
  return { width, height: Math.round(width / ASPECT) }
}

function openOnce(): Promise<Open> {
  open ??= (async () => {
    const box = document.createElement('div')
    box.setAttribute('aria-hidden', 'true')
    Object.assign(box.style, { position: 'fixed', left: '-100000px', top: '0', pointerEvents: 'none' })
    const canvas = document.createElement('canvas')
    Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' })
    box.append(canvas)
    document.body.append(box)
    try {
      const stage = await openStage(canvas, { background: colourOf('world-ground') })
      return { box, canvas, stage, world: null }
    } catch (error) {
      box.remove()
      open = null
      throw error
    }
  })()
  return open
}

function closeLater() {
  clearTimeout(closing)
  closing = setTimeout(() => {
    const was = open
    open = null
    queue = queue.then(() => was?.then(({ box, stage, world }) => {
      world?.dispose()
      stage.close()
      box.remove()
    })).catch(() => undefined)
  }, KEPT_OPEN)
}

const base64Of = (blob: Blob) => new Promise<string>((done, failed) => {
  const reader = new FileReader()
  reader.onload = () => done(String(reader.result).replace(/^data:[^,]*,/, ''))
  reader.onerror = () => failed(reader.error)
  reader.readAsDataURL(blob)
})

async function take(record: WorldRecord): Promise<Taken> {
  const at = await openOnce()
  const size = sizeOf()
  Object.assign(at.box.style, { width: `${size.width}px`, height: `${size.height}px` })
  // The stage reads its new size on the next frame.
  await frame()
  if (!at.world) {
    const drew = await drawWorld(at.stage, record, LIBRARY, { colourOf, seen: 'above' })
    if (!drew.ok) return { problems: drew.problems }
    at.world = drew.world
  } else {
    const checked = await at.world.update(record, { seen: 'above' })
    if (!checked.ok) return { problems: checked.problems }
  }
  at.world.look('above')

  for (let i = 0; i < MEASURE.warm; i++) {
    at.stage.render()
    await frame()
  }
  // Each frame the stage draws the record whole, then this counts it, in the same frame. The last one drawn is the
  // still: it is copied in that same frame, while the canvas still holds it.
  const times: number[] = []
  const began = performance.now()
  let copy: HTMLCanvasElement | null = null
  while (times.length < MEASURE.frames && performance.now() - began < MEASURE.most) {
    at.stage.render()
    times.push(await frame())
    if (times.length === MEASURE.frames || performance.now() - began >= MEASURE.most) {
      copy = document.createElement('canvas')
      Object.assign(copy, { width: STILL.width, height: STILL.height })
      copy.getContext('2d')?.drawImage(at.canvas, 0, 0, STILL.width, STILL.height)
    }
  }
  const seconds = (times.at(-1)! - times[0]!) / 1000
  const check: Check | undefined = times.length > 1 && seconds > 0
    ? { fps: Math.round(((times.length - 1) / seconds) * 10) / 10, triangles: at.world.triangles, device: deviceName({ agent: navigator.userAgent, app: isTauri(), touches: navigator.maxTouchPoints ?? 0 }) }
    : undefined

  // A copy that came out empty means this engine would not hand over what the stage drew.
  const pixels = copy?.getContext('2d')?.getImageData(0, 0, STILL.width, STILL.height).data
  const drawn = !!pixels && pixels.some((value, i) => i % 4 === 3 && value > 0)
  if (!copy || !drawn) return { ...(check ? { check } : {}), problems: ["This device would not hand over the picture it drew, so the round has no still."] }
  const blob = await new Promise<Blob | null>(done => copy.toBlob(done, STILL.type, STILL.quality))
  if (!blob || !(blob.type in PICTURE_TYPES)) return { ...(check ? { check } : {}), problems: ["The still could not be written as a picture, so the round has no still."] }
  return { still: { type: blob.type as PictureType, data: await base64Of(blob) }, ...(check ? { check } : {}), problems: [] }
}

/** Draws the record from straight above, measures it, and answers with the still and the Check numbers. It never
 * throws: what could not be had is left out, and `problems` says why. */
export function takeStill(record: WorldRecord): Promise<Taken> {
  clearTimeout(closing)
  const taking = queue.then(() => take(record)).catch((error: unknown): Taken => {
    console.error(error)
    return { problems: ['3D could not draw here, so the round has no still.'] }
  })
  // The next still waits for this one to finish, even when the round has gone without it.
  queue = taking.then(closeLater)
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<Taken>(answer => {
    timer = setTimeout(() => answer({ problems: ['The still took too long to draw, so the round has no still. A page out of sight draws nothing.'] }), TOO_LONG)
  })
  return Promise.race([taking, late]).finally(() => clearTimeout(timer))
}
