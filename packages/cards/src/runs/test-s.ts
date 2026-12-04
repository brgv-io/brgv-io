import { controlsFor, z, type Item } from '@brgv/thread'
import { DRAWS, EFFECTS, VIEWS, type Draw, type Effect, type View } from '../ride.ts'
import type { Runs } from './runs.ts'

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

const number = (min: number, max: number, step: number, title: string) => z.number().min(min).max(max).multipleOf(step).meta({ title })

/** Controls for a runs card: its lanes, its half twists when it says any, each run's length and turn, and how it is
 * shown (the view, tiles or strip, and the tiles' effect). Everything else is a rule. */
export const runsControls = (card: Shown<Runs>) => controlsFor(card, {
  lanes: number(1, 5, 1, 'Lanes'),
  ...(card.twists === undefined ? {} : { twists: number(0, 4, 1, 'Half twists') }),
  ...Object.fromEntries(card.runs.flatMap((_, i) => [
    [`runs.${i}.long`, number(10, 500, 10, `Run ${i + 1}: long (m)`)],
    [`runs.${i}.turn`, number(-360, 360, 5, `Run ${i + 1}: turn (°)`)],
  ])),
  view: z.enum(VIEWS).meta({ title: 'View' }),
  draw: z.enum(DRAWS).meta({ title: 'Draw' }),
  effect: z.enum(EFFECTS).meta({ title: 'Effect' }),
})

/** A runs card as an item under `group`, ridden by default, drawn as tiles at rest. */
export function runsItem(id: string, name: string, says: string, card: Runs, group = 'Examples'): Item<Shown<Runs>> {
  const data: Shown<Runs> = { ...card, view: 'ride', draw: 'tiles', effect: 'none' }
  return { id: `runs/${id}`, name, kind: 'card', group, says, data, controls: runsControls(data) }
}

export const testS = runsItem('test-s', 'Test S', 'A test strip: straight, 90° left, straight, 90° right, straight.', TEST_S)
