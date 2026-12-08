import { STEP, type Frame, type Path } from './path.ts'
import type { SandField } from './sand.ts'
import type { Point, Xyz } from './space.ts'
import { add, cross, dot, sub, times, unit, xyz } from './vector.ts'

/** A blob: a closed outline round a middle, a circle pushed in and out by a few slow waves. It is the first step of a
 * terrain: the outline becomes the path, and the path the first crest of the dunes. */
export interface Blob {
  /** Which blob of the many: the same seed is always the same blob. */
  readonly seed: number
  /** How many waves push the circle in and out: 1 is an oval, more make more bays and headlands. */
  readonly lobes: number
  /** How far the waves push, as a share of the circle's radius: 0 is a circle. Less than 1. */
  readonly depth: number
}

/** How a terrain's path rises and falls along its length: the crest it runs on. */
export interface Crest {
  /** How high the highest place on the path is over the lowest, in metres. 0 is level. */
  readonly rise: number
  /** How many times the path rises and falls in one lap. */
  readonly waves: number
  /** Which of the many ways to rise and fall: the same seed is always the same. */
  readonly seed: number
}

/** The numbers a terrain is worked out with. Provisional. */
export const TERRAIN = {
  /** The most a blob's waves may push, as a share of the radius, so the outline never reaches its middle. */
  deepest: 0.9,
  /** A wave with k crests round pushes this much less than the slowest: 1 / k to this power. */
  calm: 0.5,
  /** The outline is worked out at this many places before it is measured and stepped along. */
  fine: 8192,
  /** The second wave of a crest's rise and fall, one more to a lap than the first: its share. */
  second: 0.3,
  /** The field a path gives the sand is this many cells a side, and the path is measured against every this many
   * metres. */
  cells: 192,
  every: 1,
} as const

