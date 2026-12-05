import { slabOutline } from './outline.ts'
import type { Address, Frame } from './path.ts'
import { segmentCount, segmentLength, type Segments } from './skin.ts'
import type { Xyz } from './space.ts'
import type { Along } from './surface.ts'
import { add, cross, distance, times, unit } from './vector.ts'

// Tiles laid on a surface, one a cell, each bent onto it: the plain maths that make-tiles.ts does again on the GPU,
// so it can be tested without a screen.

/** The longest distance between two of the surface's frames sampled for the GPU, in metres. */
export const FRAME_STEP = 0.5

/** How many frames the frame texture holds in a row. */
export const FRAME_ROW = 1024

/** The surface's frames every `step` metres from 0 to its length, both ends included, as the floats of an RGBA
 * texture. Frame k is in column k mod `width` of the three rows from 3 × floor(k / `width`): where it is (and its
 * distance along, in the fourth float), its left (and whether the path is closed) and its up (and whether the surface
 * comes back swapped). Forward is left × up. */
export interface PackedFrames {
  readonly data: Float32Array
  readonly width: number
  readonly height: number
  /** How many frames: one every `step` metres, both ends included. */
  readonly count: number
  readonly step: number
  readonly length: number
  readonly closed: boolean
  readonly swapped: boolean
}

/** Samples a surface's frames for the GPU, at most `step` metres apart. On a loop the last frame is the surface's own
 * at its full length, so on a Möbius strip it is the first one turned over. */
export function packFrames(surface: Along, step = FRAME_STEP, row = FRAME_ROW): PackedFrames {
  const intervals = Math.max(1, Math.ceil(surface.length / step))
  const h = surface.length / intervals
  const count = intervals + 1
  const width = Math.min(row, count)
  const height = 3 * Math.ceil(count / width)
  const data = new Float32Array(4 * width * height)
  const put = (k: number, r: number, v: Xyz, w: number) => {
    const at = 4 * ((3 * Math.floor(k / width) + r) * width + (k % width))
    data.set([v.x, v.y, v.z, w], at)
  }
  const [closed, swapped] = [surface.closed ? 1 : 0, surface.swaps ? 1 : 0]
  for (let k = 0; k < count; k++) {
    const s = k === intervals ? surface.length : k * h
    const f = surface.frameAt(s)
    put(k, 0, f.at, s)
    put(k, 1, f.left, closed)
    put(k, 2, f.up, swapped)
  }
  return { data, width, height, count, step: h, length: surface.length, closed: surface.closed, swapped: surface.swaps }
}

/** Frame `k` as packed, with forward worked out as left × up. */
export function packedFrame(packed: PackedFrames, k: number): Frame & { readonly s: number; readonly closed: boolean; readonly swapped: boolean } {
  const read = (r: number) => {
    const at = 4 * ((3 * Math.floor(k / packed.width) + r) * packed.width + (k % packed.width))
    return { v: { x: packed.data[at], y: packed.data[at + 1], z: packed.data[at + 2] }, w: packed.data[at + 3] }
  }
  const [at, left, up] = [read(0), read(1), read(2)]
  return { at: at.v, forward: cross(left.v, up.v), left: left.v, up: up.v, s: at.w, closed: left.w === 1, swapped: up.w === 1 }
}

/** The surface's frame at `s` (0 to its length) as the GPU works it out from the packed frames: where it is follows
 * the centre line between the two frames either side (a cubic with their forward directions as its slopes), left and
 * up are blended and made unit length again. `turning` is how fast left and up turn per metre of s between the two
 * frames, which bends the normals. */
export function bentFrame(packed: PackedFrames, s: number): Frame & { readonly turning: { readonly left: Xyz; readonly up: Xyz } } {
  const h = packed.step
  const k = Math.min(Math.max(Math.floor(s / h), 0), packed.count - 2)
  const t = s / h - k
  const [a, b] = [packedFrame(packed, k), packedFrame(packed, k + 1)]
  const [t2, t3] = [t * t, t * t * t]
  const at = add(add(add(times(a.at, 2 * t3 - 3 * t2 + 1), a.forward, (t3 - 2 * t2 + t) * h), b.at, -2 * t3 + 3 * t2), b.forward, (t3 - t2) * h)
  const left = unit(add(times(a.left, 1 - t), b.left, t))
  const up = unit(add(times(a.up, 1 - t), b.up, t))
  return { at, forward: cross(left, up), left, up, turning: { left: times(add(b.left, a.left, -1), 1 / h), up: times(add(b.up, a.up, -1), 1 / h) } }
}

