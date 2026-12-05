import type { Size, Xyz } from './space.ts'

export interface Surface {
  /** The surface in words. */
  readonly says: string
}

/** A band `width` metres wide round the outside of an element, through its whole thickness. It sits inside the
 * element's size rather than adding to it. Its colour and finish are not set here: they follow from the swatch. */
export interface Border {
  readonly width: number
  /** How much the border glows, its sides included, from 0 (not at all) to 1, in the colour its look gives it. */
  readonly glow?: number
}

/** A rounded rectangle seen from above, extruded to the element's thickness. */
export interface Slab {
  readonly kind: 'slab'
  readonly cornerRadius: number
}

/** Every shape the drawer knows. Add new kinds to this union; `unknownShape` then makes the type check flag each
 * switch that has to handle them. */
export type Shape = Slab

/** An element as data. Its footprint is centred on x 0, y 0 and it sits on z 0. */
export interface Element3D {
  readonly id: string
  readonly name: string
  /** One plain sentence on what it is. */
  readonly says: string
  readonly size: Size
  readonly shape: Shape
  /** The one colour choice, a role name (never a colour value): whoever opens the stage says what it is. The face,
   * the border and their finishes all follow from it (`lookOf`). */
  readonly swatch: string
  readonly surface: Surface
  readonly border?: Border
}

export function unknownShape(shape: never): never {
  throw new Error(`Unknown shape: ${JSON.stringify(shape)}`)
}

/** A length in metres, rounded to the millimetre. */
export const metres = (n: number) => String(Math.round(n * 1000) / 1000)

/** An element's measures and look as one line of text. */
export function describe(e: Element3D): string {
  return [
    `${metres(e.size.x)} × ${metres(e.size.y)} × ${metres(e.size.z)} m`,
    describeShape(e.shape),
    e.surface.says,
    e.border ? `border ${metres(e.border.width)} m` : null,
  ].filter(part => part !== null).join(', ')
}

function describeShape(shape: Shape): string {
  switch (shape.kind) {
    case 'slab': return `corner radius ${metres(shape.cornerRadius)} m`
    default: return unknownShape(shape.kind)
  }
}

/** Where the camera sits round an element: `turn` round the vertical (radians, 0 looking from +x) and `tilt` above
 * the element's plane (radians, below 0 from underneath). */
export interface Angle {
  readonly turn: number
  readonly tilt: number
}

const FRONT_LEFT = { x: -0.42, y: -0.72, z: 0.55 }

/** The element seen from the front left, above: the angle it is first shown at. */
export const THREE_QUARTER: Angle = {
  turn: Math.atan2(FRONT_LEFT.y, FRONT_LEFT.x),
  tilt: Math.asin(FRONT_LEFT.z / Math.hypot(FRONT_LEFT.x, FRONT_LEFT.y, FRONT_LEFT.z)),
}

/** How far the camera may tilt over or under: short of straight down or up, where "up" on screen is lost. */
export const MAX_TILT = (85 * Math.PI) / 180

/** A camera position at `angle` that frames the whole element, for a camera whose field of view across its narrower
 * side is `fov` degrees. The tilt is held within `MAX_TILT`; from any angle the whole element fits. */
export function viewAt(e: Element3D, fov: number, angle: Angle): { from: Xyz; at: Xyz } {
  const margin = 1.15
  const at = { x: 0, y: 0, z: e.size.z / 2 }
  const radius = Math.hypot(e.size.x, e.size.y, e.size.z) / 2
  const distance = (radius / Math.sin((fov / 2) * (Math.PI / 180))) * margin
  const tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, angle.tilt))
  const across = Math.cos(tilt) * distance
  return { from: { x: Math.cos(angle.turn) * across, y: Math.sin(angle.turn) * across, z: at.z + Math.sin(tilt) * distance }, at }
}

/** A camera position that frames the whole element from the front left, above. */
export const threeQuarterView = (e: Element3D, fov: number) => viewAt(e, fov, THREE_QUARTER)
