/**
 * THE CUBE IN 3D (step 2 of the 3D plan, 2026-12-08): Kino's shape, the SVG's cube (`agent-shape.ts`) made solid.
 *
 * - **Its solid is the SVG's**: a core cube grown by a ball `RHO` wide (the Minkowski sum), so every face is flat, every
 *   edge a quarter-round and every corner a piece of a sphere, as big as the SVG makes it against the sphere (`H`). It is
 *   one surface, no point doubled where its faces meet, so its normals show no seam: a box's surface, each point carried
 *   onto the rounded solid from the core point nearest it, its edges' points spaced evenly round their quarter-rounds.
 * - **Its face is where the SVG lays it** (`front` in `agent-shape`: the middle of its front face, its across and its
 *   down the solid's x and −y, a head's radius a unit of the face's own px): so `rest` is where a point is across and up
 *   its front, and over 0 only on its front and the front of its rounded rims.
 * - **It takes the room the SVG gives it.** The SVG draws the cube in the room the sphere would take — settled, breathing,
 *   crouched, squashed, stretched — squashing its picture to that room (`shapeFrame`). How tall the frame's outline is,
 *   against how tall the unsquashed cube's picture is through the same camera at the same turn, is how far it is
 *   squashed: here it is squashed as far, and fuller across and back to keep its volume, as the 3D sphere is.
 * - **It rests where the SVG rests it.** Its lowest point stands on the floor while the SVG's stands on its nest's —
 *   the SVG seats it `SEAT` px over the ring — and as far over it as the SVG's is when it leaves it. Its centre across is
 *   the room's, as the SVG's picture's is.
 * - **It settles as the SVG settles it** (`bendOf`): where its underside stands clear of the floor — turned, its front
 *   tipped up off it — it sags down toward it, at most `SAG` of its height and easing into that, the sag fading up its
 *   body so its top stays as it was; and it lets go as it rises off the floor (`LETGO`).
 * - **Diving**, it is as it rests, going down through its opening: the SVG's dive moves its resting frame.
 *
 * `three.ts` turns it, stands its head over the floor (`Moment3D.high`, worked out as the sphere's), springs it as it
 * moves, and paints it; here it is only made and pressed.
 */
import type { Moment3D, Shape3D, Solid3D } from "./types.ts"

/** Half its size, of a head's radius: the SVG's (`agent-shape`, `solidOf("cube")`). */
export const H = 0.58
/** How round its edges are: the ball its core is grown by, of a head's radius (`agent-shape`, `RHO`). */
export const RHO = 0.11
/** Its core's half size. */
const C = H - RHO
/** How many pieces each face's flat part is cut in, each way. */
const FLAT = 12
/** How many pieces each half of a quarter-round is cut in, a face's side of it: 16 a quarter-round, under 6° each. */
const ROUND = 8
/** The camera the SVG sees a cube through (`agent-shape`, `VIEWS.cube`): right of and over its middle, in front. */
const VIEW = { x: 1.7, y: 1.6, d: 4.6 }
/** How far over the ring its underside is seated, px: the SVG's (`agent-shape`, `SEAT`). */
const SEAT = 1.8
/** How far at most a part standing clear of the floor sags onto it, of its height (`agent-shape`, `SAG`). */
const SAG = 0.1
/** How far up its body the sag fades out, of its height (`agent-shape`, `FADE`). */
const FADE = 0.9
/** Over how much of its height, lifted off the floor, it stops settling (`agent-shape`, `LETGO`). */
const LETGO = 0.3

export const cube: Shape3D = {
  build: () => cubeSolid(),
  press: pressCube,
}

// ── its solid ───────────────────────────────────────────────────────────────────────────────────────────────────

/**
 * Where a box's surface is, along one of its sides, at mark `i` of `n`: from −H to H, its flat part evenly, and each end
 * the run onto its quarter-round, so that carried onto the rounded solid its points are evenly round it.
 */
function markOf(i: number, n: number): number {
  if (i < ROUND) return -(C + RHO * Math.tan(((ROUND - i) / ROUND) * (Math.PI / 4)))
  if (i > n - ROUND) return C + RHO * Math.tan(((i - (n - ROUND)) / ROUND) * (Math.PI / 4))
  return -C + (2 * C * (i - ROUND)) / FLAT
}

/** A point of the box's surface carried onto the rounded solid: its core's nearest point, and `RHO` out from it. */
function rounded(q: [number, number, number]): [number, number, number] {
  const core = q.map((s) => Math.max(-C, Math.min(C, s))) as [number, number, number]
  const d = [q[0] - core[0], q[1] - core[1], q[2] - core[2]]
  const l = Math.hypot(d[0]!, d[1]!, d[2]!) || 1
  return [core[0] + (RHO * d[0]!) / l, core[1] + (RHO * d[1]!) / l, core[2] + (RHO * d[2]!) / l]
}

/**
 * The cube: the box's six faces, each a grid, carried onto the rounded solid, one point where faces share one; its
 * triangles facing out. Its face is laid by where a point is across and up its front, over 0 where it faces front.
 */
