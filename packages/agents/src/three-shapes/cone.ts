/**
 * THE CONE IN 3D: Zaza's shape (step 2 of the 3D plan, 2026-12-08). The SVG's cone (`agent-shape.ts`, `solidOf`), made
 * a real solid: its core — a cone, its tip and its base's rim — grown by the ball `RHO`, so its tip is a piece of a
 * sphere, its side is straight, its rim is a quarter-round and its base is flat, each running into the next with no
 * edge. Its sizes are the SVG's outer ones, a head's radius a unit.
 *
 * - **It is made as a lathe makes it**: one profile, from its tip down its side, round its rim and in across its base,
 *   turned round its upright. One point at its tip and one at the middle of its base, none doubled where a ring
 *   closes, so its normals show no seam.
 * - **Its face is where the SVG puts it**: on its front patch (`front`: a third of the way up its side, toward you),
 *   laid flat on the plane that touches it there, across and down its slope, the face's px a head's radius a unit. A
 *   point of its surface is laid by where it is on that plane; only what faces the front wears it.
 * - **It rests as the SVG settles it** (`press`). The SVG draws a shape in the room the sphere would take, so as the
 *   sphere settles, breathes, crouches and jiggles, the cone's picture is squashed with it, and it stands on the room's
 *   bottom. How squashed it is, is read straight from the SVG: its outline's height now over its height free, at the
 *   same turn (`freeOf`, the SVG's own picture of it). Here that squashes it about its base, and it swells to keep its
 *   volume, more low down than high up as jelly sags (`SAG`). Where it rests, its base is laid flat on the tile —
 *   all of it, if it is turned onto its rim, easing into a limit as the SVG's bend does (`BEND`) — and where its rim
 *   is pressed onto the tile it is rounded as softly as its material is (`RIM`). Its base stands where the SVG's
 *   picture's bottom stands: on the floor at rest, clear of it as it jumps, down through the opening as it dives.
 */
import { shapeFrame } from "../agent-shape.ts"
import type { SphereMotion } from "../sphere-motion.ts"
import type { Moment3D, Shape3D, Solid3D } from "./types.ts"

/** The SVG's cone (`solidOf("cone")`): its base's radius and half its height, outer, of a head's radius. */
const RADIUS = 1.14
const HALF = 1.05
/** How round its edges are: the ball its core is grown by, the SVG's `RHO`. */
const RHO = 0.11
/** How far up its side its face's patch is, of its height: the SVG's front `lift`. */
const FACE_UP = 0.36

/** Its slant, its core's tip and base, and its core's base's radius, as the SVG works them out. */
const SLANT = Math.hypot(2 * HALF, RADIUS)
const TIP = HALF - (RHO * SLANT) / RADIUS
const LOW = -HALF + RHO
const CORE = RADIUS - (RHO * (SLANT + RADIUS)) / (2 * HALF)
/** The way its side faces, out and up, in its profile: across, up. */
const SIDE = { r: (2 * HALF) / SLANT, y: RADIUS / SLANT }

/** Its face's patch: a point of its side, the way down its slope there, and the way it faces. */
const FRONT = { x: 0, y: -HALF + 2 * HALF * FACE_UP, z: RADIUS * (1 - FACE_UP) }
const DOWN = { x: 0, y: (-2 * HALF) / SLANT, z: RADIUS / SLANT }
const FACING = { x: 0, y: DOWN.z, z: -DOWN.y }

/** How far a point must face the way its front does to wear the face: so the face, laid flat, never wraps round to
 * where the cone turns away from it, as the SVG's flat face never does. */
const WEARS = 0.25

/** How many points round a ring; how far apart its rings are at most, of a head's radius; how many at least round
 * its tip and its rim, so each stays round. */
const ROUND = 128
const STEP = 0.03
const TIP_STEPS = 8
const RIM_STEPS = 16

/** How far over the floor line the SVG's picture of it rests, px: its seat. Read as on the floor. */
const SEAT_PX = 1.8
/** Over how much of its height, lifted off the floor, it stops settling: the SVG's `LETGO`. */
const LETGO = 0.3
/** How far its base is carried down onto the floor at most, where it is turned onto its rim, of its height: the SVG's
 * bend's limit (`SAG` in `agent-shape`), easing into it. */
