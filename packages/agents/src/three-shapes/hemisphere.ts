/**
 * The hemisphere in 3D: Lola's shape, the SVG's own solid (`agent-shape.ts`, `hemisphere`), made whole.
 *
 * - **Its solid is the SVG's.** A dome 1.24 heads in radius, its middle at its centre, its base half that below, grown
 *   by the SVG's ball (`RHO`) so its rim is a quarter-round and nothing is sharp: the dome is the sphere the core was cut
 *   from, from a little over its middle up; the rim the ball rolled round the cut; the base the cut, moved down. Made as
 *   one surface of revolution, top to base, one point at its top and one at the middle of its base and none doubled, so
 *   its normals show no seam. Seen through the SVG's camera it is the SVG's picture (`three-hemisphere.test.mjs`).
 * - **Its face is where the SVG lays it**: the front patch a quarter of the way up the dome's front (25°), its
 *   across and up the patch's, so a point's `rest` is where it is from that patch, laid flat as the SVG lays the face.
 * - **It rests under its weight as the SVG settles it.** The SVG puts the shape in the room its sphere would take,
 *   settled, breathing, crouched or landing, and squashes its picture with it; `three.ts` reads how tall that picture
 *   stands (`high`, as a sphere). Here that is read back: how tall its picture stands, of how tall it stands unpressed
 *   (`top0`), is how far it is pressed down, about its base on the tile; and how much taller is how far it is lifted
 *   off it. Pressed, it keeps its volume: it spreads, more low down than high up as a soft thing sags (`SAG`), and its
 *   rim rounds softer (`RIM`), each by its material — slime pools most. Lifted, it is the solid again, and the give
 *   spring and the dive in `three.ts` stretch, wobble and move it as they do the sphere: its base stands where the
 *   SVG's picture stands lowest, so it lands on its base, and stretches about it.
 * - **It stands where the SVG's does.** `three.ts` places it by its face's patch, which a turn moves off its middle;
 *   so its middle across is put where the SVG's outline has its middle, and its face lands where the turn takes it.
 */
import { shapeFrame, type ShapeTurn } from "../agent-shape.ts"
import type { SphereMotion } from "../sphere-motion.ts"
import type { Moment3D, Shape3D, Solid3D } from "./types.ts"

/** The SVG's hemisphere (`agent-shape.ts`): the dome's radius, in heads, its base half that under its middle, and
 * the ball its edges are grown by. Change them there, change them here. */
const DOME = 1.24
const LOW = -DOME / 2
const RHO = 0.11
/** Where its face goes: how far up the dome's front, as the SVG says (`front`). */
const FRONT = (25 * Math.PI) / 180
/** How many rings it is made of, top to base — down its dome, round its rim, in across its base — and how many points
 * round a ring. */
const RINGS = { dome: 72, rim: 28, base: 14 } as const
const ROUND = 128
/**
 * Up to where on the dome a softer rim may reach, as it rounds: under it the dome gives way to the rim; over it, where
 * the face is, nothing moves.
 */
const STILL = (18 * Math.PI) / 180
/** How round its rim is where it rests, pressed, a material at a time: the SVG's ball, as round as jelly settles and
 * slime pools. Provisional. */
const RIM = { ball: RHO, jelly: 0.16, slime: 0.22 } as const
/** How far it must be pressed, of its height, before its rim is as soft as its material makes it. */
const RIM_IN = 0.15
/** How much more it spreads at its base than at its top as it is pressed, a material at a time, of how far it is
 * pressed. Provisional. */
const SAG = { ball: 0.3, jelly: 0.7, slime: 1.1 } as const
/** The least it is ever pressed to, of its height. */
const FLATTEST = 0.35

type Body = keyof typeof RIM
/** One ring's place on its outline: which part it is on, and how far along it, 0 to 1, top to base. */
type Ring = { part: "dome" | "rim" | "base"; u: number }

/** The rings, top to base, with its top and the middle of its base the single points at either end. */
const RINGS_OF: Ring[] = [
  { part: "dome", u: 0 },
  ...Array.from({ length: RINGS.dome }, (_, i): Ring => ({ part: "dome", u: (i + 1) / RINGS.dome })),
  ...Array.from({ length: RINGS.rim }, (_, i): Ring => ({ part: "rim", u: (i + 1) / RINGS.rim })),
  ...Array.from({ length: RINGS.base }, (_, i): Ring => ({ part: "base", u: (i + 1) / RINGS.base })),
]

/**
 * Where a ring is on the outline, its rim rounded `rho`: how far out (`r`) and up (`y`), and the way it faces there
 * (`nr` out, `ny` up). The dome is the whole one's, from its top down to where the rim takes over — the dome cut a
 * little over its middle (`phi0`) and grown by `rho` — fixed down to `STILL`, and under it eased down to the rim; the
 * rim a quarter-round and more about the cut's edge, from the dome's way round to straight down; the base flat.
 */