/** A random number from 0 to 1 for each call, the same run for the same seed (mulberry32). */
export function seeded(seed: number): () => number {
  let a = (Math.round(seed) >>> 0) + 0x9e3779b9
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** A sum of waves round a lap, as a function of the share of the lap gone (0 to 1): `count` waves from `first` to a
 * lap, each with a seeded size and place, their sizes adding up to 1, so the sum stays within -1 and 1. */
function waves(random: () => number, first: number, count: number, share: (k: number, i: number) => number): (u: number) => number {
  const made = Array.from({ length: Math.max(1, Math.round(count)) }, (_, i) => {
    const k = first + i
    return { k, size: (0.5 + 0.5 * random()) * share(k, i), phase: 2 * Math.PI * random() }
  })
  const total = made.reduce((sum, w) => sum + w.size, 0)
  return u => made.reduce((sum, w) => sum + (w.size / total) * Math.cos(2 * Math.PI * w.k * u + w.phase), 0)
}

/** How far a blob's outline is from its middle in each direction, as a share of its circle's radius: `turn` is the
 * share of the way round, 0 to 1. Always more than 0, so the outline goes once round its middle and never crosses
 * itself. */
export function blobRadius(blob: Blob): (turn: number) => number {
  const depth = Math.min(Math.max(blob.depth, 0), TERRAIN.deepest)
  const push = waves(seeded(blob.seed), 2, blob.lobes, k => 1 / k ** TERRAIN.calm)
  return turn => 1 + depth * push(turn)
}

/** How high a crest is at each share of the lap gone, in metres over its lowest place: from 0 to `rise`. */
export function crestHeight(crest: Crest): (u: number) => number {
  if (!(crest.rise > 0)) return () => 0
  const random = seeded(crest.seed)
  const swell = waves(random, Math.max(1, Math.round(crest.waves)), 2, (_, i) => (i === 0 ? 1 - TERRAIN.second : TERRAIN.second))
  let [low, high] = [Infinity, -Infinity]
  for (let i = 0; i < 720; i++) {
    const v = swell(i / 720)
    ;[low, high] = [Math.min(low, v), Math.max(high, v)]
  }
  return u => (crest.rise * (swell(u) - low)) / (high - low)
}

/** A closed path through points that are evenly spaced along it, `step` metres apart: the frame at each point looks
 * to the next, with up as near straight up as forward allows. Between points it is carried by a straight blend. */
export function loopThrough(points: readonly Xyz[], step: number): Path {
  const n = points.length
  const length = n * step
  const at = (i: number) => points[((i % n) + n) % n]!
  const frames: Frame[] = points.map((p, i) => {
    const forward = unit(sub(at(i + 1), at(i - 1)))
    const up = unit(add(xyz(0, 0, 1), forward, -forward.z))
    return { at: p, forward, left: cross(up, forward), up }
  })
  const frame = (i: number) => frames[((i % n) + n) % n]!
  const rates = frames.map((f, i) => {
    const bend = times(sub(frame(i + 1).forward, frame(i - 1).forward), 1 / (2 * step))
    return { turn: dot(bend, f.left), climb: dot(bend, f.up) }
  })
  const place = (s: number) => {
    const along = (((s % length) + length) % length) / step
    const i = Math.min(n - 1, Math.floor(along))
    return { i, t: along - i }
  }
  const rate = (s: number, of: 'turn' | 'climb') => {
    const { i, t } = place(s)
    return rates[i]![of] * (1 - t) + rates[(i + 1) % n]![of] * t
  }
  return {
    length,
    closed: true,
    end: frames[0]!,
    frameAt(s) {
      const { i, t } = place(s)
      const [a, b] = [frame(i), frame(i + 1)]
      const forward = unit(add(times(a.forward, 1 - t), b.forward, t))
      const up = unit(add(xyz(0, 0, 1), forward, -forward.z))
      return { at: add(times(a.at, 1 - t), b.at, t), forward, left: cross(up, forward), up }
    },
    turnAt: s => rate(s, 'turn'),
    climbAt: s => rate(s, 'climb'),
    twistAt: () => 0,
  }
}

/** A blob's outline as a path `length` metres round, rising and falling as `crest` says: it goes counter-clockwise
 * round x 0, y 0, its lowest place on z 0, and its left is toward the middle. The blob is sized so that the path, with
 * its rises, is exactly `length` long. */
export function blobPath(blob: Blob, crest: Crest, length: number): Path {
  const [radius, height] = [blobRadius(blob), crestHeight(crest)]
  const fine = TERRAIN.fine
  const shape = Array.from({ length: fine }, (_, i) => {
    const u = i / fine
    const r = radius(u)
    return { x: r * Math.cos(2 * Math.PI * u), y: r * Math.sin(2 * Math.PI * u), z: height(u) }
  })
  const scaled = (k: number) => shape.map(p => xyz(p.x * k, p.y * k, p.z))
  const measure = (points: readonly Xyz[]) => points.reduce((sum, p, i) => sum + Math.hypot(...Object.values(sub(points[(i + 1) % points.length]!, p))), 0)
  // The rises do not grow with the blob, so its size is found in a few rounds.
  let k = length / measure(scaled(1))
  for (let round = 0; round < 12; round++) k *= length / measure(scaled(k))
  const points = scaled(k)
  const steps = Math.max(8, Math.round(length / STEP))
  const step = measure(points) / steps
  const even: Xyz[] = []
  let [i, gone] = [0, 0]
  for (let j = 0; j < steps; j++) {
    const want = j * step
    for (;;) {
      const [a, b] = [points[i % fine]!, points[(i + 1) % fine]!]
      const long = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z)
      if (gone + long >= want || i >= fine - 1) {
        even.push(add(a, sub(b, a), long > 0 ? Math.min(1, (want - gone) / long) : 0))
        break
      }
      gone += long
      i++
    }
  }
  return loopThrough(even, length / steps)
}

/** How fast a path turns seen from above, in radians per metre of the level: its own turn is less than this where
 * it climbs, so a steep path is measured by the line it draws on the ground. */
const turnAbove = (path: Path, s: number) => {
  const { forward } = path.frameAt(s)
  return path.turnAt(s) / Math.max(1e-6, forward.x * forward.x + forward.y * forward.y)
}

