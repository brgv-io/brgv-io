import { STEP, type Path, type Rate } from './path.ts'
import { surfaceAlong, type SurfaceSize } from './surface.ts'
import { angle, distance } from './vector.ts'
import { aOr, degrees, say } from './words.ts'

/** How far a closed path's end may be from its start, in metres, and how far it may face away from it, in radians. */
export const CLOSE_TOLERANCE = { gap: 0.01, angle: Math.PI / 360 }

/** The room two parts of a path need between their centre lines beyond the surface's width, in metres. */
export const CLEARANCE = 2

/** The most a surface may lean, in radians. */
export const MAX_LEAN = (75 * Math.PI) / 180

/** How finely the checks walk a path for parts that come too close, in metres. */
const NEAR_STEP = 1

/** The most a surface's lean may change, in radians per metre: faster, it visibly twists under the rider. */
export const MAX_LEAN_CHANGE = Math.PI / 180

/** The most a path's bend, climb or twist may change, in radians per metre per metre: a bend tightens from straight to
 * a 15 m radius, the tightest a 30 m surface takes, over no less than about 40 m. */
export const MAX_BEND_CHANGE = (0.1 * Math.PI) / 180

/** How much a rate's change may differ between samples `STEP` metres apart, as a share of its limit. More is a
 * corner: the rate starts or stops changing all at once, which the eye sees as a sudden twist, bend or bump. */
export const CORNER = 0.05

/** The surface a path carries, as the checks see it, and the limits a world may set in place of loom's own: the room
 * two parts need beyond the width (`clearance`, metres) and the steepest lean (`maxLean`, radians). */
export interface Checked extends Pick<SurfaceSize, 'width'> {
  readonly bank?: Rate
  /** How far a twist has rolled the surface, in radians (`RibbonOptions.twist`). */
  readonly twist?: Rate
  readonly clearance?: number
  readonly maxLean?: number
}

/** What is wrong with a path and the surface on it, in sentences that say where by distance along the path. Empty
 * when nothing is. */
export function problems(p: Path, surface: Checked): string[] {
  if (!(p.length > 0)) return [`The path is ${say(p.length || 0)} m long; it must be longer than 0 m.`]
  const { width, bank, twist, clearance = CLEARANCE, maxLean = MAX_LEAN } = surface
  return [...tightBends(p, width, bank, twist), ...steepLeans(p, bank, maxLean), ...unclosed(p, twist), ...nearParts(p, width, clearance)]
}

/** How fast a world lets a path's rates change, in place of loom's own: `bend` for its bend, climb and twist, in
 * radians per metre per metre, and `lean` for the surface's lean, in radians per metre. */
export interface Limits {
  readonly bend?: number
  readonly lean?: number
}

/** Where a rate fed to the path or its surface (its bend, climb, twist and the surface's lean) has a corner or
 * changes too fast, in sentences by distance. Given a surface `twist`, its roll counts with the lean, and the two are
 * checked together as the surface's roll. Sampled every `STEP` metres. Empty when every rate is smooth. */