function onOutline(ring: Ring, rho: number) {
  const rc = DOME - rho
  const phi0 = Math.asin(rho / rc)
  const q = rc * Math.cos(phi0)
  if (ring.part === "dome") {
    // How far down the dome it is, at the SVG's rim; where that is under `STILL`, eased onto what is left of the dome.
    const a = Math.PI / 2 - ring.u * (Math.PI / 2 - Math.asin(RHO / (DOME - RHO)))
    const p = a >= STILL ? a : phi0 + ((a - Math.asin(RHO / (DOME - RHO))) / (STILL - Math.asin(RHO / (DOME - RHO)))) * (STILL - phi0)
    return { r: DOME * Math.cos(p), y: LOW + DOME * Math.sin(p), nr: Math.cos(p), ny: Math.sin(p) }
  }
  if (ring.part === "rim") {
    const a = phi0 - ring.u * (phi0 + Math.PI / 2)
    return { r: q + rho * Math.cos(a), y: LOW + rho + rho * Math.sin(a), nr: Math.cos(a), ny: Math.sin(a) }
  }
  return { r: q * (1 - ring.u), y: LOW, nr: 0, ny: -1 }
}

/** The way round a ring a point is, as the sphere's, 0 toward you: its sine and cosine. */
const SIN = Array.from({ length: ROUND }, (_, j) => Math.sin((2 * Math.PI * j) / ROUND))
const COS = Array.from({ length: ROUND }, (_, j) => Math.cos((2 * Math.PI * j) / ROUND))

/** Its points as `onOutline` puts them, rim `rho`, into `out`: its top, each ring round, the middle of its base. */
function lay(out: Float32Array, rho: number) {
  let k = 0
  RINGS_OF.forEach((ring, i) => {
    const o = onOutline(ring, rho)
    const n = i === 0 || i === RINGS_OF.length - 1 ? 1 : ROUND
    for (let j = 0; j < n; j++) {
      out[k++] = o.r * SIN[j]!
      out[k++] = o.y
      out[k++] = o.r * COS[j]!
    }
  })
}

/** Its volume: the solid's, from its triangles. */
function volumeOf(points: Float32Array, index: readonly number[]) {
  let v = 0
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t]! * 3
    const b = index[t + 1]! * 3
    const c = index[t + 2]! * 3
    const bx = points[b]!
    const by = points[b + 1]!
    const bz = points[b + 2]!
    const cx = points[c]!
    const cy = points[c + 1]!
    const cz = points[c + 2]!
    v += points[a]! * (by * cz - bz * cy) + points[a + 1]! * (bz * cx - bx * cz) + points[a + 2]! * (bx * cy - by * cx)
  }
  return v / 6
}

/** Its solid, as the SVG's: made once. */
function build(): Solid3D {
  const count = 2 + (RINGS_OF.length - 2) * ROUND
  const base = new Float32Array(count * 3)
  lay(base, RHO)
  // What its face is laid by: where a point is from the front patch, across and up it, laid flat as the SVG lays the
  // face; over 0 where it faces the patch's way, so the face is on its front alone.
  const at = { y: LOW + DOME * Math.sin(FRONT), z: DOME * Math.cos(FRONT) }
  const up = { y: Math.cos(FRONT), z: -Math.sin(FRONT) }
  const normal = { y: Math.sin(FRONT), z: Math.cos(FRONT) }
  const rest = new Float32Array(count * 3)
  let k = 0
  RINGS_OF.forEach((ring, i) => {
    const o = onOutline(ring, RHO)
    const n = i === 0 || i === RINGS_OF.length - 1 ? 1 : ROUND
    for (let j = 0; j < n; j++, k += 3) {
      const [x, y, z] = [base[k]!, base[k + 1]!, base[k + 2]!]
      rest[k] = x
      rest[k + 1] = (y - at.y) * up.y + (z - at.z) * up.z
      rest[k + 2] = o.ny * normal.y + o.nr * COS[j]! * normal.z
    }
  })
  // Its triangles, wound as the sphere's: a fan from its top, bands between rings, a fan into the middle of its base.
  const rings = RINGS_OF.length - 2
  const ringAt = (i: number, j: number) => 1 + (i - 1) * ROUND + (((j % ROUND) + ROUND) % ROUND)
  const bottom = count - 1
  const index: number[] = []
  for (let j = 0; j < ROUND; j++) index.push(0, ringAt(1, j), ringAt(1, j + 1))
  for (let i = 1; i < rings; i++) {
    for (let j = 0; j < ROUND; j++) index.push(ringAt(i, j), ringAt(i + 1, j), ringAt(i + 1, j + 1), ringAt(i, j), ringAt(i + 1, j + 1), ringAt(i, j + 1))
  }
  for (let j = 0; j < ROUND; j++) index.push(ringAt(rings, j), bottom, ringAt(rings, j + 1))
  const solid = { base, rest, index }
  VOLUME.set(solid, volumeOf(base, index))
  return solid
}

const VOLUME = new WeakMap<Solid3D, number>()
const TALL = new Map<string, number>()

/**
 * How tall the SVG's picture of it stands, unpressed, turned `turn`, in heads: its lowest point to its highest as the
 * SVG's camera sees it, in the room an unpressed sphere takes. What `three.ts` reads of a moment is measured against it.
 */
