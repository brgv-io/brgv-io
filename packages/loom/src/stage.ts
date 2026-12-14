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
  /** Renders on the next animation frame. The stage renders only on request and on resize. */
  render(): void
  close(): void
}

/** Opens a stage on a canvas. three.js is imported here, on demand, so pages do not load it up front. Uses WebGPU
 * where available and WebGL 2 otherwise; rejects if neither works. */
export async function openStage(canvas: HTMLCanvasElement, options: { background: string }): Promise<Stage> {
  const [THREE, { bloom }, { smaa }] = await Promise.all([import('three/webgpu'), import('three/addons/tsl/display/BloomNode.js'), import('three/addons/tsl/display/SMAANode.js')])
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
    render,
    close() {
      cancelAnimationFrame(pending)
      observer.disconnect()
      pipeline.dispose()
      renderer.dispose()
    },
  }
}
