import { STEP, swapsAtEnd, type Frame, type Path, type Rate } from './path.ts'
import type { Xyz } from './space.ts'
import { add, times, unit } from './vector.ts'

/** How big a surface is, in metres. */
export interface SurfaceSize {
  readonly width: number
  readonly thickness: number
}

export interface RibbonOptions extends SurfaceSize {
  /** The longest distance between rows on a straight, in metres. Where the path bends, rows come closer. */
  readonly step?: number
  /** How far the surface leans at each distance, in radians: + lowers its left side. The centre line stays on the
   * path; only the surface rolls about it. */
  readonly bank?: Rate
  /** How far a twist has rolled the surface by each distance, in radians, on top of its lean: + lowers its left side.
   * Unlike the bank, on a closed path it need not come back to where it began: it may end a whole number of half
   * turns from its start, and an odd number closes the surface with its faces swapped, like a Möbius strip. */
  readonly twist?: Rate
}

/** A surface's frames along its path, which things, marks and the camera read: at distance `s`, the centre line,
 * forward, and left and up as the surface lies there (the path's frame rolled by the bank and the twist). On a closed
 * path `s` runs on from lap to lap, and so does the twist: a rider on a Möbius strip is on the other face after one
 * lap and back where it started after two. */
export interface Along {
  readonly length: number
  readonly closed: boolean
  /** Whether one lap brings the surface back with its faces swapped. */
  readonly swaps: boolean
  frameAt(s: number): Frame
  /** How far the surface leans at `s`, in radians: + lowers its left side. */
  bankAt(s: number): number
  /** How far the twist has rolled the surface by `s`, in radians, carried on from lap to lap. */
  twistAt(s: number): number
  /** How far the surface is rolled from the path's frame at `s`: its lean and its twist. */
  rollAt(s: number): number
}

/** A frame rolled about its forward direction so that its left side drops by `lean` radians (− raises it). */
export function leaned(frame: Frame, lean: number): Frame {
  if (!lean) return frame
  const [c, s] = [Math.cos(lean), Math.sin(lean)]
  return { at: frame.at, forward: frame.forward, left: add(times(frame.left, c), frame.up, -s), up: add(times(frame.up, c), frame.left, s) }
}

/** How far a twist turns the surface in one lap of a closed path, in radians: 0 on an open path. */
const twistPerLap = (p: Path, twist?: Rate) => (twist && p.closed && p.length > 0 ? twist(p.length) - twist(0) : 0)

/** Whether a twist of `turned` radians in a lap is an odd number of half turns. */
const oddHalves = (turned: number) => Math.abs(Math.round(turned / Math.PI)) % 2 === 1

/** The frames of a surface on path `p` that leans by `bank` and is rolled by `twist`. With neither they are the path's
 * own. */
export function surfaceAlong(p: Path, bank?: Rate, twist?: Rate): Along {
  const looped = p.closed && p.length > 0
  const wrap = (s: number) => (looped ? ((s % p.length) + p.length) % p.length : Math.min(Math.max(s, 0), p.length))
  const lap = (s: number) => (looped ? Math.floor(s / p.length) : 0)
  const turned = twistPerLap(p, twist)
  // A path that itself closes swapped (its own twist) turns over once a lap too.
  const pathSwaps = swapsAtEnd(p)
  const bankAt = (s: number) => (bank ? bank(wrap(s)) : 0)
  const twistAt = (s: number) => (twist ? twist(wrap(s)) + lap(s) * turned : 0)
  const rollAt = (s: number) => bankAt(s) + twistAt(s)
  return {
    length: p.length,
    closed: p.closed,
    swaps: looped && oddHalves(turned) !== pathSwaps,
    bankAt,
    twistAt,
    rollAt,
    frameAt: s => leaned(p.frameAt(s), rollAt(s) + (pathSwaps ? lap(s) * Math.PI : 0)),
  }
}

/** How fast the surface rolls about forward from the bank and the twist, in radians per metre. On an open path the
 * rates carry on past the ends; on a closed one they wrap, and the twist runs on from lap to lap. */
function rollSlope(p: Path, bank: Rate | undefined, twist: Rate | undefined, s: number): number {
  if (!bank && !twist) return 0
  const d = 0.05
  const looped = p.closed && p.length > 0
  const turned = twistPerLap(p, twist)
  const at = (x: number) => {
    const w = looped ? ((x % p.length) + p.length) % p.length : x
    return (bank ? bank(w) : 0) + (twist ? twist(w) + (looped ? Math.floor(x / p.length) * turned : 0) : 0)
  }
  return (at(s + d) - at(s - d)) / (2 * d)
}

