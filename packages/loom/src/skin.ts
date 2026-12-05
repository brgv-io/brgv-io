import type { Address } from './path.ts'

/** Rounded cells touching, `lanes` across and a whole number along, each drawn like a tile: the face, with an edge
 * line `line` metres wide just inside a rounded rectangle with `cornerRadius` corners. Face and edge follow from the
 * one `swatch`, a role name, never a colour value (`lookOf`). */
export interface Segments {
  readonly kind: 'segments'
  /** The length of a segment along the centre line, before it is stretched so a whole number fit. */
  readonly length: number
  readonly lanes: number
  readonly cornerRadius: number
  readonly line: number
  readonly swatch: string
  /** Drawn as tiles, the room left between neighbouring tiles, in metres: 0 (they touch) by default. The strip has
   * no gaps, so it does not read this. */
  readonly gap?: number
}

/** Every look the skin layer knows. */
export type Skin = Segments

/** How many segments fit along a path: a whole number, at least 1, as near the skin's length as can be. */
export const segmentCount = (p: { readonly length: number }, skin: Segments) => Math.max(1, Math.round(p.length / skin.length))

/** A segment's length along the centre line, stretched so a whole number fit. */
export const segmentLength = (p: { readonly length: number }, skin: Segments) => p.length / segmentCount(p, skin)

/** One cell: which segment along (from 0 at the start) and which lane across (from 0 on the left). */
export interface Cell {
  readonly segment: number
  readonly lane: number
}

/** The cell an address lies in on a surface of this width; null off the surface or off an open path's ends. */
export function cellAt(p: { readonly length: number; readonly closed: boolean }, width: number, skin: Segments, address: Address): Cell | null {
  if (Math.abs(address.across) > width / 2) return null
  if (!p.closed && (address.s < 0 || address.s > p.length)) return null
  const count = segmentCount(p, skin)
  const s = p.closed ? ((address.s % p.length) + p.length) % p.length : address.s
  return {
    segment: Math.min(count - 1, Math.floor(s / segmentLength(p, skin))),
    lane: Math.min(skin.lanes - 1, Math.floor((width / 2 - address.across) / (width / skin.lanes))),
  }
}

/** The signed distance in metres from a point in a cell to the cell's rounded rectangle: below 0 inside. `along`
 * and `across` are measured from the cell's centre; `long` and `wide` are the cell's size. The drawn skin works
 * out the same distance on the GPU. */
export function cellDistance(along: number, across: number, long: number, wide: number, cornerRadius: number): number {
  const r = Math.min(cornerRadius, long / 2, wide / 2)
  const qx = Math.abs(along) - (long / 2 - r)
  const qy = Math.abs(across) - (wide / 2 - r)
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

/** Whether a point in a cell lies on its edge line. */
export const onLine = (distance: number, skin: Segments) => distance <= 0 && distance >= -skin.line

export function unknownSkin(kind: never): never {
  throw new Error(`Unknown skin: ${JSON.stringify(kind)}`)
}