const BEND = 0.1
/** How much more it swells low down than high up, a material at a time, of how much it is squashed: `three.ts`'s `SAG`
 * on the sphere, doubled for a squash rather than a sink. Provisional. */
const SAG = { ball: 0.3, jelly: 0.9, slime: 1.6 } as const
/** How round its rim is where it is pressed onto the floor, a material at a time, as `three.ts`'s `RIM` on the sphere;
 * reached once it is pressed `RIM_IN` heads into it. */
const RIM = { ball: 0.03, jelly: 0.11, slime: 0.2 } as const
const RIM_IN = 0.2
/** How far its rim is pressed into the floor by its weight, a material at a time, of how much it is squashed and its
 * height: its base's flat patch grows past its rim's round as it settles. Provisional. */
const PRESS = { ball: 0.1, jelly: 0.35, slime: 0.6 } as const

/** A point of its profile, about its middle: how far out and how high, and the way it faces there. */
type Profile = { r: number; y: number; nr: number; ny: number }[]

/** Its profile from its tip to the middle of its base: the tip's ball, the side, the rim's quarter-round, the base. */
function profileOf(): Profile {
  const out: Profile = []
  const steps = (length: number, least = 1) => Math.max(least, Math.ceil(length / STEP))
  const top = Math.atan2(SIDE.r, SIDE.y)
  // Its tip: the ball, from straight up round to the way its side faces.
  const tip = steps(RHO * top, TIP_STEPS)
  for (let i = 0; i <= tip; i++) {
    const a = (top * i) / tip
    out.push({ r: RHO * Math.sin(a), y: TIP + RHO * Math.cos(a), nr: Math.sin(a), ny: Math.cos(a) })
  }
  // Its side: straight, from the tip's ball to the rim's.
  const from = { r: RHO * SIDE.r, y: TIP + RHO * SIDE.y }
  const to = { r: CORE + RHO * SIDE.r, y: LOW + RHO * SIDE.y }
  const side = steps(Math.hypot(to.r - from.r, to.y - from.y))
  for (let i = 1; i <= side; i++) {
    const t = i / side
    out.push({ r: from.r + (to.r - from.r) * t, y: from.y + (to.y - from.y) * t, nr: SIDE.r, ny: SIDE.y })
  }
  // Its rim: the quarter-round from the way its side faces to straight down.
  const rim = steps(RHO * (Math.PI - top), RIM_STEPS)
  for (let i = 1; i <= rim; i++) {
    const a = top + ((Math.PI - top) * i) / rim
    out.push({ r: CORE + RHO * Math.sin(a), y: LOW + RHO * Math.cos(a), nr: Math.sin(a), ny: Math.cos(a) })
  }
  // Its base: flat, in to its middle.
  const base = steps(CORE)
  for (let i = 1; i <= base; i++) out.push({ r: CORE * (1 - i / base), y: -HALF, nr: 0, ny: -1 })
  return out
}

/** What the press needs of a solid, worked out once: its volume, and room to turn its points in. */
const MADE = new WeakMap<Solid3D, { volume: number; turned: Float32Array }>()

function build(): Solid3D {
  const profile = profileOf()
  const rings = profile.length - 1
  const base: number[] = []
  const rest: number[] = []
  // A point, and where the face lays it: across and up its front's plane, and how far it faces the front.
  const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    base.push(x, y, z)
    const [dx, dy, dz] = [x - FRONT.x, y - FRONT.y, z - FRONT.z]
    rest.push(dx, -(dx * DOWN.x + dy * DOWN.y + dz * DOWN.z), nx * FACING.x + ny * FACING.y + nz * FACING.z - WEARS)
  }
  put(0, profile[0]!.y, 0, 0, 1, 0)
  for (let i = 1; i < rings; i++) {
    const p = profile[i]!
    for (let j = 0; j < ROUND; j++) {
      const phi = (2 * Math.PI * j) / ROUND
      const [s, c] = [Math.sin(phi), Math.cos(phi)]
      put(p.r * s, p.y, p.r * c, p.nr * s, p.ny, p.nr * c)
    }
  }
  put(0, profile[rings]!.y, 0, 0, -1, 0)
  // Its triangles, wound as the sphere's are, so each faces out.
  const at = (i: number, j: number) => 1 + (i - 1) * ROUND + (((j % ROUND) + ROUND) % ROUND)
  const bottom = 1 + (rings - 1) * ROUND
  const index: number[] = []
  for (let j = 0; j < ROUND; j++) index.push(0, at(1, j), at(1, j + 1))
  for (let i = 1; i < rings - 1; i++) {
    for (let j = 0; j < ROUND; j++) index.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1))
  }
  for (let j = 0; j < ROUND; j++) index.push(at(rings - 1, j), bottom, at(rings - 1, j + 1))
  const solid: Solid3D = { base: new Float32Array(base), rest: new Float32Array(rest), index }
  MADE.set(solid, { volume: volumeOf(solid.base, index), turned: new Float32Array(base.length) })
  return solid
}