/** A mesh as plain arrays: three numbers per position and normal, two per uv, one per stretch, three indices per
 * triangle (counter-clockwise seen from the side its normal points to). */
export interface MeshData {
  readonly positions: Float32Array
  readonly normals: Float32Array
  /** Each vertex's address in metres: u is the distance along the path, v the distance across it (+ to the left). */
  readonly uvs: Float32Array
  /** Metres on the surface per metre of u there: more than 1 on the outside of a bend, less on the inside. */
  readonly stretch: Float32Array
  readonly indices: Uint32Array
}

export interface RibbonData {
  readonly length: number
  readonly width: number
  readonly thickness: number
  readonly closed: boolean
  /** Whether the surface closes with left and right swapped, so the top runs on into the underside. */
  readonly swapped: boolean
  /** How far the top lies above the path: 0, or half the thickness on a swapped loop, whose body is centred on the
   * path so that its top meets its underside. */
  readonly top: number
  /** The distance along the path of each row. */
  readonly rows: readonly number[]
  /** Vertices across each row of the top and of the underside. */
  readonly columns: number
  /** The top (rows × columns vertices), then the underside (the same again). */
  readonly faces: MeshData
  /** Both sides, then on an open path the two ends. */
  readonly sides: MeshData
  readonly bounds: { readonly min: Xyz; readonly max: Xyz }
}

/** The most a path may turn, in radians, between two rows of a ribbon. */
export const MAX_ROW_TURN = Math.PI / 180

/** The most a surface may roll about forward, in radians, between two rows of a ribbon: more, and a changing lean
 * shows as facets. */
export const MAX_ROW_ROLL = Math.PI / 360

/** The widest gap between two vertices across a ribbon, in metres. */
export const MAX_COLUMN_GAP = 2

const DEFAULT_STEP = 2

/** The rows of a ribbon along a path: at most `step` metres apart, closer where the path bends or the surface rolls
 * (leaning by `bank`, twisting by `twist`), always including both ends. */
export function rowsOf(p: Path, step = DEFAULT_STEP, bank?: Rate, twist?: Rate): number[] {
  const rows = [0]
  const n = Math.max(1, Math.ceil(p.length / STEP))
  const h = p.length / n
  let [since, turned, rolled] = [0, 0, 0]
  for (let k = 1; k <= n; k++) {
    const mid = (k - 0.5) * h
    const roll = p.twistAt(mid) - rollSlope(p, bank, twist, mid)
    turned += h * Math.hypot(p.turnAt(mid), p.climbAt(mid), roll)
    rolled += h * Math.abs(roll)
    since += h
    const next = (k + 0.5) * h
    const nextRoll = h * Math.abs(p.twistAt(next) - rollSlope(p, bank, twist, next))
    if (k === n || turned >= MAX_ROW_TURN || rolled + nextRoll > MAX_ROW_ROLL || since >= step - 1e-9) {
      rows.push(k === n ? p.length : k * h)
      ;[since, turned, rolled] = [0, 0, 0]
    }
  }
  return rows
}

class Builder {
  positions: number[] = []
  normals: number[] = []
  uvs: number[] = []
  stretch: number[] = []
  indices: number[] = []
  get count() { return this.positions.length / 3 }
  vertex(at: Xyz, normal: Xyz, u: number, v: number, stretch = 1) {
    this.positions.push(at.x, at.y, at.z)
    this.normals.push(normal.x, normal.y, normal.z)
    this.uvs.push(u, v)
    this.stretch.push(stretch)
    return this.count - 1
  }
  /** Two triangles for the corners a, b, c, d, counter-clockwise seen from the front. */
  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, c, a, c, d)
  }
  done(): MeshData {
    return {
      positions: new Float32Array(this.positions),
      normals: new Float32Array(this.normals),
      uvs: new Float32Array(this.uvs),
      stretch: new Float32Array(this.stretch),
      indices: new Uint32Array(this.indices),
    }
  }
}

/** A row across the ribbon. `frame` is the surface's; `turn` and `twist` are how it turns about its up and rolls
 * about forward there, per metre. */
interface Row {
  readonly s: number
  readonly frame: Frame
  readonly half: number
  readonly turn: number
  readonly twist: number
}

/** The body swept along a path: a smooth top, an underside `thickness` below it, and sides, leaning by the bank and
 * rolled by the twist. Every vertex's uv is its address in metres. On a closed path the last row lies exactly on the
 * first; on a path whose surface closes with left and right swapped (by the path's own twist or the surface's), the
 * top's last row lies on the underside's first, the lanes mirrored. */
