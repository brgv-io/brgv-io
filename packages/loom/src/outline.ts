import { unknownShape, type Element3D, type Slab } from './element.ts'
import type { Point, Size } from './space.ts'

/** Straight segments per rounded corner. */
export const CORNER_SEGMENTS = 24

/** Whether the point `dx`, `dy` (metres from the element's centre) lies on the element's footprint. */
export function covers(e: Element3D, dx: number, dy: number): boolean {
  const [ax, ay] = [Math.abs(dx), Math.abs(dy)]
  const [hx, hy] = [e.size.x / 2, e.size.y / 2]
  if (ax > hx || ay > hy) return false
  switch (e.shape.kind) {
    case 'slab': {
      const r = Math.min(e.shape.cornerRadius, hx, hy)
      return !(ax > hx - r && ay > hy - r && Math.hypot(ax - (hx - r), ay - (hy - r)) > r)
    }
    default:
      return unknownShape(e.shape.kind)
  }
}

/** Whether the point `dx`, `dy` lies on the element's border. */
export function inBorder(e: Element3D, dx: number, dy: number): boolean {
  const inner = insideBorder(e)
  return inner !== null && covers(e, dx, dy) && !covers(inner, dx, dy)
}

/** The part of an element inside its border: inset by the border width on every side, with the corner radius
 * reduced by the same amount so the border keeps one width round the corners. Null without a border. */
export function insideBorder(e: Element3D): Element3D | null {
  if (!e.border) return null
  const w = e.border.width
  return {
    ...e,
    size: { x: e.size.x - 2 * w, y: e.size.y - 2 * w, z: e.size.z },
    shape: { ...e.shape, cornerRadius: Math.max(0, e.shape.cornerRadius - w) },
    border: undefined,
  }
}

/** The element's footprint as points round x 0, y 0, counter-clockwise. */
export function outline(e: Element3D, segments = CORNER_SEGMENTS): Point[] {
  switch (e.shape.kind) {
    case 'slab': return slabOutline(e.size, e.shape, segments)
    default: return unknownShape(e.shape.kind)
  }
}

/** A slab's footprint `size` big as points round x 0, y 0, counter-clockwise, `segments` straight pieces to a corner. */
export function slabOutline(size: Pick<Size, 'x' | 'y'>, slab: Slab, segments = CORNER_SEGMENTS): Point[] {
  const [hx, hy] = [size.x / 2, size.y / 2]
  const r = Math.min(slab.cornerRadius, hx, hy)
  if (r === 0) return [{ x: hx, y: -hy }, { x: hx, y: hy }, { x: -hx, y: hy }, { x: -hx, y: -hy }]
  // an arc round each corner's centre, starting at the corner with high x and low y
  const centres = [[hx - r, -hy + r], [hx - r, hy - r], [-hx + r, hy - r], [-hx + r, -hy + r]] as const
  return centres.flatMap(([cx, cy], k) => Array.from({ length: segments + 1 }, (_, i) => {
    const a = (k - 1 + i / segments) * (Math.PI / 2)
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }
  }))
}
