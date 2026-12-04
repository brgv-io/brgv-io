import type { Size, Xyz } from './space.ts'

/** Colours are role names, never colour values: whoever opens the stage says what each role is. */
export interface Surface {
  readonly colour: string
  readonly finish: 'matte'
  /** The surface in words. */
  readonly says: string
}

/** A band `width` metres wide round the outside of an element, through its whole thickness. It sits inside the
 * element's size rather than adding to it. */
export interface Border {
  readonly width: number
  readonly colour: string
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

/** A camera position that frames the whole element from the front left, above, for a camera whose field of view
 * across its narrower side is `fov` degrees. */
export function threeQuarterView(e: Element3D, fov: number): { from: Xyz; at: Xyz } {
  const direction = { x: -0.42, y: -0.72, z: 0.55 }
  const margin = 1.15
  const at = { x: 0, y: 0, z: e.size.z / 2 }
  const radius = Math.hypot(e.size.x, e.size.y, e.size.z) / 2
  const distance = (radius / Math.sin((fov / 2) * (Math.PI / 180))) * margin
  const length = Math.hypot(direction.x, direction.y, direction.z)
  return {
    from: { x: (direction.x / length) * distance, y: (direction.y / length) * distance, z: at.z + (direction.z / length) * distance },
    at,
  }
}
