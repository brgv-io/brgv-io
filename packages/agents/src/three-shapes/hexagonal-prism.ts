/**
 * THE HEXAGONAL PRISM IN 3D: Oru's shape (step 2 of the 3D plan, 2026-12-08), the SVG's solid made whole.
 *
 * - **It is the SVG's prism** (`agent-shape.ts`, "hexagonal-prism"): upright, a flat side to you, its corners `OUT` from
 *   its upright and `HALF` of a head to its ends, its core grown by a ball `RHO` wide, so every edge is a quarter-round
 *   and every corner a piece of a ball. Made as one surface (`build`): round its six sides and six corners, and from its
 *   top across its end, round its rim, down its side, round its lower rim and across its base — one point where each
 *   end's middle is and none doubled, so its normals, worked out from its shape, show no seam.
 * - **Its face is where the SVG lays it**: on the plane of its front side, straight on (`rest`: x and y across that
 *   plane, z how far a point faces front), so the face is the same flat drawing the SVG lays on it, and is fixed to the
 *   prism wherever it is pressed.
 * - **It rests as the SVG settles it** (`press`). The SVG draws a shape in the room the sphere would take, squashed as
 *   the sphere is — sitting, breathing, crouching, landing — and carries its underside onto the floor of its nest, up
 *   to a tenth of its height (`bendOf`'s `SAG`), the bend fading up its body. Here the same: turned as its look says,
 *   squashed by as much as the SVG's outline is (`squashOf`, read from how tall it stands against how tall it stands
 *   sitting, the SVG's own picture of it), widened to keep its volume, its lowest point on the tile, and its underside
 *   sagged onto the tile where it hangs clear of it — so, tilted back as Oru is, it stands on its base's back edge,
 *   that edge pressed into a patch on the tile, and its front edge, clear of the tile, comes down toward it, while its
 *   top stays where it was. Off the floor it lets go, as the SVG's does.
 *
 * Every size here is the SVG's, kept as `agent-shape.ts` keeps them (its own are not exported): a test holds the two
 * together by drawing this solid through the SVG's camera and laying it on the SVG's outline.
 */
import { shapeFrame, type ShapeTurn } from "../agent-shape.ts"
import type { SphereFrame, SphereMotion } from "../sphere-motion.ts"
import type { Moment3D, Shape3D, Solid3D } from "./types.ts"

/** The SVG's prism, of a head's radius: its corners from its upright, its half height, and how round its edges are. */
const OUT = 0.88
const HALF = 0.72
const RHO = 0.11
/** Its core, the prism its surface is grown from: how far its corners are out, and its half height. */
const CORE = (OUT * Math.cos(Math.PI / 6) - RHO) / Math.cos(Math.PI / 6)
const CORE_HALF = HALF - RHO

/** How finely it is made: points along a side, round a corner; rings across an end, round a rim, down its side. */
const SIDE = 14
const CORNER = 8
const CAP = 14
const RIM = 8
const WALL = 22

/** How far at most it sags onto the floor where its underside hangs clear of it, of its height: the SVG's (`SAG`). */
const SAG = 0.1
/** How far up its body the sag fades out, of its height: its top stays as it was (the SVG's `FADE`). */
const FADE = 0.9
/** Over how much of its height, lifted off the floor, it stops settling (the SVG's `LETGO`). */
const LETGO = 0.3
/** How far over the ring the SVG's underside rests, px (its `SEAT`): it stands that far off the floor, sitting. */
const SEAT = 1.8
/** How far it is squashed at most, of its height. */
const FLATTEST = 0.35

type V = { x: number; y: number; z: number }

/**
 * The solid, and how it is toned: 1 at every point where it is toned by the way it faces (`facing`), and the way its
 * front faces, unturned (`front`). The SVG tones a flat-sided solid so — each face, edge and corner by where it faces,
 * a 24th of a tone at a time, measured from its front's (`agent-shape.ts`, `facing`) — and none of it by the sphere's
 * lit circle. `three.ts` does not read these yet: proposed for it and `Solid3D` (2026-12-08), they are here so the
 * prism tones as the SVG's does the moment it does.
 */
type Toned = Solid3D & { readonly facing: Float32Array; readonly front: readonly [number, number, number] }

/**
 * Round its outline, seen from above: each side's points from one corner toward the next, then the corner's, as its
 * outward way turns from one side's to the next. Each is a point of its core's hexagon and the way out from it; the
 * corners at 0°, 60° … round from its right, as the SVG's, so the side from 60° to 120° faces front (+z).
 */