/** How much a closed solid holds, its triangles facing out. */
export function volumeOf(points: ArrayLike<number>, index: readonly number[]): number {
  let v = 0
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3]
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [points[a]!, points[a + 1]!, points[a + 2]!, points[b]!, points[b + 1]!, points[b + 2]!, points[c]!, points[c + 1]!, points[c + 2]!]
    v += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx)
  }
  return v / 6
}

/** The SVG's picture of it free — in a room the sphere's own size, at this turn — its height and its middle across, of a
 * head's radius: what its squash is measured against. Worked out once a turn. */
const FREE = new Map<string, number>()
export function freeOf(turn: { x: number; y: number; z: number }): number {
  const key = `${turn.x} ${turn.y} ${turn.z}`
  const known = FREE.get(key)
  if (known !== undefined) return known
  // Big, so the SVG's rounding to a tenth of a px is nothing.
  const R = 1000
  const drawn = shapeFrame("cone", { x: 0, y: 0, w: 2 * R, h: 2 * R }, R, turn)
  const tall = drawn ? spanOf(drawn.outline).h / R : 2
  if (FREE.size > 64) FREE.clear()
  FREE.set(key, tall)
  return tall
}

/** How far a path's points reach, px: its middle across and its height. */
export function spanOf(d: string): { x: number; y: number; w: number; h: number } {
  const n = (d.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number)
  let [x0, x1, y0, y1] = [Infinity, -Infinity, Infinity, -Infinity]
  for (let i = 0; i + 1 < n.length; i += 2) {
    x0 = Math.min(x0, n[i]!)
    x1 = Math.max(x1, n[i]!)
    y0 = Math.min(y0, n[i + 1]!)
    y1 = Math.max(y1, n[i + 1]!)
  }
  return Number.isFinite(x0) ? { x: (x0 + x1) / 2, y: y1, w: x1 - x0, h: y1 - y0 } : { x: 0, y: 0, w: 0, h: 0 }
}

/** The radius a round head swells to, pressed onto a floor `high` below its centre: `three.ts`'s, which reads where the
 * head stands from the outline's top as the sphere's. Here it says where the SVG's top is about the head. */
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

/** Where the SVG's picture of it is this moment, about the head `three.ts` places (y up, heads): its top, its bottom
 * and its middle across; the floor, unless it is diving; and how squashed it is, its height over its height free. */
export function pictureOf({ frame, m, high, diving }: Moment3D) {
  const R = frame.head?.r ?? 1
  const span = spanOf(frame.body)
  // `three.ts` stands the head `high` over the floor where the outline's top is `high` and a swollen sphere's radius
  // over it, or 1 under it while it dives: so the top is that radius over the head.
  const top = diving ? 1 : swollen(high)
  const tall = span.h / R
  return {
    top,
    // Its picture rests a seat's px over the floor line: that is on it.
    bottom: top - tall - SEAT_PX / R,
    across: (span.x - (frame.head?.x ?? span.x)) / R,
    floor: diving ? null : -high,
    squash: Math.max(0.4, Math.min(1.6, tall / freeOf({ x: m.rotateX, y: m.rotateY, z: m.rotateZ }))),
  }
}

type Body = keyof typeof SAG
const bodyOf = (m: SphereMotion): Body => (m.body in SAG ? m.body : "jelly") as Body

