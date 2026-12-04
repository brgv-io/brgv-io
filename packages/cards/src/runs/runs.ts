import { eased, path, problems, ribbon, roughness, surfaceAlong, windowBefore, type Along, type Path, type Rate, type RibbonData, type Segments } from '@brgv/loom'
import { SEGMENTS, TILE_THICKNESS } from '@brgv/motifs'
import { z } from '@brgv/thread'
import { RULES, TWIST_PLACE, type TwistPlace } from '../rules.ts'
import { LEAN_FULL, LEAN_LEAD, MAX_BEND_CHANGE_RULE, MAX_LEAN_CHANGE_RULE, MAX_LEAN_RULE, TILE, cameraFor, easeFor, leanFor, tightestFor, widthOf, type RideSettings } from '../world.ts'

/** A strip ride as a list of runs: where the path goes, and nothing else. Each run is `long` metres and turns `turn`
 * degrees (left +, right −) along it. The path is `lanes` tiles wide, `closed` when it comes back to its start, and
 * its surface turns over `twists` half twists on the way (1 on a closed path makes a Möbius strip). How it eases,
 * leans, twists and is ridden are the world's rules. */
export const RUNS = z.strictObject({
  kind: z.literal('runs'),
  lanes: z.number().int().min(1),
  closed: z.boolean().optional(),
  twists: z.number().int().min(0).optional(),
  runs: z.array(z.strictObject({ long: z.number(), turn: z.number() })).min(1),
})

export type Runs = z.input<typeof RUNS>

const radians = (degrees: number) => (degrees * Math.PI) / 180

/** Each run's steady bend rate, in radians per metre. */
const ratesOf = (card: Runs) => card.runs.map(run => (run.long > 0 ? radians(run.turn) / run.long : 0))

/** The bend window where each run begins, in metres, worked out from how much the bend rate changes there. On an open
 * card the first run has none; on a closed one the first is where the last run meets it. */
export function windowsOf(card: Runs): number[] {
  const rates = ratesOf(card)
  return rates.map((rate, i) => (i === 0 && !card.closed ? 0 : easeFor(rate - rates[(i - 1 + rates.length) % rates.length])))
}

const heldOf = (card: Runs, values: readonly number[]) => card.runs.map((run, i) => ({ long: run.long, value: values[i] }))

/** The bend rate along the runs, in radians per metre: each run's steady rate, each change eased over its own window
 * centred where the runs meet. Every turn is kept whole. */
export const turnOf = (card: Runs): Rate => eased(heldOf(card, ratesOf(card)), windowsOf(card), !!card.closed)

/** How far the surface leans along the runs, in radians, + lowering its left side: worked out from the bend rate eased
 * again over `LEAN_LEAD` times each window, so it leans into each turn before the turn begins and rolls straight on
 * through flat between two turns. */
export function bankOf(card: Runs): Rate {
  const rates = ratesOf(card).map(rate => Math.sign(rate) * Math.min(Math.abs(rate), LEAN_FULL))
  const leading = eased(heldOf(card, rates), windowsOf(card).map(w => LEAN_LEAD * w), !!card.closed)
  return s => leanFor(leading(s))
}

const lengthOf = (card: Runs) => card.runs.reduce((sum, run) => sum + run.long, 0)

/** The path the runs make, starting at 0, 0, 0 facing x. */
export function pathOf(card: Runs): Path {
  return path({ length: lengthOf(card), closed: !!card.closed, turn: turnOf(card) })
}

/** The straight runs, where each begins and how long it is. */
function straightsOf(card: Runs) {
  let at = 0
  return card.runs.flatMap(run => {
    const from = at
    at += run.long
    return run.turn || !(run.long > 0) ? [] : [{ from, long: run.long }]
  })
}

/** How far the card's twist has rolled its surface by each distance, in radians, + lowering its left side: `twists`
 * half turns in all, put where the world's rule says. `even` spreads them evenly along the whole path. `straights`
 * shares them among the straight runs by their lengths, each share turning through a raised-cosine window as wide as
 * its run, so the bends are ridden at a steady roll. No twist, or nowhere to put it, rolls nothing. */
export function twistOf(card: Runs, place: TwistPlace = TWIST_PLACE): Rate | undefined {
  const total = (card.twists ?? 0) * Math.PI
  const length = lengthOf(card)
  if (!total || !(length > 0)) return undefined
  if (place === 'even') return s => (total * s) / length
  const straights = straightsOf(card)
  const straight = straights.reduce((sum, run) => sum + run.long, 0)
  if (!straight) return undefined
  return s => straights.reduce((sum, run) => sum + (total * run.long * windowBefore(s - run.from - run.long / 2, run.long)) / straight, 0)
}

/** The most a twist may roll the surface, in degrees per metre: the smoothness rule's. */
const ROLL_LIMIT = RULES.smoothness.values.lean.value