/** Where the point `across` metres to the left and `above` metres up at `s` lands, bent onto the surface as the GPU
 * bends a tile. */
export function bend(packed: PackedFrames, s: number, across: number, above: number): Xyz {
  const f = bentFrame(packed, s)
  return add(add(f.at, f.left, across), f.up, above)
}

/** The normal `n` of a tile's shape (x along, y across, z up) bent with the point `across` and `above` at `s`, as the
 * GPU bends it: through the bend's cofactor matrix, so it stays square to the bent surface. */
export function bentNormal(packed: PackedFrames, s: number, across: number, above: number, n: Xyz): Xyz {
  const f = bentFrame(packed, s)
  const along = add(add(f.forward, f.turning.left, across), f.turning.up, above)
  return unit(add(add(times(cross(f.left, f.up), n.x), cross(f.up, along), n.y), cross(along, f.left), n.z))
}

/** The cells tiles are laid on: `segments` along, each `long` metres along the centre line, and `lanes` across, each
 * `wide`; each tile is its cell less `gap` metres, so neighbours are `gap` apart. A tile's top is `top` above the path
 * (0, or half the thickness on a loop that comes back swapped, as the ribbon's), its underside `thickness` below. */
export interface TileGrid {
  readonly length: number
  readonly width: number
  readonly segments: number
  readonly lanes: number
  readonly long: number
  readonly wide: number
  readonly gap: number
  readonly thickness: number
  readonly top: number
}

/** The grid of tiles for a surface `width` metres wide and `thickness` thick, with the skin's segments and lanes. */
export function tileGrid(surface: Pick<Along, 'length' | 'swaps'>, size: { readonly width: number; readonly thickness: number }, skin: Segments): TileGrid {
  return {
    length: surface.length,
    width: size.width,
    segments: segmentCount(surface, skin),
    lanes: skin.lanes,
    long: segmentLength(surface, skin),
    wide: size.width / skin.lanes,
    gap: Math.max(0, skin.gap ?? 0),
    thickness: size.thickness,
    top: surface.swaps ? size.thickness / 2 : 0,
  }
}

/** The address of a tile's centre: half way along its segment, in the middle of its lane (lane 0 on the left). */
export const tileCentre = (grid: TileGrid, segment: number, lane: number) => ({ s: (segment + 0.5) * grid.long, across: grid.width / 2 - (lane + 0.5) * grid.wide })

/** Which tile an address lies on, and whether it is the tile's underside: null in a gap, off the surface, or off an
 * open path's ends. On a loop `s` runs on from lap to lap; on one that comes back swapped (a Möbius strip) the second
 * lap rides the same tiles' undersides, the lanes mirrored, as the ribbon's skin does past its join. */
export function tileAt(surface: Pick<Along, 'length' | 'closed' | 'swaps'>, grid: TileGrid, address: Address): { readonly segment: number; readonly lane: number; readonly under: boolean } | null {
  const L = surface.length
  if (!surface.closed && (address.s < 0 || address.s > L)) return null
  const laps = surface.closed ? Math.floor(address.s / L) : 0
  const under = surface.swaps && Math.abs(laps) % 2 === 1
  const s = surface.closed ? address.s - laps * L : address.s
  const across = under ? -address.across : address.across
  if (Math.abs(across) > grid.width / 2) return null
  const segment = Math.min(grid.segments - 1, Math.floor(s / grid.long))
  const lane = Math.min(grid.lanes - 1, Math.floor((grid.width / 2 - across) / grid.wide))
  const centre = tileCentre(grid, segment, lane)
  const tile = tileSize(grid)
  if (Math.abs(s - centre.s) > tile.long / 2 || Math.abs(across - centre.across) > tile.wide / 2) return null
  return { segment, lane, under }
}

