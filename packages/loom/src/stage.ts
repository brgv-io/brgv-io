import type { PerspectiveCamera, WebGPURenderer } from 'three/webgpu'
import type { Scene3D, Xyz } from './space.ts'

/** The most canvas pixels drawn for each CSS pixel. A screen with 2 has nearly twice the pixels to fill at 2 as at
 * 1.5, and the world, soft with glow and smoothed after it is drawn, looks little sharper for them. */
export const MAX_PIXEL_RATIO = 1.5

/** The camera's field of view across the narrower side of the canvas, in degrees. */
export const FIELD_OF_VIEW = 50

/** How what glows spills light past its edge (bloom). Only what a material emits blooms, so a glowing border shines
 * into the dark round it while every unlit face stays sharp: the scene is drawn once into the picture and, beside it,
 * only what it emits; that is blurred `radius` wide (0 to 1) and added back `strength` times over. Provisional. */
export const BLOOM = { strength: 1.2, radius: 0.45 } as const

/** The drawing buffer for a canvas of this CSS size. At least 1 × 1, since a canvas before layout measures 0. */
export function canvasSize(width: number, height: number, devicePixelRatio: number): { width: number; height: number; pixelRatio: number } {
  const pixelRatio = Math.min(Math.max(devicePixelRatio || 1, 1), MAX_PIXEL_RATIO)
  return { width: Math.max(1, Math.floor(width * pixelRatio)), height: Math.max(1, Math.floor(height * pixelRatio)), pixelRatio }
}

/** three.js sets the vertical field of view; on a portrait canvas it has to widen to keep `FIELD_OF_VIEW` across. */
export function verticalFov(aspect: number): number {
  if (aspect >= 1) return FIELD_OF_VIEW
  const half = (FIELD_OF_VIEW / 2) * (Math.PI / 180)
  return 2 * Math.atan(Math.tan(half) / aspect) * (180 / Math.PI)
}

/* How a view in a frame is moved (`Stage.control`), the way 3D tools move theirs: three's OrbitControls on the stage's
   camera. Held and
   dragged, the camera turns round what it looks at; the wheel or a pinch goes nearer or further; dragged with the
   right button, or with Shift, Ctrl or ⌘ held, or with two fingers, it slides sideways. One finger turns it. It eases
   to a stop (damping). A double click, a double tap or Home takes it back, eased; the arrow keys turn it. What it may
   do is the view's `Room`: how near and how far, how high and how low, how far it may slide, and the ground it stays
   over. Scrolling outside the view scrolls the page: only the element given listens. */
/** Where the camera stands and what it looks at. */
export interface View {
  readonly from: Xyz
  readonly at: Xyz
}

/** What a view's camera may do. Tilts are in radians above level (negative is under); distances in metres. */
export interface Room {
  /** How near it may go to what it looks at, and how far. */
  readonly nearest: number
  readonly furthest: number
  /** How far under level it may look from, and how far over. */
  readonly lowest: number
  readonly highest: number
  /** The box what it looks at may slide within. */
  readonly slide: { readonly min: Xyz; readonly max: Xyz }
  /** The least height the camera may stand at, where it is: it never goes under the ground. */
  readonly ground?: (x: number, y: number) => number
}

export interface ViewControls {
  /** A new starting view and room, gone to at once. */
  home(view: View, room: Room): void
  /** A new starting view and room for something drawn again: the camera keeps the side it is seen from and how near
   * it is and how far it was slid, as shares of the starting distance. `was` is where it stood, when something else
   * has moved the camera since. */
  refit(view: View, room: Room, was?: View): void
  /** Where the camera stands now, and what it looks at. */
  readonly now: View
  /** Back to the starting view, eased. */
  back(): void
  /** Turns round what it looks at, in radians: to the left, and up. */
  turn(left: number, up: number): void
  /** Whether it is anywhere but the starting view. */
  readonly moved: boolean
  /** Lets go of the element and the camera. */
  dispose(): void
}

type Three = typeof import('three/webgpu')
type Orbiting = typeof import('three/addons/controls/OrbitControls.js').OrbitControls