function around(): { cx: number; cz: number; hx: number; hz: number }[] {
  const corner = (k: number) => {
    const a = (k * Math.PI) / 3
    return { x: CORE * Math.cos(a), z: CORE * Math.sin(a) }
  }
  const out: { cx: number; cz: number; hx: number; hz: number }[] = []
  for (let k = 0; k < 6; k++) {
    const [a, b] = [corner(k), corner(k + 1)]
    const n = Math.PI / 6 + (k * Math.PI) / 3
    for (let i = 0; i < SIDE; i++) {
      const t = i / SIDE
      out.push({ cx: a.x + (b.x - a.x) * t, cz: a.z + (b.z - a.z) * t, hx: Math.cos(n), hz: Math.sin(n) })
    }
    for (let i = 0; i < CORNER; i++) {
      const w = n + ((Math.PI / 3) * i) / CORNER
      out.push({ cx: b.x, cz: b.z, hx: Math.cos(w), hz: Math.sin(w) })
    }
  }
  return out
}

/**
 * Down it, from the top's middle to the base's: each ring a place on the way down — `s` of the way out across an end
 * (1 its edge), or `up` the way out of a rim (its up and its out), or `y` down its side.
 */
type Ring = { kind: "cap"; s: number; y: number; up: number } | { kind: "rim"; out: number; up: number; y: number } | { kind: "wall"; y: number }

function rings(): Ring[] {
  const out: Ring[] = []
  const top = CORE_HALF + RHO
  for (let i = 0; i <= CAP; i++) out.push({ kind: "cap", s: i / CAP, y: top, up: 1 })
  for (let i = 1; i <= RIM; i++) {
    const t = ((Math.PI / 2) * i) / RIM
    out.push({ kind: "rim", out: Math.sin(t), up: Math.cos(t), y: CORE_HALF })
  }
  for (let i = 1; i < WALL; i++) out.push({ kind: "wall", y: CORE_HALF - (2 * CORE_HALF * i) / WALL })
  for (let i = 0; i < RIM; i++) {
    const t = Math.PI / 2 + ((Math.PI / 2) * i) / RIM
    out.push({ kind: "rim", out: Math.sin(t), up: Math.cos(t), y: -CORE_HALF })
  }
  for (let i = CAP; i >= 0; i--) out.push({ kind: "cap", s: i / CAP, y: -top, up: -1 })
  return out
}

/**
 * The prism, unturned, about its middle: its points, its face's place on each, and its triangles. A grid of rings down
 * it and places round them; where its places meet in one point — an end's middle, and across its ends each corner,
 * whose ways round all start from the one corner of its core — they are one point, and what they closed is left out.
 */
function prismSolid(): Solid3D {
  const round = around()
  const down = rings()
  const n = round.length
  const pos: number[] = []
  const rest: number[] = []
  const ids = new Map<string, number>()
  // A point, and its face's place: across and up its front's plane, and how far its outward way faces front.
  const put = (p: V, facing: number) => {
    const key = `${p.x.toFixed(6)} ${p.y.toFixed(6)} ${p.z.toFixed(6)}`
    const known = ids.get(key)
    if (known !== undefined) return known
    ids.set(key, pos.length / 3)
    pos.push(p.x, p.y, p.z)
    rest.push(p.x, p.y, facing)
    return pos.length / 3 - 1
  }
  const grid = down.map((ring) =>
    round.map((a) => {
      if (ring.kind === "cap") return put({ x: a.cx * ring.s, y: ring.y, z: a.cz * ring.s }, 0)
      if (ring.kind === "rim") return put({ x: a.cx + RHO * ring.out * a.hx, y: ring.y + RHO * ring.up, z: a.cz + RHO * ring.out * a.hz }, ring.out * a.hz)
      return put({ x: a.cx + RHO * a.hx, y: ring.y, z: a.cz + RHO * a.hz }, a.hz)
    }),
  )
  // Round it the way its corners go (from +x toward +z), each triangle turns outward as seen from outside.
  const index: number[] = []
  const tri = (a: number, b: number, c: number) => {
    if (a !== b && b !== c && c !== a) index.push(a, b, c)
  }
  for (let i = 0; i + 1 < grid.length; i++) {
    for (let j = 0; j < n; j++) {
      const [a, b, c, d] = [grid[i]![j]!, grid[i]![(j + 1) % n]!, grid[i + 1]![(j + 1) % n]!, grid[i + 1]![j]!]
      tri(a, b, c)
      tri(a, c, d)
    }
  }
  // Flat-sided all over, so toned all over by the way it faces, from its front's, as the SVG tones it — once `three.ts`
  // reads these (its tones are still the sphere's until it does: see the note on `Toned`).
  const solid: Toned = { base: new Float32Array(pos), rest: new Float32Array(rest), index, facing: new Float32Array(pos.length / 3).fill(1), front: [0, 0, 1] }
  return solid
}

