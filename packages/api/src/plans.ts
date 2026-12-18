/* A world's plan (W-040 to W-044). Bhargav says what he wants in a world in words, to an agent. The agent writes a
   plan from them and registers it here, as it registers an element, and only then does the plan show on the world's
   page, waiting for his yes. A plan is the floor every world is built on, X tiles by Y tiles; the elements the world
   needs, each with one line and its size in tiles; where each one stands on the floor; and what the agent assumed
   that he did not say. An element that does not exist yet is drawn as a plain block of its size. Approving a plan is
   his alone, and it approves that plan and nothing else. Registering again makes a new plan, which waits for his yes
   in its turn: a plan never changes, and nothing is deleted. */
import { z } from 'zod'
import { SOME_WORDS, WorldId } from '@brgv/world'
import { ElementId, ElementName, ElementSays } from './elements.ts'
import { Label, When, answers, fn } from './function.ts'

/** The most tiles a floor has along a side, and the most steps a block is high: 100 steps are 20 m. */
export const FLOOR_MOST = 100
export const BLOCK_STEPS_MOST = 100
/** The most a plan holds: of what he said, elements, places, and lines of what was assumed. */
export const PLAN_SAID_MOST = 2000
export const PLAN_ELEMENTS_MOST = 40
export const PLAN_PLACES_MOST = 2000
export const PLAN_ASSUMED_MOST = 20
export const PLAN_ASSUMED_LINE_MOST = 200

const tiles = (description: string) => z.number().int().min(1).max(FLOOR_MOST).meta({ description })

/** The floor a world is built on (W-040): X tiles by Y tiles. A tile is 1 m by 1 m (W-037). */
export const Floor = z.strictObject({
  x: tiles('How many tiles the floor is along X.'),
  y: tiles('How many tiles the floor is along Y.'),
}).meta({ title: 'Floor', description: 'The floor a world is built on: X tiles by Y tiles, each 1 m by 1 m.' })
export type Floor = z.infer<typeof Floor>

/** How large an element is, as the plan needs it: its footprint in whole tiles, and its height in steps of 0.2 m. */
export const BlockSize = z.strictObject({
  x: tiles('How many tiles it covers along X.'),
  y: tiles('How many tiles it covers along Y.'),
  steps: z.number().int().min(1).max(BLOCK_STEPS_MOST).meta({ description: 'How high it is, in steps of 0.2 m: 5 steps are 1 m.' }),
}).meta({ title: 'Block size', description: 'An element\'s size in a plan: its footprint in whole tiles, and its height in steps of 0.2 m.' })
export type BlockSize = z.infer<typeof BlockSize>

/** An element a plan needs, whether it exists or not. */
export const PlanElement = z.strictObject({
  id: ElementId,
  name: ElementName,
  says: ElementSays,
  size: BlockSize,
}).meta({ title: 'Plan element', description: 'An element a plan needs: its id, its name, one line on what it is, and its size. One the kit does not have yet is drawn as a plain block of that size.' })
export type PlanElement = z.infer<typeof PlanElement>

/** Where one element stands on the floor. */
export const PlanPlace = z.strictObject({
  element: ElementId.meta({ description: 'Which of the plan\'s elements stands here, by its id.' }),
  x: z.number().int().min(0).max(FLOOR_MOST - 1).meta({ description: 'The tile its corner nearest the floor\'s first corner is on, along X, counted from 0.' }),
  y: z.number().int().min(0).max(FLOOR_MOST - 1).meta({ description: 'The same along Y, counted from 0.' }),
}).meta({ title: 'Plan place', description: 'One element standing on the floor: which, and the tile its nearest corner is on.' })
export type PlanPlace = z.infer<typeof PlanPlace>

const said = z.string().trim().min(1).max(PLAN_SAID_MOST).regex(SOME_WORDS, { error: 'must not be empty.' }).meta({ description: 'What Bhargav said he wants in the world, in his own words.' })
const assumed = z.array(z.string().trim().min(1).max(PLAN_ASSUMED_LINE_MOST).regex(/^[^\r\n]*\S[^\r\n]*$/, { error: 'must be one line, and not empty.' })).max(PLAN_ASSUMED_MOST)
  .meta({ description: 'What the agent assumed that he did not say, a plain sentence each, such as "The path is 2 tiles wide." He corrects these in words.' })