export function roughness(p: Path, bank?: Rate, limits: Limits = {}, twist?: Rate): string[] {
  if (!(p.length > 0)) return []
  const along = surfaceAlong(p, bank, twist)
  const { bend = MAX_BEND_CHANGE, lean = MAX_LEAN_CHANGE } = limits
  const rates = [
    { name: 'bend', rate: p.turnAt, limit: bend, unit: '°/m' },
    { name: 'climb', rate: p.climbAt, limit: bend, unit: '°/m' },
    { name: 'twist', rate: p.twistAt, limit: bend, unit: '°/m' },
    { name: twist ? 'roll' : 'lean', rate: along.rollAt, limit: lean, unit: '°' },
  ]
  const n = Math.max(1, Math.ceil(p.length / STEP))
  const h = p.length / n
  const found: { s: number; said: string }[] = []
  for (const { name, rate, limit, unit } of rates) {
    const values = Array.from({ length: n + 1 }, (_, k) => rate(k * h))
    const slopes = values.slice(1).map((v, k) => (v - values[k]) / h)
    const fine = (radians: number, digits = 2) => `${Number(((radians * 180) / Math.PI).toPrecision(digits)) * +(Math.abs(radians) > 1e-9)}${unit}`
    // A rate just over its limit is said finely enough to tell the two apart.
    const over = (radians: number) => (fine(radians) === fine(limit) ? fine(radians, 4) : fine(radians))
    let worst: { s: number; fast: number; jump: number; from: number; to: number } | null = null
    for (let k = 0; k <= n; k++) {
      const d = slopes[k] ?? 0
      const before = k > 0 ? slopes[k - 1] : p.closed ? slopes[n - 1] : d
      const [fast, jump] = [k < n && Math.abs(d) > limit ? Math.abs(d) : 0, k < n && Math.abs(d - before) > CORNER * limit ? Math.abs(d - before) : 0]
      if (fast || jump) {
        if (!worst || fast > worst.fast || (!worst.fast && jump > worst.jump)) worst = { s: fast ? (k + 0.5) * h : k * h, fast, jump, from: before, to: d }
        continue
      }
      if (!worst) continue
      const said = worst.fast
        ? `At ${say(worst.s)} m the ${name} changes too fast: by ${over(worst.fast)} per metre; at most ${fine(limit)} per metre.`
        : `At ${say(worst.s)} m the ${name} ${Math.abs(worst.to) > Math.abs(worst.from) ? 'starts' : 'stops'} too suddenly: within ${STEP} m its change goes from ${fine(Math.abs(worst.from))} to ${fine(Math.abs(worst.to))} per metre; it may differ by at most ${fine(CORNER * limit)} per metre.`
      found.push({ s: worst.s, said })
      worst = null
    }
  }
  return found.sort((a, b) => a.s - b.s).map(f => f.said)
}

/** Each stretch where the path bends tighter than the surface's half-width as seen from above, (width / 2) ×
 * |cos(roll)|, the roll being its lean and twist, named at its tightest point: there the inside edge of the surface
 * would fold over itself. A surface standing on its edge cannot fold. */
function tightBends(p: Path, width: number, bank?: Rate, twist?: Rate): string[] {
  const found: string[] = []
  const along = surfaceAlong(p, bank, twist)
  const n = Math.max(1, Math.ceil(p.length / STEP))
  let tightest: { s: number; radius: number; need: number; lean: number } | null = null
  for (let k = 0; k <= n; k++) {
    const s = (k / n) * p.length
    const radius = 1 / Math.abs(p.turnAt(s))
    // How far the surface tips from the path's own up, from 0° to 90°.
    const lean = Math.acos(Math.min(1, Math.abs(Math.cos(along.rollAt(s)))))
    const need = (width / 2) * Math.cos(lean)
    if (radius < need && k < n) {
      if (!tightest || radius / need < tightest.radius / tightest.need) tightest = { s, radius, need, lean }
    } else if (tightest) {
      const leaning = degrees(Math.abs(tightest.lean)) > 0 ? ` leaning ${degrees(Math.abs(tightest.lean))}°` : ''
      found.push(`At ${say(tightest.s)} m the path bends with ${aOr(say(tightest.radius))} ${say(tightest.radius)} m radius; ${aOr(say(width))} ${say(width)} m wide surface${leaning} needs at least ${say(tightest.need)} m.`)
      tightest = null
    }
  }
  return found
}

/** Each stretch where the surface leans more than `maxLean`, named where it leans most. */
function steepLeans(p: Path, bank: Rate | undefined, maxLean: number): string[] {
  if (!bank) return []
  const found: string[] = []
  const along = surfaceAlong(p, bank)
  const n = Math.max(1, Math.ceil(p.length / STEP))
  let steepest: { s: number; lean: number } | null = null
  for (let k = 0; k <= n; k++) {
    const s = (k / n) * p.length
    const lean = Math.abs(along.bankAt(s))
    if (lean > maxLean) {
      if (!steepest || lean > steepest.lean) steepest = { s, lean }
    }
    if (steepest && (lean <= maxLean || k === n)) {
      found.push(`At ${say(steepest.s)} m the surface leans ${degrees(steepest.lean)}°; it may lean at most ${degrees(maxLean)}°.`)
      steepest = null
    }
  }
  return found
}