export interface Stage extends Scene3D {
  readonly backend: 'webgpu' | 'webgl'
  readonly renderer: WebGPURenderer
  readonly camera: PerspectiveCamera
  /** Places the camera at `from`, looking at `at`, with `up` (z by default) up. */
  look(from: Xyz, at: Xyz, up?: Xyz): void
  /** Where a point in the world lands on the canvas as the camera stands now, in CSS pixels from its top left, and how
   * far in front of the camera it is (`depth`, in metres); null when it is behind the camera. It is how a part of the
   * page is laid into the world (`cssOnto`). */
  onScreen(p: Xyz): { readonly x: number; readonly y: number; readonly depth: number } | null
  /** Moves the camera as 3D tools do, by pointer, wheel, touch and keys on `element`: from `view`, within `room`. Only
   * on a stage opened with `controls`. */
  control(element: HTMLElement, view: View, room: Room): ViewControls
  /** Renders on the next animation frame. The stage renders only on request and on resize. */
  render(): void
  close(): void
}

/** Opens a stage on a canvas. three.js is imported here, on demand, so pages do not load it up front. Uses WebGPU
 * where available and WebGL 2 otherwise; rejects if neither works. With `controls`, the stage can be moved by hand
 * (`control`); three's OrbitControls, which it uses, imports plain `three`, so a page that asks for them maps `three`
 * to `three/webgpu` (the lab's and the control center's Vite configs), or it loads three twice. */
export async function openStage(canvas: HTMLCanvasElement, options: { background: string; controls?: boolean }): Promise<Stage> {
  const [THREE, { bloom }, { smaa }, orbit] = await Promise.all([import('three/webgpu'), import('three/addons/tsl/display/BloomNode.js'), import('three/addons/tsl/display/SMAANode.js'), options.controls ? import('three/addons/controls/OrbitControls.js') : null])
  // Edges are smoothed once, on the finished picture (below), not by drawing the scene with several samples a pixel:
  // that is four samples of two float pictures, the scene and what it emits, for every pixel of the canvas.
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: false })
  await renderer.init()

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(options.background)
  const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.1, 4000)
  camera.up.set(0, 0, 1)

  // The picture, with only what glows blurred and added on top; then its edges smoothed (SMAA, which finds edges and
  // blends along them, so the sand's grains, a pixel each, stay sharp; FXAA is cheaper and smears them).
  const { pass, mrt, output, emissive } = THREE.TSL
  const scenePass = pass(scene, camera)
  scenePass.setMRT(mrt({ output, emissive }))
  const pipeline = new THREE.RenderPipeline(renderer)
  pipeline.outputNode = smaa(scenePass.getTextureNode('output').add(bloom(scenePass.getTextureNode('emissive'), BLOOM.strength, BLOOM.radius)))

  let pending = 0
  const render = () => {
    if (pending) return
    pending = requestAnimationFrame(() => {
      pending = 0
      pipeline.render()
    })
  }
  const resize = () => {
    const size = canvasSize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio)
    renderer.setPixelRatio(size.pixelRatio)
    renderer.setSize(canvas.clientWidth || 1, canvas.clientHeight || 1, false)
    camera.aspect = size.width / size.height
    camera.fov = verticalFov(camera.aspect)
    camera.updateProjectionMatrix()
    render()
  }
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)

  return {
    backend: (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'webgpu' : 'webgl',
    three: THREE,
    renderer, scene, camera,
    look(from, at, up = { x: 0, y: 0, z: 1 }) {
      camera.up.set(up.x, up.y, up.z)
      camera.position.set(from.x, from.y, from.z)
      camera.lookAt(at.x, at.y, at.z)
      render()
    },
    onScreen(p) {
      camera.updateMatrixWorld()
      const v = camera.matrixWorldInverse.elements
      const m = camera.projectionMatrix.elements
      const [ex, ey, ez] = [v[0]! * p.x + v[4]! * p.y + v[8]! * p.z + v[12]!, v[1]! * p.x + v[5]! * p.y + v[9]! * p.z + v[13]!, v[2]! * p.x + v[6]! * p.y + v[10]! * p.z + v[14]!]
      const [cx, cy, cw] = [m[0]! * ex + m[4]! * ey + m[8]! * ez + m[12]!, m[1]! * ex + m[5]! * ey + m[9]! * ez + m[13]!, m[3]! * ex + m[7]! * ey + m[11]! * ez + m[15]!]
      if (cw <= 0) return null
      return { x: ((cx / cw + 1) / 2) * canvas.clientWidth, y: ((1 - cy / cw) / 2) * canvas.clientHeight, depth: -ez }
    },
    control(element, view, room) {
      if (!orbit) throw new Error('This stage was opened without controls: open it with { controls: true }.')
      return controlsOn(THREE, camera, render, orbit.OrbitControls, element, view, room)
    },
    render,
    close() {
      cancelAnimationFrame(pending)
      observer.disconnect()
      pipeline.dispose()
      renderer.dispose()
    },
  }
}