function press(out: Float32Array, solid: Solid3D, moment: Moment3D) {
  const { m } = moment
  const made = MADE.get(solid) ?? { volume: volumeOf(solid.base, solid.index), turned: new Float32Array(solid.base.length) }
  MADE.set(solid, made)
  const body = bodyOf(m)
  const pic = pictureOf(moment)
  const q = pic.squash
  const p = made.turned
  const b = solid.base
  const n = b.length

  // Turned in the SVG's order: Y, then X, then Z, about its middle.
  const [ax, ay, az] = [m.rotateX, m.rotateY, m.rotateZ].map((d) => (d * Math.PI) / 180) as [number, number, number]
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
  // A point's turn, as the sum of what each of its parts turns to.
  const X = { x: cy * cz - sy * sx * sz, y: cy * sz + sy * sx * cz, z: -sy * cx }
  const Y = { x: -cx * sz, y: cx * cz, z: sx }
  const Z = { x: sy * cz + cy * sx * sz, y: sy * sz - cy * sx * cz, z: cy * cx }
  let [low, high] = [Infinity, -Infinity]
  for (let i = 0; i < n; i += 3) {
    const [x0, y0, z0] = [b[i]!, b[i + 1]!, b[i + 2]!]
    const y = X.y * x0 + Y.y * y0 + Z.y * z0
    p[i] = X.x * x0 + Y.x * y0 + Z.x * z0
    p[i + 1] = y
    p[i + 2] = X.z * x0 + Y.z * y0 + Z.z * z0
    if (y < low) low = y
    if (y > high) high = y
  }
  const tall = high - low
  const height = tall * q
  // It swells about its upright through where its weight is: a quarter of the way up a cone.
  const middle = -HALF + HALF / 2
  const [mx, mz] = [Y.x * middle, Y.z * middle]

  // How far it rests: fully on the floor, letting go as its picture rises off it; never while it dives.
  const clear = pic.floor === null ? 0 : Math.max(0, pic.bottom - pic.floor)
  const rests = pic.floor === null ? 0 : Math.max(0, Math.min(1, 1 - clear / (LETGO * height)))
  // Squashed, it sags: fuller low down.
  const sag = SAG[body] * Math.max(0, 1 - q)
  // Where it rests its base is laid on the floor: turned onto its rim, as much of its base as stands over its lowest
  // point is carried down, easing into the SVG's limit; and its rim is pressed into it as far as its weight says. It
  // stands as tall as the SVG says all the same: what is laid on the floor is made up over it.
  const limit = BEND * height
  const tilt = limit * Math.tanh((2 * (Y.y * -HALF - low) * q) / limit)
  const sink = rests * (tilt + PRESS[body] * Math.max(0, 1 - q) * height)
  const k = RIM[body] * Math.min(1, sink / RIM_IN) ** 2
  const soft = (s: number) => (s + Math.sqrt(s * s + k * k)) / 2
  const under = soft(-sink)
  const up = sink > 0 ? height / (soft(height - sink) - under) : 1
  for (let i = 0; i < n; i += 3) {
    const h = (p[i + 1]! - low) / tall
    const g = 1 + sag * (1 - h)
    p[i] = mx + (p[i]! - mx) * g
    p[i + 2] = mz + (p[i + 2]! - mz) * g
    p[i + 1] = sink > 0 ? (soft(h * height - sink) - under) * up : h * height
  }
  // It keeps its volume: as much wider as it has lost, about the same upright.
  const wide = Math.sqrt(made.volume / Math.max(1e-6, volumeOf(p, solid.index)))
  // Its base where the SVG's picture's bottom is — on the floor while it rests — and its middle across where the
  // picture's is.
  const floor = pic.floor === null ? pic.bottom : pic.floor + clear
  let [x0, x1] = [Infinity, -Infinity]
  for (let i = 0; i < n; i += 3) {
    const x = mx + (p[i]! - mx) * wide
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    out[i] = x
    out[i + 1] = floor + p[i + 1]!
    out[i + 2] = mz + (p[i + 2]! - mz) * wide
  }
  const shift = pic.across - (x0 + x1) / 2
  for (let i = 0; i < n; i += 3) out[i] = out[i]! + shift
}

export const cone: Shape3D | null = { build, press }