/** The least radius a path bends at, seen from above, in metres, and where along it that is. */
export function tightestBend(path: Path, every = 1): { readonly radius: number; readonly s: number } {
  let [most, s] = [0, 0]
  for (let at = 0; at < path.length; at += every) {
    const turn = Math.abs(turnAbove(path, at))
    if (turn > most) [most, s] = [turn, at]
  }
  return { radius: most > 0 ? 1 / most : Infinity, s }
}

/** The stretches of a path that bend tighter than `radius` metres seen from above, as distances along it. On a closed
 * path a stretch that runs over the start is one stretch: its `from` is then past its `to`. */
export function tighterThan(path: Path, radius: number, every = 1): { readonly from: number; readonly to: number }[] {
  const found: { from: number; to: number }[] = []
  for (let at = 0; at < path.length; at += every) {
    if (Math.abs(turnAbove(path, at)) <= 1 / radius) continue
    const last = found[found.length - 1]
    if (last && at - last.to <= every + 1e-9) last.to = at
    else found.push({ from: at, to: at })
  }
  const [first, last] = [found[0], found[found.length - 1]]
  if (path.closed && first && last && first !== last && first.from < every && path.length - last.to <= every + 1e-9) {
    first.from = last.from
    found.pop()
  }
  return found
}

/** The steepest a path climbs or falls, in radians from the level. */
export function steepestClimb(path: Path, every = 1): number {
  let most = 0
  for (let at = 0; at < path.length; at += every) most = Math.max(most, Math.abs(path.frameAt(at).forward.z))
  return Math.asin(Math.min(1, most))
}

/** Square metres added to a distance squared, so that a place on the path itself has a weight that can be counted. */
const NEAR = 0.01

/** What a path gives the sand so that its first crest runs under the path: for each cell of a square `span` metres
 * across, centred on x 0, y 0, how far the cell is from the path seen from above (+ to its left, - to its right, so
 * that the number passes smoothly through 0 on the path), and how high the path is at its
 * nearest place, over the path's lowest. */
export function fieldOf(path: Path, span: number, cells: number = TERRAIN.cells): SandField {
  const count = Math.max(8, Math.round(path.length / TERRAIN.every))
  const line = Array.from({ length: count }, (_, i) => path.frameAt((i / count) * path.length).at)
  const low = Math.min(...line.map(p => p.z))
  const data = new Float32Array(cells * cells * 2)
  for (let j = 0; j < cells; j++) {
    for (let i = 0; i < cells; i++) {
      const [x, y] = [((i + 0.5) / cells - 0.5) * span, ((j + 0.5) / cells - 0.5) * span]
      // The height is shared between the places near the cell, the nearest by far the most, so that it does not jump
      // where the nearest place changes from one side of the blob to another.
      let [best, side, lifts, weights] = [Infinity, 1, 0, 0]
      for (let k = 0; k < count; k++) {
        const [a, b] = [line[k]!, line[(k + 1) % count]!]
        const [dx, dy] = [b.x - a.x, b.y - a.y]
        const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
        const d = (x - a.x - dx * t) ** 2 + (y - a.y - dy * t) ** 2
        const weight = 1 / (d + NEAR) ** 3
        lifts += weight * (a.z + (b.z - a.z) * t - low)
        weights += weight
        if (d < best) [best, side] = [d, dx * (y - a.y) - dy * (x - a.x) >= 0 ? 1 : -1]
      }
      data[2 * (j * cells + i)] = side * Math.sqrt(best)
      data[2 * (j * cells + i) + 1] = lifts / weights
    }
  }
  return { cells, span, data }
}

/** A path's line seen from above, as points every `every` metres. */
export const planOf = (path: Path, every = 1): Point[] =>
  Array.from({ length: Math.max(8, Math.round(path.length / every)) }, (_, i) => {
    const { at } = path.frameAt(i * every)
    return { x: at.x, y: at.y }
  })