/** A tile's size along the centre line and across: its cell less the gap. */
export const tileSize = (grid: TileGrid) => ({ long: grid.long - grid.gap, wide: grid.wide - grid.gap })

/** Where a tile laid flat lies (`makeTiles` with `flat`): a plate on the chord between the middles of its two ends, tilted
 * by their ups averaged. `at` is the plate's middle at the path's level, so a thing standing on the tile stands there. */
export function flatPlate(surface: Pick<Along, 'frameAt'>, grid: TileGrid, segment: number, lane: number): Frame {
  const centre = tileCentre(grid, segment, lane)
  const half = tileSize(grid).long / 2
  const [a, b] = [surface.frameAt(centre.s - half), surface.frameAt(centre.s + half)]
  const [start, end] = [add(a.at, a.left, centre.across), add(b.at, b.left, centre.across)]
  const forward = unit(add(end, start, -1))
  const lifted = unit(add(a.up, b.up))
  const up = unit(add(lifted, forward, -(lifted.x * forward.x + lifted.y * forward.y + lifted.z * forward.z)))
  return { at: times(add(start, end), 0.5), forward, left: cross(up, forward), up }
}

/** One tile's shape, ready to be bent: x metres along from its centre, y across (+ to the left), z above the path, with
 * the normals as they are before bending. `side` is 1 on the sides, 0 on the top and the underside. Three indices a
 * triangle, counter-clockwise seen from outside. */
export interface TileShape {
  readonly positions: Float32Array
  readonly normals: Float32Array
  readonly side: Float32Array
  readonly indices: Uint16Array | Uint32Array
}

/** Straight pieces to a tile's rounded corner. A 1 m corner then stays within 5 mm of a true arc; its edge line is drawn
 * on the true arc. */
export const TILE_CORNER_SEGMENTS = 8

/** A tile of the grid: the rounded slab of the skin's corners, as long and wide as its cell less the gap, its top and
 * underside cut across every `step` metres or less so it bends smoothly, its sides straight down. */
export function tileShape(grid: TileGrid, cornerRadius: number, step = FRAME_STEP, corner = TILE_CORNER_SEGMENTS): TileShape {
  const { long, wide } = tileSize(grid)
  const r = Math.min(cornerRadius, long / 2, wide / 2)
  const outline = slabOutline({ x: long, y: wide }, { kind: 'slab', cornerRadius: r }, corner)
  // The upper edge, from the front end (x = long / 2) to the back, as a function of x: the outline is convex and the
  // same either side of y = 0.
  const upper = outline.filter(p => p.y >= -1e-9).sort((a, b) => b.x - a.x || a.y - b.y)
  const columns: { x: number; y: number }[] = []
  const add = (x: number, y: number) => {
    const last = columns[columns.length - 1]
    if (last && Math.abs(last.x - x) < 1e-9) last.y = Math.max(last.y, y)
    else columns.push({ x, y })
  }
  for (let i = 0; i < upper.length; i++) {
    const [a, b] = [upper[i], upper[i + 1]]
    add(a.x, a.y)
    if (!b) break
    const pieces = Math.ceil((a.x - b.x) / step - 1e-9)
    for (let k = 1; k < pieces; k++) add(a.x + ((b.x - a.x) * k) / pieces, a.y + ((b.y - a.y) * k) / pieces)
  }
  // From the back end to the front, so x grows with the column.
  columns.reverse()
  const [high, low] = [grid.top, grid.top - grid.thickness]
  const positions: number[] = []
  const normals: number[] = []
  const side: number[] = []
  const indices: number[] = []
  const vertex = (x: number, y: number, z: number, n: Xyz, onSide: number) => {
    positions.push(x, y, z)
    normals.push(n.x, n.y, n.z)
    side.push(onSide)
    return positions.length / 3 - 1
  }
  const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d)
  for (const [z, facing] of [[high, 1], [low, -1]] as const) {
    const n = { x: 0, y: 0, z: facing }
    const first = positions.length / 3
    for (const c of columns) {
      vertex(c.x, -c.y, z, n, 0)
      vertex(c.x, c.y, z, n, 0)
    }
    for (let i = 0; i + 1 < columns.length; i++) {
      const [a, b, c, d] = [first + 2 * i, first + 2 * i + 2, first + 2 * i + 3, first + 2 * i + 1]
      if (facing > 0) quad(a, b, c, d)
      else quad(a, d, c, b)
    }
  }
  // The sides: round the edge counter-clockwise seen from above, a wall from the top down to the underside.
  const ring = [
    ...columns.map(c => ({ x: c.x, y: -c.y })),
    ...columns.slice().reverse().map(c => ({ x: c.x, y: c.y })),
  ]
  for (let i = 0; i < ring.length; i++) {
    const [p, q] = [ring[i], ring[(i + 1) % ring.length]]
    const length = Math.hypot(q.x - p.x, q.y - p.y)
    if (length < 1e-9) continue
    const n = { x: (q.y - p.y) / length, y: -(q.x - p.x) / length, z: 0 }
    quad(vertex(p.x, p.y, low, n, 1), vertex(q.x, q.y, low, n, 1), vertex(q.x, q.y, high, n, 1), vertex(p.x, p.y, high, n, 1))
  }
  const count = positions.length / 3
  return {
    positions: new Float32Array(positions),
    normals: new Float32Array(normals),
    side: new Float32Array(side),
    indices: count < 65536 ? new Uint16Array(indices) : new Uint32Array(indices),
  }
}

