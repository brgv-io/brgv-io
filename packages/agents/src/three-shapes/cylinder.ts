/**
 * THE CYLINDER IN 3D: Mira's shape, the SVG's cylinder made solid (`agent-shape.ts`, `solidOf("cylinder")`).
 *
 * - **It is the SVG's solid.** A core of radius `R_OUT − RHO` and half height `H_OUT − RHO`, grown by a ball `RHO`
 *   wide (the Minkowski sum), so its flat ends meet its side in quarter-rounds, its sizes the outer ones, in heads: the
 *   same numbers the SVG draws it from. Made as one surface turned round its upright, from the pole of its top across
 *   its end, round its rim, down its side, round its lower rim and across its base to the pole under it: no point
 *   doubled, so normals worked out from its shape show no seam, and its ends are flat (one normal, one flat tone).
 * - **Its face is where the SVG puts it.** The SVG draws the face flat over its picture, about its `front` patch (the
 *   middle of its side facing you), a head's radius a unit there, and cuts it to the outline: so the face is on what its
 *   camera sees round that patch, and a glance up as it leaps carries the eyes up over its top, as the picture shows
 *   its top above its front. Here each point is laid by where the SVG's camera sees it (`VIEW`), from the front patch,
 *   in the face's units there (`rest`): on the front of its side that is the point's own x and y, a unit a head; and
 *   only what that camera sees wears it (its top, and its side short of the outline: never its base or its back).
 * - **It rests and settles as the SVG settles it** (`settleOf`). The SVG gives the shape the room the sphere would take
 *   — settled into its nest, breathing, crouching, stretched as it flies — and squashes the shape's picture to it: `sx`
 *   across and `sy` up (`roomOf`, `shapeFrame`). Here those are read back off the frame the SVG drew, against the SVG's
 *   own picture of the cylinder unsquashed, made once for its turn (`referenceOf`): across from its face's patch
 *   (`face.a`, which nothing but the room scales), up from its outline's height — against the picture as it rests in
 *   its nest while it rests on the floor (the bowl bends its underside there, which is the picture, not the room), and
 *   against its free picture once it is lifted clear of it. Then the solid is turned as its look says, stood on its
 *   lowest point where the SVG's outline stands over the floor (laid on the floor while it rests), and squashed by
 *   `sy` up from there and spread by `sx` round its upright, a little fuller low down than high up as its material
 *   sags. Its weight is the SVG's: the Weight control spreads the sphere's room, so it spreads this.
 * - **The floor is the tile, flat.** The SVG's nest is a tunnel its underside bends into; a tile is flat, so its base
 *   stays flat on it, as a firm thing's would.
 * - **It works with `three.ts`'s give and dive**: it stands on the floor `high` below its centre while it rests, so the
 *   give, which stretches it about that point, keeps it standing; diving, it is placed as the SVG's outline is,
 *   unpressed, and goes down through the opening with it.
 */
import { shapeFrame } from "../agent-shape.ts"
import type { Moment3D, Shape3D, Solid3D } from "./types.ts"

/** The SVG's cylinder: its outer radius and half height, heads, and the ball its core is grown by (`agent-shape.ts`). */
export const R_OUT = 0.9
export const H_OUT = 0.72
export const RHO = 0.11
/** Where the SVG's camera stands for the cylinder, heads from its middle: in front of it and above (`agent-shape.ts`,
 * `VIEWS`). */
const VIEW = { x: 0, y: 1.5, d: 5 }
/** Points round a ring. */
const ROUND = 128
/** Rings across each flat end, from its pole to where its rim starts. */
const CAP = 10
/** Steps round each rim's quarter-round. */
const RIM = 10
/** Steps down its side. */
const SIDE = 16
/** How much fuller it is low down than high up as it is squashed, a material at a time, of how far it is squashed: the
 * sphere's sag (`three.ts`, `SAG`). */
const SAG = { ball: 0.15, jelly: 0.45, slime: 0.8 } as const
/** How far its base must stand clear of the floor, heads, before it is measured as the SVG measures a shape in flight
 * rather than resting in its nest. */
const CLEAR = 0.15
/** How far off the floor its base may be read and still be on it, heads: the SVG's outline is written to a tenth of a
 * px, so its height is a few thousandths of a head off. */
const TOUCH = 0.005