/** What an agent writes: the plan itself, before the server numbers it. */
export const PlanDraft = z.strictObject({
  said,
  floor: Floor,
  elements: z.array(PlanElement).max(PLAN_ELEMENTS_MOST).meta({ description: 'The elements the world needs, in the order they are listed to him.' }),
  places: z.array(PlanPlace).max(PLAN_PLACES_MOST).meta({ description: 'Where each element stands on the floor: one entry for each time it stands.' }),
  assumed,
}).meta({ title: 'Plan draft', description: 'A plan as an agent writes it: what he said, the floor, the elements, where they stand, and what was assumed.' })
export type PlanDraft = z.infer<typeof PlanDraft>

/** What is wrong with a plan beyond its shape, a sentence each: two elements with one id, a place that names no
 * element of the plan, and an element standing past the floor's edge. Empty when nothing is. The server holds every
 * plan to this, and `brgv plan register` does before it sends one. */
export function planProblems(plan: PlanDraft): string[] {
  const problems: string[] = []
  const byId = new Map<string, PlanElement>()
  for (const element of plan.elements) {
    if (byId.has(element.id)) problems.push(`Two of the plan's elements have the id ${element.id}: each has its own.`)
    else byId.set(element.id, element)
  }
  plan.places.forEach((place, at) => {
    const element = byId.get(place.element)
    if (!element) return void problems.push(`Place ${at} names the element ${place.element}, which the plan does not list: its elements are ${[...byId.keys()].join(', ') || 'none'}.`)
    const [endX, endY] = [place.x + element.size.x, place.y + element.size.y]
    if (endX > plan.floor.x || endY > plan.floor.y) {
      problems.push(`Place ${at} stands ${element.name} past the floor's edge: at ${place.x}, ${place.y} it reaches ${endX}, ${endY}, and the floor is ${plan.floor.x} by ${plan.floor.y} tiles.`)
    }
  })
  return problems
}

/** A plan as the server keeps it. */
export const Plan = PlanDraft.extend({
  world: WorldId,
  number: z.number().int().min(1).meta({ description: 'Which of the world\'s plans this is: 1 for the first registered, and one more with each.' }),
  registeredBy: Label.meta({ description: 'Who registered it: the caller\'s name, as given.' }),
  registeredAt: When,
  approvedAt: When.nullable().meta({ description: 'When Bhargav approved it: null while it waits for his yes.' }),
}).meta({ title: 'Plan', description: 'A world\'s plan, as registered: waiting for his yes, or approved.' })
export type Plan = z.infer<typeof Plan>

export const register = fn({
  name: 'plans_register',
  module: 'plans',
  description: `Registers a plan for a world: what Bhargav said, the floor (X tiles by Y tiles, at most ${FLOOR_MOST} a side), the elements the world needs, where each stands on the floor, and what was assumed. It shows at once on the world's page, waiting for his yes. It becomes the world's plan, numbered one more than the last; the earlier plans are kept, and a plan never changes. A place gives the tile an element's nearest corner is on, counted from 0. It refuses a world there is not, an archived world, two elements with one id, a place that names no element of the plan, and an element standing past the floor's edge.`,
  args: PlanDraft.extend({ world: WorldId }),
  answer: answers({ plan: Plan }),
  safeToRepeat: true,
  repeat: 'The same plan again, while it is still the world\'s latest, answers with that plan and registers nothing.',
  writes: ['plans'],
  callers: ['owner', 'agent'],
})

export const show = fn({
  name: 'plans_show',
  module: 'plans',
  description: 'Shows a world\'s plan: the latest one registered, with whether it waits for his yes or is approved. Before any plan is registered the plan is null. A viewer asks again every few seconds, so a plan registered again shows by itself; an agent asks to learn whether its plan is approved. It refuses a world there is not.',
  args: z.strictObject({ world: WorldId }),
  answer: answers({ plan: Plan.nullable().meta({ description: 'The world\'s latest plan: null when none is registered.' }) }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const approve = fn({
  name: 'plans_approve',
  module: 'plans',
  description: 'Approves a world\'s plan: Bhargav\'s yes, in the lab. It approves that plan of how the world looks and nothing else (W-043); after it, agents take the plan over. The call names the plan by its number, so what is approved is what he saw: when a newer plan has been registered since, it is refused and says so. It refuses a world there is not and a number the world has no plan by.',
  args: z.strictObject({
    world: WorldId,
    plan: Plan.shape.number.meta({ description: 'The plan he approves, by its number: the one the page showed him.' }),
  }),
  answer: answers({ plan: Plan }),
  safeToRepeat: true,
  repeat: 'Approving an approved plan changes nothing, and answers with the plan as it is.',
  writes: ['plans'],
  callers: ['owner'],
})

export const functions = [register, show, approve] as const