export function cubeSolid(): Solid3D {
  const n = FLAT + 2 * ROUND
  const at = new Map<number, number>()
  const base: number[] = []
  const rest: number[] = []
  const index: number[] = []
  /** The point at marks (i, j, k) of the box's surface, made once. */
  const point = (i: number, j: number, k: number) => {
    const key = (i * (n + 1) + j) * (n + 1) + k
    const made = at.get(key)
    if (made !== undefined) return made
    const p = rounded([markOf(i, n), markOf(j, n), markOf(k, n)])
    const id = base.length / 3
    base.push(...p)
    // Across and up its front as the face's canvas is laid; over 0 on its front and its rims' fronts only.
    rest.push(p[0], p[1], (p[2] - C) / RHO)
    at.set(key, id)
    return id
  }
  // Each face: the axis it is across, the two it spans, and which end of it.
  for (const axis of [0, 1, 2] as const) {
    for (const end of [0, n]) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3]
      const mark = (a: number, b: number) => {
        const ijk = [0, 0, 0]
        ijk[axis] = end
        ijk[u] = a
        ijk[v] = b
        return point(ijk[0]!, ijk[1]!, ijk[2]!)
      }
      for (let a = 0; a < n; a++) {
        for (let b = 0; b < n; b++) {
          const [p00, p10, p11, p01] = [mark(a, b), mark(a + 1, b), mark(a + 1, b + 1), mark(a, b + 1)]
          // Cut along the diagonal that keeps a corner's rim even, and turned to face out.
          const tris = (a < n / 2) === (b < n / 2) ? [[p00, p10, p11], [p00, p11, p01]] : [[p00, p10, p01], [p10, p11, p01]]
          for (const t of tris) index.push(...facingOut(base, t as [number, number, number]))
        }
      }
    }
  }
  // Flat-sided, so toned all over by the way it faces, as the SVG tones a cube, measured from its front's.
  return { base: new Float32Array(base), rest: new Float32Array(rest), index, facing: new Float32Array(base.length / 3).fill(1), front: [0, 0, 1] }
}

/** A triangle of the solid, turned so it goes round anticlockwise seen from outside (its normal away from the middle). */
function facingOut(p: number[], [a, b, c]: [number, number, number]): [number, number, number] {
  const v = (i: number) => [p[3 * i]!, p[3 * i + 1]!, p[3 * i + 2]!]
  const [A, B, Cc] = [v(a), v(b), v(c)]
  const e1 = [B[0]! - A[0]!, B[1]! - A[1]!, B[2]! - A[2]!]
  const e2 = [Cc[0]! - A[0]!, Cc[1]! - A[1]!, Cc[2]! - A[2]!]
  const nrm = [e1[1]! * e2[2]! - e1[2]! * e2[1]!, e1[2]! * e2[0]! - e1[0]! * e2[2]!, e1[0]! * e2[1]! - e1[1]! * e2[0]!]
  const mid = [A[0]! + B[0]! + Cc[0]!, A[1]! + B[1]! + Cc[1]!, A[2]! + B[2]! + Cc[2]!]
  return nrm[0]! * mid[0]! + nrm[1]! * mid[1]! + nrm[2]! * mid[2]! >= 0 ? [a, b, c] : [a, c, b]
}

// ── pressed ─────────────────────────────────────────────────────────────────────────────────────────────────────

/** A turn as `three.ts` and the SVG turn a point: Y, then X, then Z, degrees. */
export function turner(xDeg: number, yDeg: number, zDeg: number) {
  const [ax, ay, az] = [xDeg, yDeg, zDeg].map((d) => (d * Math.PI) / 180) as [number, number, number]
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
  return (x0: number, y0: number, z0: number): [number, number, number] => {
    const x1 = x0 * cy + z0 * sy
    const z1 = -x0 * sy + z0 * cy
    const y2 = y0 * cx - z1 * sx
    const z2 = y0 * sx + z1 * cx
    return [x1 * cz - y2 * sz, x1 * sz + y2 * cz, z2]
  }
}

/** How tall the unsquashed cube, turned, is in the SVG's picture, heads: as its camera sees it. Kept a turn at a time. */
const pictures = new Map<string, number>()
export function pictureTall(base: Float32Array, xDeg: number, yDeg: number, zDeg: number): number {
  const key = `${xDeg} ${yDeg} ${zDeg}`
  const made = pictures.get(key)
  if (made !== undefined) return made
  const turn = turner(xDeg, yDeg, zDeg)
  let [lo, hi] = [Infinity, -Infinity]
  for (let i = 0; i < base.length; i += 3) {
    const [, y, z] = turn(base[i]!, base[i + 1]!, base[i + 2]!)
    const seen = VIEW.y + (y - VIEW.y) * (VIEW.d / Math.max(0.2, VIEW.d - z))
    lo = Math.min(lo, seen)
    hi = Math.max(hi, seen)
  }
  if (pictures.size > 64) pictures.clear()
  pictures.set(key, hi - lo)
  return hi - lo
}