/** His rotation as a turn of a point, in the SVG's order: Y about its upright, then X, then Z. */
function turner(t: ShapeTurn) {
  const [ax, ay, az] = [t.x, t.y, t.z].map((d) => (d * Math.PI) / 180) as [number, number, number]
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
  return (x: number, y: number, z: number): V => {
    const x1 = x * cy + z * sy
    const z1 = -x * sy + z * cy
    const y2 = y * cx - z1 * sx
    const z2 = y * sx + z1 * cx
    return { x: x1 * cz - y2 * sz, y: x1 * sz + y2 * cz, z: z2 }
  }
}

/**
 * The solid turned as its look says, worked out once a turn: its points, its lowest point, its middle across and back
 * to front, how tall it stands, and under each point its underside — the lowest of it straight down from there, found
 * on a grid laid under it — from which the sag is measured, as the SVG measures it from its outline's lower edge.
 */
type Turned = { at: Float32Array; under: Float32Array; low: number; tall: number; mid: { x: number; z: number } }

function turnedOf(solid: Solid3D, turn: ShapeTurn): Turned {
  const turned = turner(turn)
  const { base, index } = solid
  const at = new Float32Array(base.length)
  let [low, high, x0, x1, z0, z1] = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]
  for (let i = 0; i < base.length; i += 3) {
    const p = turned(base[i]!, base[i + 1]!, base[i + 2]!)
    at[i] = p.x
    at[i + 1] = p.y
    at[i + 2] = p.z
    low = Math.min(low, p.y)
    high = Math.max(high, p.y)
    x0 = Math.min(x0, p.x)
    x1 = Math.max(x1, p.x)
    z0 = Math.min(z0, p.z)
    z1 = Math.max(z1, p.z)
  }
  // Its underside on a grid: every triangle that faces down, laid on the cells whose middles it covers, at its height
  // there; the lowest wins.
  const G = 96
  const cell = Math.max(x1 - x0, z1 - z0) / (G - 1)
  const [nx, nz] = [Math.ceil((x1 - x0) / cell) + 1, Math.ceil((z1 - z0) / cell) + 1]
  const grid = new Float32Array(nx * nz).fill(Infinity)
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t]! * 3, index[t + 1]! * 3, index[t + 2]! * 3]
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = [at[a]!, at[a + 1]!, at[a + 2]!, at[b]!, at[b + 1]!, at[b + 2]!, at[c]!, at[c + 1]!, at[c + 2]!]
    // Its normal's up: it winds outward, so under 0 it faces down.
    const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az)
    if (ny >= 0) continue
    const det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
    if (Math.abs(det) < 1e-12) continue
    const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - x0) / cell))
    const i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - x0) / cell))
    const k0 = Math.max(0, Math.ceil((Math.min(az, bz, cz) - z0) / cell))
    const k1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) - z0) / cell))
    for (let i = i0; i <= i1; i++) {
      for (let k = k0; k <= k1; k++) {
        const [px, pz] = [x0 + i * cell, z0 + k * cell]
        const u = ((px - ax) * (cz - az) - (cx - ax) * (pz - az)) / det
        const v = ((bx - ax) * (pz - az) - (px - ax) * (bz - az)) / det
        if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue
        const y = ay + (by - ay) * u + (cy - ay) * v
        if (y < grid[i * nz + k]!) grid[i * nz + k] = y
      }
    }
  }
  // Each point's underside: the grid's between the cells round it, those it covers; never over the point itself.
  const under = new Float32Array(at.length / 3)
  for (let p = 0; p < under.length; p++) {
    const [x, y, z] = [at[p * 3]!, at[p * 3 + 1]!, at[p * 3 + 2]!]
    const fi = (x - x0) / cell
    const fk = (z - z0) / cell
    const [i, k] = [Math.floor(fi), Math.floor(fk)]
    let [sum, weight] = [0, 0]
    for (const [di, dk] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
      const [gi, gk] = [i + di, k + dk]
      if (gi < 0 || gk < 0 || gi >= nx || gk >= nz) continue
      const g = grid[gi * nz + gk]!
      if (!Number.isFinite(g)) continue
      const w = (di ? fi - i : 1 - (fi - i)) * (dk ? fk - k : 1 - (fk - k))
      sum += g * w
      weight += w
    }
    under[p] = weight > 1e-6 ? Math.min(y, sum / weight) : y
  }
  return { at, under, low, tall: high - low, mid: { x: (x0 + x1) / 2, z: (z0 + z1) / 2 } }
}

/**
 * How the SVG draws it sitting, unsquashed, in its nest, as `three.ts` measures a frame: how far its outline's top
 * stands over the floor, in heads (`top`, the SVG's settle already in it), and how far its front's patch — where its
 * head is placed — is right of its middle (`front`). Drawn by the SVG itself: the sphere's room sitting round, the
 * nest under it, at the size the frame is drawn at.
 */