/** Its profile, from the pole of its top to the pole under it: each ring's radius and height, and its outward way. */
function profile() {
  const rc = R_OUT - RHO
  const hc = H_OUT - RHO
  const rings: { r: number; y: number; nr: number; ny: number }[] = []
  for (let i = 1; i <= CAP; i++) rings.push({ r: (rc * i) / CAP, y: H_OUT, nr: 0, ny: 1 })
  for (let k = 1; k <= RIM; k++) {
    const a = (Math.PI / 2) * (1 - k / RIM)
    rings.push({ r: rc + RHO * Math.cos(a), y: hc + RHO * Math.sin(a), nr: Math.cos(a), ny: Math.sin(a) })
  }
  for (let j = 1; j < SIDE; j++) rings.push({ r: R_OUT, y: hc - (2 * hc * j) / SIDE, nr: 1, ny: 0 })
  for (let k = 0; k <= RIM; k++) {
    const a = (-Math.PI / 2) * (k / RIM)
    rings.push({ r: rc + RHO * Math.cos(a), y: -hc + RHO * Math.sin(a), nr: Math.cos(a), ny: Math.sin(a) })
  }
  for (let i = CAP - 1; i >= 1; i--) rings.push({ r: (rc * i) / CAP, y: -H_OUT, nr: 0, ny: -1 })
  return rings
}

/** A point as the SVG's camera sees it, on its picture's plane through the solid's middle (`agent-shape.ts`, `seen`). */
const seen = (x: number, y: number, z: number) => {
  const k = VIEW.d / Math.max(0.2, VIEW.d - z)
  return { x: VIEW.x + (x - VIEW.x) * k, y: VIEW.y + (y - VIEW.y) * k }
}

/**
 * Where the face is laid at a point of the unturned solid, its outward way `n`: as the SVG's camera sees it, from the
 * front patch, over how much the picture is magnified there (the face's px are a head's radius a unit at its patch); and
 * over 0 in z where that camera sees the point.
 */
export function laidAt(x: number, y: number, z: number, n: [number, number, number]): [number, number, number] {
  const front = seen(0, 0, R_OUT)
  const k = VIEW.d / (VIEW.d - R_OUT)
  const p = seen(x, y, z)
  const toward = n[0] * (VIEW.x - x) + n[1] * (VIEW.y - y) + n[2] * (VIEW.d - z)
  return [(p.x - front.x) / k, (p.y - front.y) / k, toward > 0 ? 1 : -1]
}

/** The solid, unturned, about its centre, y up, its front toward +z: one point at each pole, none doubled. */
export function cylinderSolid(): Solid3D {
  const rings = profile()
  const base: number[] = [0, H_OUT, 0]
  const rest: number[] = [...laidAt(0, H_OUT, 0, [0, 1, 0])]
  for (const ring of rings) {
    for (let j = 0; j < ROUND; j++) {
      const phi = (2 * Math.PI * j) / ROUND
      const [s, c] = [Math.sin(phi), Math.cos(phi)]
      base.push(ring.r * s, ring.y, ring.r * c)
      rest.push(...laidAt(ring.r * s, ring.y, ring.r * c, [ring.nr * s, ring.ny, ring.nr * c]))
    }
  }
  base.push(0, -H_OUT, 0)
  rest.push(...laidAt(0, -H_OUT, 0, [0, -1, 0]))
  const n = rings.length
  const at = (i: number, j: number) => 1 + (i - 1) * ROUND + (((j % ROUND) + ROUND) % ROUND)
  const bottom = 1 + n * ROUND
  const index: number[] = []
  for (let j = 0; j < ROUND; j++) index.push(0, at(1, j), at(1, j + 1))
  for (let i = 1; i < n; i++) {
    for (let j = 0; j < ROUND; j++) index.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1))
  }
  for (let j = 0; j < ROUND; j++) index.push(at(n, j), bottom, at(n, j + 1))
  return { base: new Float32Array(base), rest: new Float32Array(rest), index }
}

type Box = { x0: number; x1: number; y0: number; y1: number }

/** The bounds of an SVG path's points, px. */
function boundsOf(d: string): Box {
  const box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity }
  const nums = d.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const [x, y] = [Number(nums[i]), Number(nums[i + 1])]
    if (x < box.x0) box.x0 = x
    if (x > box.x1) box.x1 = x
    if (y < box.y0) box.y0 = y
    if (y > box.y1) box.y1 = y
  }
  return box
}

/**
 * The SVG's picture of the cylinder in an unsquashed room (a head's radius each way), for one turn and size, in heads.
 * Free: how tall and wide its outline is, how much its face's patch is magnified across (`face.a`), and how far across
 * of its middle that patch is. Resting in a nest of radius `ring` px, its room's bottom on the nest's: how tall its
 * outline is, its underside bent into the bowl, and how far over the nest's bottom it stands (the SVG's `SEAT`).
 */
type Reference = { tall: number; wide: number; across: number; frontX: number; restTall: number; seat: number }
const REFERENCES = new Map<string, Reference>()