/** Where a point of a tile's shape lands, as an address: tile `segment`, `lane`, the point `x` along and `y` across
 * from its centre and `z` above the path. */
export const tileAddress = (grid: TileGrid, segment: number, lane: number, x: number, y: number) => {
  const centre = tileCentre(grid, segment, lane)
  return { s: centre.s + x, across: centre.across + y }
}

/** How many rows of tiles are drawn together. Each such batch has its own bounds, so the GPU is not asked to draw the
 * batches out of sight. */
export const BATCH_ROWS = 10

/** The rows of each batch, `rows` at a time from the start: [from, to), by segment. */
export function tileBatches(grid: TileGrid, rows = BATCH_ROWS): { readonly from: number; readonly to: number }[] {
  const batches = []
  for (let from = 0; from < grid.segments; from += rows) batches.push({ from, to: Math.min(from + rows, grid.segments) })
  return batches
}

/** A sphere round every point the tiles of segments [from, to) can reach once bent onto the surface, from `low` to
 * `high` metres above the path (lifted or sunk by an effect included). At each s the bent cross-section is a
 * parallelogram, so its four corners at every frame sampled bound it; the margin covers the curve between frames. */
export function batchBounds(packed: PackedFrames, grid: TileGrid, from: number, to: number, low: number, high: number): { readonly centre: Xyz; readonly radius: number } {
  const [start, end] = [from * grid.long, Math.min(to * grid.long, packed.length)]
  const points: Xyz[] = []
  const first = Math.floor(start / packed.step)
  const last = Math.min(packed.count - 1, Math.ceil(end / packed.step))
  const half = grid.width / 2
  for (let k = first; k <= last; k++) {
    const s = Math.min(Math.max(k * packed.step, start), end)
    for (const across of [-half, half]) for (const above of [low, high]) points.push(bend(packed, s, across, above))
  }
  const min = { x: Infinity, y: Infinity, z: Infinity }
  const max = { x: -Infinity, y: -Infinity, z: -Infinity }
  for (const p of points) {
    ;[min.x, min.y, min.z] = [Math.min(min.x, p.x), Math.min(min.y, p.y), Math.min(min.z, p.z)]
    ;[max.x, max.y, max.z] = [Math.max(max.x, p.x), Math.max(max.y, p.y), Math.max(max.z, p.z)]
  }
  const centre = times(add(min, max), 0.5)
  let radius = 0
  for (const p of points) radius = Math.max(radius, distance(centre, p))
  // Between two frames a point strays from the chord by at most step² / 8 of a bend's radius: well under this.
  return { centre, radius: radius + packed.step }
}