function sittingOf(turn: ShapeTurn, R: number, ring: number): { top: number; front: number } {
  const room = { x: 0, y: ring - R, w: 2 * R, h: 2 * R }
  const drawn = shapeFrame("hexagonal-prism", room, R, turn, { x: 0, y: 0, r: ring })
  if (!drawn) return { top: 2, front: 0 }
  const ys = (drawn.outline.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 1)
  return { top: (ring - Math.min(...ys)) / R, front: drawn.front.x / R }
}

/** The radius a round head of radius 1 swells to, kept whole over a floor `high` below its centre: `three.ts`'s. */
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

/**
 * How far the top of its outline stands over the floor, in heads, as `three.ts` read it before it turned it into how
 * high its centre is (`highOf`, undone). Where that held it at its least, the frame is read again, from its nest.
 */
function topOf(high: number, frame: SphereFrame): number {
  if (high >= 1) return high + 1
  if (high > 0.0201) return high + swollen(high)
  const R = frame.head?.r ?? 1
  const nest = frame.opening ?? frame.nests[0]
  const ys = (frame.body.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 1)
  return ys.length ? (nest.y + frame.nests[0].r - 1 - Math.min(...ys)) / R : high + swollen(high)
}

/**
 * How it stands at a moment, against how it stands sitting: how far it is squashed (1 not at all), how far its lowest
 * point is off the floor, in heads, and how far it rests (1 sitting, 0 lifted clear: the SVG lets go as it rises).
 * Read from how tall its outline stands: under its height sitting it is squashed into it, over it lifted off the floor.
 */
export function squashOf(top: number, sitting: number): { squash: number; gap: number; rests: number } {
  if (top < sitting) return { squash: Math.max(1 - FLATTEST, top / sitting), gap: 0, rests: 1 }
  const gap = top - sitting
  return { squash: 1, gap, rests: Math.max(0, 1 - gap / (LETGO * sitting)) }
}

const keyOf = (m: SphereMotion) => `${m.rotateX} ${m.rotateY} ${m.rotateZ}`

/** What each solid was turned to last, and how it sits then, so neither is worked out again while its look holds. */
const TURNED = new WeakMap<Solid3D, { key: string; turned: Turned }>()
const SITTING = new Map<string, { top: number; front: number }>()

/**
 * Its points for a moment: turned, squashed and widened about its lowest point, sagged onto the floor where it hangs
 * clear of it, its middle where the SVG's is against its face, and its lowest point on the floor `high` under the
 * head — or, lifted, as far over it as the SVG's is. Diving, it goes down through its opening whole.
 */
function press(out: Float32Array, solid: Solid3D, { frame, m, high, diving }: Moment3D) {
  const turn = { x: m.rotateX, y: m.rotateY, z: m.rotateZ }
  const key = keyOf(m)
  let made = TURNED.get(solid)
  if (!made || made.key !== key) TURNED.set(solid, (made = { key, turned: turnedOf(solid, turn) }))
  const t = made.turned
  const R = frame.head?.r ?? 1
  const ring = (frame.nests[0]?.r ?? R * 1.1) - 1
  const sitKey = `${key} ${R.toFixed(2)} ${ring.toFixed(2)}`
  let sitting = SITTING.get(sitKey)
  if (!sitting) {
    if (SITTING.size > 64) SITTING.clear()
    SITTING.set(sitKey, (sitting = sittingOf(turn, R, ring)))
  }
  // Sitting, the SVG's underside stands `SEAT` px off the ring: so does the 3D's, over the tile, as `three.ts` reads it.
  const seat = SEAT / R
  const sat = sitting.top - seat
  const { squash, gap, rests } = diving ? { squash: 1, gap: 0, rests: 0 } : squashOf(topOf(high, frame) - seat, sat)
  // Its lowest point: on the floor, or as far off it as the SVG's; diving, where it would be just lifted clear.
  const lowest = diving ? 1 - sitting.top : -high + gap
  const wide = 1 / Math.sqrt(squash)
  const tall = t.tall * squash
  const sag = SAG * tall * rests
  const shift = -sitting.front * wide
  for (let p = 0, i = 0; i < out.length; p++, i += 3) {
    const y = (t.at[i + 1]! - t.low) * squash
    const under = (t.under[p]! - t.low) * squash
    // What hangs clear of the floor under it comes down onto it, up to `sag`, less the higher over its underside it is.
    const fade = Math.max(0, 1 - (y - under) / (FADE * tall))
    const move = sag > 1e-6 ? sag * Math.tanh(under / sag) * fade : 0
    out[i] = (t.at[i]! - t.mid.x) * wide + shift
    out[i + 1] = lowest + y - move
    out[i + 2] = (t.at[i + 2]! - t.mid.z) * wide
  }
}

export const hexagonalPrism: Shape3D | null = { build: prismSolid, press }