/** Whether a card's twist fits within the smoothness rule where the world puts it, in a sentence if not. Spread
 * evenly, a half twist turns 180° over the whole path; on the straights, eased, it turns at most twice as fast as
 * its average there, so it needs twice the length. */
function twistRefusals(card: Runs, place: TwistPlace): string[] {
  const halves = card.twists ?? 0
  if (!halves) return []
  const loop = card.closed ? 'loop' : 'path'
  const twists = halves === 1 ? 'A half twist needs' : `${halves} half twists need`
  const turn = `to turn at most ${ROLL_LIMIT}° per metre`
  if (place === 'even') {
    const need = (halves * 180) / ROLL_LIMIT
    const length = lengthOf(card)
    return length < need - 1e-9 ? [`${twists} at least ${say(need)} m of ${loop} ${turn}; this ${loop} is ${say(length)} m.`] : []
  }
  const straight = straightsOf(card).reduce((sum, run) => sum + run.long, 0)
  if (!straight) return [`A twist happens only on straight runs, and this ${loop} has none.`]
  const need = (2 * halves * 180) / ROLL_LIMIT
  return straight < need - 1e-9 ? [`${twists} at least ${say(need)} m of straight runs ${turn}; this ${loop} has ${say(straight)} m.`] : []
}

const tiles = (long: number) => long / TILE
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

/** The card laid at its width. When a turn is tighter than the width allows, as it can be once lanes are added, every
 * run grows by the least factor that lets every turn fit, each rounded up to whole tiles. A loop must keep its exact
 * shape to meet its start, so when rounding would bend it out of shape every run grows instead to a whole number of
 * steps, a step being the most tiles every run's length is a multiple of. A card whose turns already fit, or whose runs
 * are not whole tiles, is laid as it is. */
export function grown(card: Runs): Runs {
  if (!card.runs.every(run => run.long > 0 && Number.isInteger(tiles(run.long)))) return card
  const tightest = tightestFor(widthOf(card.lanes))
  const need = Math.max(1, ...card.runs.map(run => (tightest * Math.abs(radians(run.turn))) / run.long))
  if (need <= 1 + 1e-9) return card
  const longs = card.runs.map(run => Math.ceil(tiles(run.long) * need - 1e-9) * TILE)
  const kept = longs.every((long, i) => long * card.runs[0].long === longs[0] * card.runs[i].long)
  if (card.closed && !kept) {
    const step = card.runs.map(run => tiles(run.long)).reduce(gcd)
    const steps = Math.ceil(need * step - 1e-9)
    card.runs.forEach((run, i) => (longs[i] = (tiles(run.long) / step) * steps * TILE))
  }
  return { ...card, runs: card.runs.map((run, i) => ({ ...run, long: longs[i] })) }
}

const say = (n: number) => String(Math.round(n * 10) / 10)
/** "a" or "an" before a measure, as it is spoken. */
const aOr = (said: string) => (/^(8\d*|11|18)(\.\d+)?$/.test(said) ? 'an' : 'a')
const aTurn = (turn: number) => (turn > 0 ? 'a left turn' : 'a right turn')
const upToTile = (metres: number) => Math.max(TILE, Math.ceil(metres / TILE - 1e-9) * TILE)

/** How much room run `i` needs to ease, in metres: half of the window at each of its ends. */
function roomFor(card: Runs, i: number): number {
  const windows = windowsOf(card)
  const next = i + 1 < card.runs.length ? windows[i + 1] : card.closed ? windows[0] : 0
  return windows[i] / 2 + next / 2
}

/** Where a card breaks the rules about its runs, in sentences by run number: whole tiles, the tightest bend, room to
 * ease, a loop's turns, and room for its twist where `place` puts it. */
