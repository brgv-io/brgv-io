import { controlsFor, z, type Item } from '@brgv/thread'
import { DRAWS, EFFECTS, VIEWS, type Draw, type Effect, type View } from '../ride.ts'
import { grown, refusals, type Runs } from './runs.ts'

/** A plain test shape, not a design. */
export const TEST_S: Runs = {
  kind: 'runs',
  lanes: 3,
  runs: [
    { long: 50, turn: 0 },
    { long: 100, turn: 90 },
    { long: 50, turn: 0 },
    { long: 100, turn: -90 },
    { long: 50, turn: 0 },
  ],
}

/** A card as a viewer shows it: riding along it, from above, or turning around it; drawn as tiles or as a strip; and
 * with which of the tiles' trial effects. */
export type Shown<Card> = Card & { readonly view: View; readonly draw: Draw; readonly effect: Effect }

const number = (min: number, max: number, step: number, title: string, says: string) => z.number().min(min).max(max).multipleOf(step).meta({ title, description: says })

/** The longest a run's control goes, in metres: room for a run grown to fit five lanes. */
export const LONGEST_RUN = 2000

/** Controls for a runs card: its lanes, its half twists when it says any, each run's length and turn, and how it is
 * shown (the view, tiles or strip, and the tiles' effect), each with what it does. Everything else is a rule. */
export const runsControls = (card: Shown<Runs>) => controlsFor(card, {
  lanes: number(1, 5, 1, 'Lanes', 'How many lanes wide the path is, each one tile, 10 m. More lanes need wider bends, so the runs grow to fit.'),
  ...(card.twists === undefined ? {} : { twists: number(0, 4, 1, 'Half twists', 'How many times the surface turns half over on the way. One makes a Möbius strip: once round, you are on the other face.') }),
  ...Object.fromEntries(card.runs.flatMap((_, i) => [
    [`runs.${i}.long`, number(10, LONGEST_RUN, 10, `Run ${i + 1}: long (m)`, `How far run ${i + 1} goes, in whole 10 m tiles. It grows by itself when a bend is too tight for the lanes.`)],
    [`runs.${i}.turn`, number(-360, 360, 5, `Run ${i + 1}: turn (°)`, `How far run ${i + 1} turns over its length: left above 0, right below, straight at 0.`)],
  ])),
  view: z.enum(VIEWS).meta({ title: 'View', description: 'Ride along the path, see it all from above, or turn around it. Scrolling moves the ride and the turn.' }),
  draw: z.enum(DRAWS).meta({ title: 'Draw', description: 'Draw the surface as its tiles, one to a cell, or as one smooth strip.' }),
  effect: z.enum(EFFECTS).meta({ title: 'Effect', description: 'A trial effect as the tiles appear: build, lift or fade. None shows them at rest.' }),
})

/** The runs card the controls' values say. `closed` is the card's own. */
function cardOf(values: Readonly<Record<string, unknown>>, closed?: boolean): Runs {
  const runs: { long: number; turn: number }[] = []
  for (let i = 0; `runs.${i}.long` in values; i++) runs.push({ long: values[`runs.${i}.long`] as number, turn: values[`runs.${i}.turn`] as number })
  return { kind: 'runs', lanes: values.lanes as number, closed, ...(values.twists === undefined ? {} : { twists: values.twists as number }), runs }
}

/** Whether the rules about runs let the controls' values be laid as they are: whole tiles, the tightest bend, room to
 * ease, a loop's turns and room for its twist. The path's own checks (clearance and smoothness) are left to `build`. */
export const allowsRuns = (values: Readonly<Record<string, unknown>>, closed?: boolean) => refusals(cardOf(values, closed)).length === 0

/** The controls' values after one changes, with each run's length grown to fit the lanes as the rules lay it, so the
 * sliders show the path that is drawn. `closed` is the card's own. A card that would grow past the controls is left as
 * it is. */
export function followRuns(values: Readonly<Record<string, unknown>>, closed?: boolean): Record<string, unknown> {
  const laid = grown(cardOf(values, closed))
  if (laid.runs.some(run => run.long > LONGEST_RUN)) return { ...values }
  return { ...values, ...Object.fromEntries(laid.runs.map((run, i) => [`runs.${i}.long`, run.long])) }
}

/** A runs card as an item under `group`, ridden by default, drawn as tiles at rest. */
export function runsItem(id: string, name: string, says: string, card: Runs, group = 'Examples'): Item<Shown<Runs>> {
  const data: Shown<Runs> = { ...card, view: 'ride', draw: 'tiles', effect: 'none' }
  return { id: `runs/${id}`, name, kind: 'card', group, says, data, controls: runsControls(data), follow: values => followRuns(values, card.closed), allows: values => allowsRuns(values, card.closed) }
}

export const testS = runsItem('test-s', 'Test S', 'A test strip: straight, 90° left, straight, 90° right, straight.', TEST_S)