export function referenceOf(R: number, ring: number, turn: { x: number; y: number; z: number }): Reference {
  const key = [R.toFixed(3), ring.toFixed(2), turn.x, turn.y, turn.z].join(" ")
  const made = REFERENCES.get(key)
  if (made) return made
  const room = { x: 0, y: 0, w: 2 * R, h: 2 * R }
  const free = shapeFrame("cylinder", room, R, turn)!
  const resting = shapeFrame("cylinder", room, R, turn, { x: 0, y: R - ring, r: ring })!
  const [f, r] = [boundsOf(free.outline), boundsOf(resting.outline)]
  const ref = {
    tall: (f.y1 - f.y0) / R,
    wide: (f.x1 - f.x0) / R,
    across: free.face.a,
    frontX: free.front.x / R,
    restTall: (r.y1 - r.y0) / R,
    seat: (R - r.y1) / R,
  }
  if (REFERENCES.size > 64) REFERENCES.clear()
  REFERENCES.set(key, ref)
  return ref
}

/** The radius a round head of radius 1 swells to as it is pressed onto a floor `high` below its centre: `three.ts`'s
 * `swollen`, which its `highOf` reads `high` by, so how tall the SVG's outline stands can be read back from `high`. */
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

/** Where it stands and how it is squashed at a moment, in heads about its centre (the head): its base's height, its
 * squash up and its spread across, and how far across its centre is from its face. */
export type Settle = { base: number; sx: number; sy: number; dx: number }

/** How the SVG settles it at a moment, read off the frame it drew (see the top). */
export function settleOf(moment: Moment3D): Settle {
  const { frame, m } = moment
  const shape = frame.shape
  const R = frame.head?.r ?? 0
  const floor = -moment.high
  if (!shape || !(R > 0)) return { base: floor, sx: 1, sy: 1, dx: 0 }
  const ring = Math.max(R, frame.nests[0].r - 1)
  const ref = referenceOf(R, ring, { x: m.rotateX, y: m.rotateY, z: m.rotateZ })
  const box = boundsOf(shape.outline)
  const tall = (box.y1 - box.y0) / R
  // How high the top of the SVG's outline stands over the head, as `three.ts` read the head from it.
  const top = moment.diving || moment.high >= 1 ? 1 : swollen(moment.high)
  // Its base over the floor: where the outline's lowest point is, less the seat it rests on in its nest.
  const base = top - tall - ref.seat - TOUCH
  const clear = moment.diving ? 0 : base - floor
  const lifted = smoothstep(0, CLEAR, clear)
  const sy = (tall / ref.restTall) * (1 - lifted) + (tall / ref.tall) * lifted
  // Across: the face's patch, which the bend never moves (exact); its outline's width where the patch is turned edge on.
  const sx = Math.abs(ref.across) > 0.2 ? shape.face.a / ref.across : (box.x1 - box.x0) / R / ref.wide
  return { base: moment.diving ? base : Math.max(floor, base), sx, sy, dx: ref.frontX * sx }
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export const cylinder: Shape3D = {
  build: cylinderSolid,
  press(out, solid, moment) {
    const { m } = moment
    const s = settleOf(moment)
    const base = solid.base
    // Turned in the SVG's order: Y, then X, then Z.
    const [ax, ay, az] = [m.rotateX, m.rotateY, m.rotateZ].map((d) => (d * Math.PI) / 180) as [number, number, number]
    const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
    let low = Infinity
    let high = -Infinity
    for (let i = 0; i < base.length; i += 3) {
      const [x0, y0, z0] = [base[i]!, base[i + 1]!, base[i + 2]!]
      const x1 = x0 * cy + z0 * sy
      const z1 = -x0 * sy + z0 * cy
      const y2 = y0 * cx - z1 * sx
      const z2 = y0 * sx + z1 * cx
      out[i] = x1 * cz - y2 * sz
      out[i + 1] = x1 * sz + y2 * cz
      out[i + 2] = z2
      low = Math.min(low, out[i + 1]!)
      high = Math.max(high, out[i + 1]!)
    }
    // Stood on its lowest point, squashed up from it and spread round its upright, fuller low down as it sags.
    const body = (m.body in SAG ? m.body : "jelly") as keyof typeof SAG
    const sag = SAG[body] * Math.max(0, 1 - s.sy)
    const height = Math.max(1e-6, high - low)
    for (let i = 0; i < base.length; i += 3) {
      const up = (out[i + 1]! - low) / height
      const wide = s.sx * (1 + sag * (0.5 - up))
      out[i] = out[i]! * wide - s.dx
      out[i + 1] = s.base + (out[i + 1]! - low) * s.sy
      out[i + 2] = out[i + 2]! * wide
    }
  },
}