export function top0(turn: ShapeTurn): number {
  const key = `${turn.x} ${turn.y} ${turn.z}`
  const known = TALL.get(key)
  if (known !== undefined) return known
  const unit = 1000
  const drawn = shapeFrame("hemisphere", { x: 0, y: 0, w: 2 * unit, h: 2 * unit }, unit, turn)
  const ys = (drawn?.outline.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 1)
  const tall = ys.length ? (Math.max(...ys) - Math.min(...ys)) / unit : 2
  TALL.set(key, tall)
  return tall
}

/** How tall `three.ts` read its picture as standing over the floor, heads, from the `high` it worked out as a sphere's. */
export function topOf(high: number): number {
  return high >= 1 ? high + 1 : high + swollen(high)
}

/** As `three.ts`'s: the radius a round head of radius 1 swells to, pressed onto a floor `high` below its centre. */
function swollen(high: number): number {
  if (high >= 1) return 1
  const kept = (r: number) => (4 / 3) * r ** 3 - ((r - high) ** 2 * (3 * r - (r - high))) / 3
  let [lo, hi] = [1, 3]
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2
    if (kept(mid) < 4 / 3) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}

/** How it is pressed at a moment: its height, of its own (1 unpressed), and how far its base is lifted off the floor. */
export function pressOf(high: number, turn: ShapeTurn): { squash: number; lift: number } {
  const top = topOf(high)
  const tall = top0(turn)
  return { squash: Math.max(FLATTEST, Math.min(1, top / tall)), lift: Math.max(0, top - tall) }
}

/**
 * Its points this moment: its rim rounded by how pressed it is, turned as its look says (Y, then X, then Z), pressed
 * down about its lowest point, spread to keep its volume — more at its base, as slime sags — and stood on the floor
 * `high` under its centre, or lifted off it.
 */
function press(out: Float32Array, solid: Solid3D, moment: Moment3D) {
  const m: Pick<SphereMotion, "body" | "rotateX" | "rotateY" | "rotateZ"> = moment.m
  const body: Body = m.body in RIM ? (m.body as Body) : "jelly"
  const turn = { x: m.rotateX, y: m.rotateY, z: m.rotateZ }
  const { squash, lift } = pressOf(moment.high, turn)
  const sunk = 1 - squash
  lay(out, RHO + (RIM[body] - RHO) * Math.min(1, sunk / RIM_IN) ** 2)
  const [ax, ay, az] = [turn.x, turn.y, turn.z].map((d) => (d * Math.PI) / 180) as [number, number, number]
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
  let [lowest, highest] = [Infinity, -Infinity]
  for (let i = 0; i < out.length; i += 3) {
    const x0 = out[i]!
    const y0 = out[i + 1]!
    const z0 = out[i + 2]!
    const x1 = x0 * cy + z0 * sy
    const z1 = -x0 * sy + z0 * cy
    const y2 = y0 * cx - z1 * sx
    out[i] = x1 * cz - y2 * sz
    out[i + 1] = x1 * sz + y2 * cz
    out[i + 2] = y0 * sx + z1 * cx
    lowest = Math.min(lowest, out[i + 1]!)
    highest = Math.max(highest, out[i + 1]!)
  }
  // Pressed down about its lowest point, and spread the more the lower a point is.
  const sag = SAG[body] * sunk
  const tall = Math.max(1e-6, highest - lowest)
  for (let i = 0; i < out.length; i += 3) {
    const h = out[i + 1]! - lowest
    const wide = 1 + sag * (1 - h / tall)
    out[i] = out[i]! * wide
    out[i + 1] = h * squash
    out[i + 2] = out[i + 2]! * wide
  }
  // Spread across as much as keeps its volume, and stood on the floor: its middle across where the SVG's outline has
  // its middle. `three.ts` stands it where its face's patch is, which a turn moves off its middle.
  const spread = sunk > 0 ? Math.sqrt((VOLUME.get(solid) ?? volumeOf(solid.base, solid.index)) / Math.max(1e-9, volumeOf(out, solid.index))) : 1
  const floor = -moment.high + lift
  let [left, right] = [Infinity, -Infinity]
  for (let i = 0; i < out.length; i += 3) {
    out[i] = out[i]! * spread
    out[i + 1] = out[i + 1]! + floor
    out[i + 2] = out[i + 2]! * spread
    left = Math.min(left, out[i]!)
    right = Math.max(right, out[i]!)
  }
  const across = acrossOf(moment.frame) - (left + right) / 2
  if (Math.abs(across) > 1e-6) for (let i = 0; i < out.length; i += 3) out[i] = out[i]! + across
}

/** How far right of its face's patch the SVG's outline has its middle, heads: 0 where the frame does not say. */
function acrossOf(frame: Moment3D["frame"]): number {
  const head = frame.head
  if (!head || !frame.body || head.r <= 0) return 0
  const xs = (frame.body.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 0)
  return xs.length ? ((Math.min(...xs) + Math.max(...xs)) / 2 - head.x) / head.r : 0
}

export const hemisphere: Shape3D | null = { build, press }