export function refusals(card: Runs, place: TwistPlace = TWIST_PLACE): string[] {
  const width = widthOf(card.lanes)
  const tightest = tightestFor(width)
  const found: string[] = []
  const n = card.runs.length
  card.runs.forEach((run, i) => {
    const label = `Run ${i + 1}`
    if (!(run.long > 0)) found.push(`${label} is ${say(run.long)} m; a run is at least one tile, ${TILE} m.`)
    else if (run.long % TILE) found.push(`${label} is ${say(run.long)} m; runs are whole tiles, so it must be a multiple of ${TILE} m, such as ${Math.floor(run.long / TILE) * TILE || TILE} m or ${Math.ceil(run.long / TILE) * TILE} m.`)
  })
  if (found.length) return found
  card.runs.forEach((run, i) => {
    const radius = run.long / Math.abs(radians(run.turn))
    if (run.turn && radius < tightest - 1e-9) {
      found.push(`Run ${i + 1} turns ${Math.abs(run.turn)}° in ${run.long} m, ${aOr(say(radius))} ${say(radius)} m radius; ${aOr(String(width))} ${width} m wide path bends no tighter than ${aOr(String(tightest))} ${tightest} m radius, so this turn needs at least ${upToTile(tightest * Math.abs(radians(run.turn)))} m.`)
    }
  })
  card.runs.forEach((run, i) => {
    const need = roomFor(card, i)
    if (run.long >= need - 1e-9) return
    const [before, after] = [i > 0 || card.closed ? card.runs[(i - 1 + n) % n] : null, i + 1 < n || card.closed ? card.runs[(i + 1) % n] : null]
    const label = `Run ${i + 1} is ${run.long} m`
    if (run.turn) {
      let long = run.long
      while (long < 100000 && roomFor({ ...card, runs: card.runs.map((r, k) => (k === i ? { ...r, long } : r)) }, i) > long + 1e-9) long += TILE
      found.push(`${label}; easing into and out of its ${Math.abs(run.turn)}° ${run.turn > 0 ? 'left' : 'right'} turn needs at least ${long} m.`)
    } else if (before?.turn && after?.turn) {
      found.push(`${label}; going from ${aTurn(before.turn)} to ${Math.sign(before.turn) === Math.sign(after.turn) ? `another ${aTurn(after.turn).slice(2)}` : aTurn(after.turn)} needs at least ${upToTile(need)} m between them.`)
    } else if (after?.turn) {
      found.push(`${label}; easing into the ${aTurn(after.turn).slice(2)} after it needs at least ${upToTile(need)} m.`)
    } else {
      found.push(`${label}; easing out of the ${aTurn(before?.turn ?? 0).slice(2)} before it needs at least ${upToTile(need)} m.`)
    }
  })
  if (card.closed) {
    const total = card.runs.reduce((sum, run) => sum + run.turn, 0)
    const whole = RULES.loops.values.turn.value
    if (Math.abs(total / whole - Math.round(total / whole)) > 1e-9) found.push(`The path is closed, but its turns add up to ${say(total)}°; a loop’s turns must add up to whole turns of ${whole}°.`)
  }
  return [...found, ...twistRefusals(card, place)]
}

export interface Built {
  readonly path: Path | null
  /** The surface's frames along the path, leaning with the bank and rolled by the twist. */
  readonly surface: Along | null
  readonly ribbon: RibbonData | null
  readonly skin: Segments
  /** The world's camera, sized from the card's width. */
  readonly ride: RideSettings
  /** What is wrong with the card, in sentences. When there is anything, there is no ribbon. */
  readonly problems: readonly string[]
  /** The card as laid: its runs grown to fit its width, when they had to be. */
  readonly laid: Runs | null
}

/** Builds a runs card by the world's rules: its path, the leaning and twisting surface along it in the tile's
 * thickness, the segments skin with the card's lanes, and the camera for its width. Its runs are first grown to fit
 * its width (`grown`), so adding lanes makes the path bigger rather than refusing it. A card that breaks a rule about
 * its runs is refused with those sentences alone; otherwise the path itself is checked. `place` is where the twist
 * happens: the world's rule, given only to compare the choices in pictures. */
export function build(card: unknown, place: TwistPlace = TWIST_PLACE): Built {
  const parsed = RUNS.safeParse(card)
  const lanes = parsed.success ? parsed.data.lanes : SEGMENTS.lanes
  const skin: Segments = { ...SEGMENTS, lanes }
  const ride = cameraFor(widthOf(lanes))
  if (!parsed.success) {
    const said = parsed.error.issues.map(issue => issue.code === 'unrecognized_keys'
      ? `A card cannot say ${issue.keys.map(key => [...issue.path, key].join('.')).join(' or ')}: only where the path goes; the world's rules decide the rest.`
      : `The card's ${issue.path.join('.') || 'shape'} is not right: ${issue.message}.`)
    return { path: null, surface: null, ribbon: null, skin, ride, problems: said, laid: null }
  }
  const laid = grown(parsed.data)
  const refused = refusals(laid, place)
  if (refused.length) return { path: null, surface: null, ribbon: null, skin, ride, problems: refused, laid }
  const p = pathOf(laid)
  const [bank, twist] = [bankOf(laid), twistOf(laid, place)]
  const size = { width: widthOf(lanes), thickness: TILE_THICKNESS, bank, twist }
  const found = [
    ...problems(p, { ...size, clearance: RULES.clearance.values.gap.value, maxLean: MAX_LEAN_RULE + 1e-9 }),
    ...roughness(p, bank, { bend: MAX_BEND_CHANGE_RULE, lean: MAX_LEAN_CHANGE_RULE }, twist),
  ]
  return { path: p, surface: surfaceAlong(p, bank, twist), ribbon: found.length ? null : ribbon(p, size), skin, ride, problems: found, laid }
}