export function ribbon(p: Path, options: RibbonOptions): RibbonData {
  const { thickness, bank, twist } = options
  // A width that changes along the path (rooms on a line) only has to change this.
  const widthAt = (_s: number) => options.width
  const surface = surfaceAlong(p, bank, twist)
  const swapped = surface.swaps
  const top = swapped ? thickness / 2 : 0
  const rowAt = (s: number, at: number): Row => {
    const b = surface.rollAt(at)
    const turn = p.turnAt(at) * Math.cos(b) - p.climbAt(at) * Math.sin(b)
    return { s, frame: surface.frameAt(at), half: widthAt(at) / 2, turn, twist: p.twistAt(at) - rollSlope(p, bank, twist, at) }
  }
  const rows: Row[] = rowsOf(p, options.step, bank, twist).map((s, i, all) => {
    if (!(p.closed && i === all.length - 1)) return rowAt(s, s)
    const start = rowAt(s, 0)
    if (!swapped) return start
    return { ...start, frame: { ...start.frame, left: times(start.frame.left, -1), up: times(start.frame.up, -1) }, turn: -start.turn }
  })
  const columns = Math.max(2, Math.ceil(options.width / MAX_COLUMN_GAP) + 1)
  const across = (row: Row, j: number) => -row.half + (2 * row.half * j) / (columns - 1)
  const point = (row: Row, v: number, above: number) => add(add(row.frame.at, row.frame.left, v), row.frame.up, above)

  const faces = new Builder()
  for (const [side, above] of [[1, top], [-1, top - thickness]] as const) {
    const first = faces.count
    for (const row of rows) {
      for (let j = 0; j < columns; j++) {
        const v = across(row, j)
        const lean = 1 - row.turn * v
        const normal = unit(add(times(row.frame.up, lean), row.frame.forward, -v * row.twist))
        faces.vertex(point(row, v, above), times(normal, side), row.s, v, Math.hypot(lean, v * row.twist))
      }
    }
    for (let i = 0; i + 1 < rows.length; i++) {
      for (let j = 0; j + 1 < columns; j++) {
        const [a, b, c, d] = [first + i * columns + j, first + (i + 1) * columns + j, first + (i + 1) * columns + j + 1, first + i * columns + j + 1]
        if (side > 0) faces.quad(a, b, c, d)
        else faces.quad(a, d, c, b)
      }
    }
  }

  const sides = new Builder()
  for (const side of [1, -1]) {
    const first = sides.count
    for (const row of rows) {
      const v = side * row.half
      const normal = times(row.frame.left, side)
      sides.vertex(point(row, v, top), normal, row.s, v)
      sides.vertex(point(row, v, top - thickness), normal, row.s, v)
    }
    for (let i = 0; i + 1 < rows.length; i++) {
      const [upper, lower, nextUpper, nextLower] = [first + 2 * i, first + 2 * i + 1, first + 2 * i + 2, first + 2 * i + 3]
      if (side > 0) sides.quad(lower, upper, nextUpper, nextLower)
      else sides.quad(lower, nextLower, nextUpper, upper)
    }
  }
  if (!p.closed) {
    for (const [row, facing] of [[rows[0], -1], [rows[rows.length - 1], 1]] as const) {
      const normal = times(row.frame.forward, facing)
      const corner = (v: number, above: number) => sides.vertex(point(row, v, above), normal, row.s, v)
      const [rightTop, leftTop, leftBottom, rightBottom] = [corner(-row.half, top), corner(row.half, top), corner(row.half, top - thickness), corner(-row.half, top - thickness)]
      if (facing > 0) sides.quad(rightBottom, leftBottom, leftTop, rightTop)
      else sides.quad(rightBottom, rightTop, leftTop, leftBottom)
    }
  }

  const made = faces.done()
  const min = { x: Infinity, y: Infinity, z: Infinity }
  const max = { x: -Infinity, y: -Infinity, z: -Infinity }
  for (let i = 0; i < made.positions.length; i += 3) {
    const [x, y, z] = [made.positions[i], made.positions[i + 1], made.positions[i + 2]]
    ;[min.x, min.y, min.z] = [Math.min(min.x, x), Math.min(min.y, y), Math.min(min.z, z)]
    ;[max.x, max.y, max.z] = [Math.max(max.x, x), Math.max(max.y, y), Math.max(max.z, z)]
  }
  return {
    length: p.length,
    width: options.width,
    thickness,
    closed: p.closed,
    swapped,
    top,
    rows: rows.map(r => r.s),
    columns,
    faces: made,
    sides: sides.done(),
    bounds: { min, max },
  }
}