/** How quickly it eases to a stop, and back to the start: the share of what is left gone each frame. */
const DAMPING = 0.12
const BACK = 0.2
/** Two taps this close in time (ms) and space (CSS pixels) are a double tap. */
const DOUBLE_TAP = { ms: 320, px: 24 } as const

/** Moves `camera` by pointer, wheel, touch and keys on `element`, with three's OrbitControls. Starts at `view`, within
 * `room`. */
function controlsOn(THREE: Three, camera: PerspectiveCamera, render: () => void, OrbitControls: Orbiting, element: HTMLElement, view: View, room: Room): ViewControls {
  camera.up.set(0, 0, 1)
  camera.position.set(view.from.x, view.from.y, view.from.z)
  const controls = new OrbitControls(camera, element)
  Object.assign(controls, { enableDamping: true, dampingFactor: DAMPING, screenSpacePanning: true, zoomToCursor: false, rotateSpeed: 0.9, zoomSpeed: 0.9 })

  let start: View = view
  let limits: Room = room
  let returning = false
  let frame = 0

  const v = (p: Xyz) => new THREE.Vector3(p.x, p.y, p.z)
  const bound = (r: Room) => {
    controls.minDistance = r.nearest
    controls.maxDistance = r.furthest
    // OrbitControls measures down from straight above.
    controls.minPolarAngle = Math.PI / 2 - r.highest
    controls.maxPolarAngle = Math.PI / 2 - r.lowest
  }

  /** Holds what it looks at inside the slide box, and the camera over the ground. */
  const hold = () => {
    const { min, max } = limits.slide
    const t = controls.target
    const held = v({ x: Math.min(max.x, Math.max(min.x, t.x)), y: Math.min(max.y, Math.max(min.y, t.y)), z: Math.min(max.z, Math.max(min.z, t.z)) })
    if (!held.equals(t)) {
      camera.position.add(held.clone().sub(t))
      t.copy(held)
    }
    const floor = limits.ground?.(camera.position.x, camera.position.y)
    if (floor !== undefined && camera.position.z < floor) camera.position.z = floor
  }

  const tick = () => {
    frame = 0
    if (returning) {
      camera.position.lerp(v(start.from), BACK)
      controls.target.lerp(v(start.at), BACK)
      if (camera.position.distanceTo(v(start.from)) < 1e-3 * limits.nearest && controls.target.distanceTo(v(start.at)) < 1e-3 * limits.nearest) {
        camera.position.copy(v(start.from))
        controls.target.copy(v(start.at))
        returning = false
      }
      wake()
    }
    controls.update()
  }
  const wake = () => {
    if (!frame) frame = requestAnimationFrame(tick)
  }
  const changed = () => {
    hold()
    render()
    wake()
  }
  controls.addEventListener('change', changed)
  controls.addEventListener('start', () => void (returning = false))

  /** Stops what it was still easing: OrbitControls keeps it in fields it does not offer. */
  const still = () => {
    const eased = controls as unknown as { _sphericalDelta?: { set(a: number, b: number, c: number): void }; _panOffset?: { set(a: number, b: number, c: number): void }; _scale?: number }
    eased._sphericalDelta?.set(0, 0, 0)
    eased._panOffset?.set(0, 0, 0)
    if (eased._scale !== undefined) eased._scale = 1
  }

  const go = (to: View) => {
    returning = false
    controls.target.copy(v(to.at))
    camera.position.copy(v(to.from))
    camera.lookAt(controls.target)
    still()
    controls.update()
    render()
  }

  // A double tap is told apart from two turns: both taps short and near each other.
  let tap: { at: number; x: number; y: number } | null = null
  let down: { at: number; x: number; y: number } | null = null
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch' && e.isPrimary) down = { at: e.timeStamp, x: e.clientX, y: e.clientY }
  }
  const onUp = (e: PointerEvent) => {
    if (e.pointerType !== 'touch' || !down || !e.isPrimary) return
    const short = e.timeStamp - down.at < DOUBLE_TAP.ms && Math.hypot(e.clientX - down.x, e.clientY - down.y) < DOUBLE_TAP.px
    down = null
    if (!short) return void (tap = null)
    if (tap && e.timeStamp - tap.at < DOUBLE_TAP.ms && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < DOUBLE_TAP.px) {
      tap = null
      return handle.back()
    }
    tap = { at: e.timeStamp, x: e.clientX, y: e.clientY }
  }
  const onDouble = (e: MouseEvent) => {
    e.preventDefault()
    handle.back()
  }
  const STEP = Math.PI / 24
  const keys: Record<string, () => void> = {
    ArrowLeft: () => handle.turn(-STEP, 0),
    ArrowRight: () => handle.turn(STEP, 0),
    ArrowUp: () => handle.turn(0, STEP),
    ArrowDown: () => handle.turn(0, -STEP),
    Home: () => handle.back(),
  }
  const onKey = (e: KeyboardEvent) => {
    const key = keys[e.key]
    if (!key || e.altKey || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    key()
  }
  element.addEventListener('pointerdown', onDown)
  element.addEventListener('pointerup', onUp)
  element.addEventListener('dblclick', onDouble)
  element.addEventListener('keydown', onKey)

  const handle: ViewControls = {
    home(to, r) {
      start = to
      limits = r
      bound(r)
      go(to)
    },
    refit(to, r, was = handle.now) {
      // Measured against the start it had: how far round, how near and how far slid, each as a share of its size.
      const wasAway = v(start.from).distanceTo(v(start.at)) || 1
      const scale = (v(to.from).distanceTo(v(to.at)) || 1) / wasAway
      const side = v(was.from).sub(v(was.at)).multiplyScalar(scale)
      const at = v(to.at).add(v(was.at).sub(v(start.at)).multiplyScalar(scale))
      start = to
      limits = r
      bound(r)
      go({ from: at.clone().add(side), at })
      hold()
      controls.update()
      render()
    },
    back() {
      returning = true
      still()
      wake()
    },
    turn(left, up) {
      // A turn while going back starts from where it was going.
      if (returning) go(start)
      // OrbitControls turns the camera, so the scene seems to go the other way: these turn the scene.
      controls.rotateLeft(left)
      controls.rotateUp(-up)
      wake()
    },
    get now() {
      const { x, y, z } = camera.position
      const t = controls.target
      return { from: { x, y, z }, at: { x: t.x, y: t.y, z: t.z } }
    },
    get moved() {
      return camera.position.distanceTo(v(start.from)) > 1e-3 * limits.nearest || controls.target.distanceTo(v(start.at)) > 1e-3 * limits.nearest
    },
    dispose() {
      cancelAnimationFrame(frame)
      element.removeEventListener('pointerdown', onDown)
      element.removeEventListener('pointerup', onUp)
      element.removeEventListener('dblclick', onDouble)
      element.removeEventListener('keydown', onKey)
      controls.dispose()
    },
  }
  handle.home(view, room)
  return handle
}