/** A closed path must end where it starts, facing the same way, with left and up as they were or both swapped, and a
 * twist must turn its surface a whole number of half turns in a lap. */
function unclosed(p: Path, twist?: Rate): string[] {
  if (!p.closed) return []
  const [start, end] = [p.frameAt(0), p.end]
  const found: string[] = []
  const gap = distance(start.at, end.at)
  if (gap > CLOSE_TOLERANCE.gap) found.push(`The path is closed, but its end is ${say(gap)} m from its start.`)
  const facing = angle(start.forward, end.forward)
  if (facing > CLOSE_TOLERANCE.angle) found.push(`The path is closed, but its end faces ${degrees(facing)}° away from its start.`)
  const roll = angle(start.up, end.up)
  const off = Math.min(roll, Math.PI - roll)
  if (off > CLOSE_TOLERANCE.angle) found.push(`The path is closed, but its end is rolled ${degrees(roll)}° from its start; it must be 0° or 180°.`)
  if (twist) {
    const turned = twist(p.length) - twist(0)
    const halves = turned / Math.PI
    if (Math.abs(halves - Math.round(halves)) * Math.PI > CLOSE_TOLERANCE.angle) found.push(`The path is closed, but its twist turns the surface ${degrees(Math.abs(turned))}° in a lap; it must be a whole number of half turns, 180° each.`)
  }
  return found
}

/** Pairs of points far apart along the path whose straight distance is less than the width plus `clearance`.
 * Only places where the two parts are closest count, so the inside of a bend is never mistaken for a near part. */
function nearParts(p: Path, width: number, clearance: number): string[] {
  const need = width + clearance
  const n = Math.max(2, Math.ceil(p.length / NEAR_STEP))
  const count = p.closed ? n : n + 1
  const points = Array.from({ length: count }, (_, i) => p.frameAt((i / n) * p.length).at)
  const along = (i: number, j: number) => {
    const d = (Math.abs(i - j) / n) * p.length
    return p.closed ? Math.min(d, p.length - d) : d
  }
  const at = (i: number) => (p.closed ? ((i % count) + count) % count : i)
  const gap = (i: number, j: number) => {
    const [a, b] = [at(i), at(j)]
    return a < 0 || b < 0 || a >= count || b >= count ? Infinity : distance(points[a], points[b])
  }
  const close: { i: number; j: number; gap: number }[] = []
  for (let i = 0; i < count; i++) {
    for (let j = i + 1; j < count; j++) {
      if (along(i, j) <= need) continue
      const d = gap(i, j)
      if (d >= need) continue
      const closest = [[-1, 0], [1, 0], [0, -1], [0, 1]].every(([di, dj]) => d <= gap(i + di, j + dj))
      if (closest) close.push({ i, j, gap: d })
    }
  }
  // Two closest pairs are one encounter when the parts stay too close all the way from one pair to the other.
  const oneEncounter = (a: { i: number; j: number }, b: { i: number; j: number }) => {
    const steps = Math.max(Math.abs(b.i - a.i), Math.abs(b.j - a.j))
    for (let k = 1; k < steps; k++) {
      if (gap(Math.round(a.i + ((b.i - a.i) * k) / steps), Math.round(a.j + ((b.j - a.j) * k) / steps)) >= need) return false
    }
    return true
  }
  close.sort((a, b) => a.gap - b.gap)
  const named: typeof close = []
  for (const pair of close) if (!named.some(q => oneEncounter(q, pair))) named.push(pair)
  return named.sort((a, b) => a.i - b.i).map(({ i, j, gap }) => {
    const [s, t] = [(i / n) * p.length, (j / n) * p.length]
    const where = gap < NEAR_STEP ? 'crosses itself' : `comes within ${say(gap)} m of itself`
    return `At ${say(s)} m the path ${where} at ${say(t)} m; ${aOr(say(width))} ${say(width)} m wide surface needs ${say(need)} m between its parts.`
  })
}