/** An outline's extent, px: its points' least and most across and down. */
export function extentOf(d: string): { x0: number; x1: number; y0: number; y1: number } | null {
  const n = d.match(/-?\d*\.?\d+(?:e-?\d+)?/g)
  if (!n || n.length < 4) return null
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
  for (let i = 0; i + 1 < n.length; i += 2) {
    const [x, y] = [Number(n[i]), Number(n[i + 1])]
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  }
  return { x0, x1, y0, y1 }
}

/** The radius a round head of radius 1 swells to, pressed onto a floor `high` below its centre, keeping its volume:
 * `three.ts`'s, so its `high` can be read back as how far over the floor the outline's top stands. */
function swollen(high: number): number {
  if (high >= 1) return 1
  const whole = 4 / 3
  const kept = (r: number) => (4 / 3) * r ** 3 - ((r - high) ** 2 * (3 * r - (r - high))) / 3
  let [lo, hi] = [1, 3]
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2
    if (kept(mid) < whole) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** How far over the floor the top of the SVG's outline stands, heads, from the `high` `three.ts` worked out from it. */
export const topOfHigh = (high: number) => (high >= 1 ? high + 1 : high + swollen(high))

const clamp01 = (n: number) => Math.min(1, Math.max(0, n))

/**
 * How the SVG has the cube at a moment, in heads: how far it is squashed (`tall`, 1 as made), where its lowest point is
 * from the head `three.ts` stands (`bottom`), how far it rests on the floor (`rests`, 1 down on it, 0 let go), and how
 * far its middle across is from the head (`across`).
 */
export function roomOf(moment: Moment3D, tallPicture: number) {
  const { frame, diving } = moment
  const R = frame.head?.r ?? 0
  const box = frame.shape && R > 0 ? extentOf(frame.body) : null
  const seat = R > 0 ? SEAT / R : 0
  // How tall its outline is, heads: the picture squashed to the room, its lowest point seated over the ring.
  const T = box ? (box.y1 - box.y0) / R : tallPicture
  // How far its outline's lowest point stands over the floor, heads; while it rests, the seat. Pressed flat past what
  // `high` can say, it rests.
  const over = diving ? seat : moment.high <= 0.0201 ? seat : topOfHigh(moment.high) - T
  // The seat, while it rests in its nest; none once it is clear of it.
  const lift = box && frame.opening ? seat * clamp01((2 * seat - over) / seat) : 0
  const tall = Math.max(0.2, (T + lift) / tallPicture)
  const clear = diving ? 0 : Math.max(0, over - lift)
  // Diving, `three.ts` stands its head a head under the outline's top; else `high` over the floor.
  const bottom = diving ? 1 - T - lift : clear - moment.high
  const across = box && frame.head ? ((box.x0 + box.x1) / 2 - frame.head.x) / R : 0
  return { tall, bottom, clear, across }
}

/** The cube for this moment: turned, squashed to its room keeping its volume, settled, and stood where the SVG stands it. */
export function pressCube(out: Float32Array, solid: Solid3D, moment: Moment3D) {
  const { m } = moment
  const base = solid.base
  const room = roomOf(moment, pictureTall(base, m.rotateX, m.rotateY, m.rotateZ))
  const ky = room.tall
  const k = 1 / Math.sqrt(ky)
  const turn = turner(m.rotateX, m.rotateY, m.rotateZ)
  // Turned and squashed, in its own place: lowest and highest.
  let [lowest, highest] = [Infinity, -Infinity]
  for (let i = 0; i < base.length; i += 3) {
    const [x, y, z] = turn(base[i]!, base[i + 1]!, base[i + 2]!)
    out[i] = x * k
    out[i + 1] = y * ky
    out[i + 2] = z * k
    lowest = Math.min(lowest, out[i + 1]!)
    highest = Math.max(highest, out[i + 1]!)
  }
  const tall = highest - lowest
  // Its underside: over each place across and back, the lowest of the faces that face down, as the box's planes are
  // squashed. Turned, some of it stands clear of the floor; it sags toward it as far as it rests.
  const rests = moment.diving ? 1 : clamp01(1 - room.clear / (LETGO * tall))
  const sag = SAG * tall
  const planes: [number, number, number][] = []
  if (rests > 0) {
    for (const [ax, s] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]] as const) {
      const n = turn(ax === 0 ? s : 0, ax === 1 ? s : 0, ax === 2 ? s : 0)
      // Facing down: its plane n · (x/k, y/ky, z/k) = H, as how high it is over each place.
      if (n[1] < -1e-6) planes.push([n[0] / k, n[1] / ky, n[2] / k])
    }
  }
  for (let i = 0; i < base.length; i += 3) {
    let y = out[i + 1]!
    if (planes.length) {
      const [x, z] = [out[i]!, out[i + 2]!]
      let under = -Infinity
      for (const [a, b, c] of planes) under = Math.max(under, (H - a * x - c * z) / b)
      const clearOf = under - lowest
      if (clearOf > 1e-6) {
        const fade = clamp01(1 - (y - under) / (FADE * tall))
        y -= sag * Math.tanh(clearOf / sag) * rests * fade
      }
    }
    out[i] = out[i]! + room.across
    out[i + 1] = y - lowest + room.bottom
  }
}
