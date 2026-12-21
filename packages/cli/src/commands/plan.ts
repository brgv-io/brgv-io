/* The plan commands (W-040 to W-044): an agent's way to put a world's plan in front of Bhargav, and to make the world
   it is for (W-049). He says what he wants in words; world create makes the world; the agent writes a plan from
   them, and world plan register sends it to brgv.io's server, as element register sends an element. Only then does it show on the world's page, where he approves it. world plan show reads
   the world's plan back, so the agent learns of his yes. Neither writes a file. Both say which of the plan's elements
   are made, the kit's own or ones Bhargav approved a build of (W-047), and which are still to build. */
import * as elements from '@brgv/api/elements'
import * as plans from '@brgv/api/plans'
import * as worlds from '@brgv/api/worlds'
import { KIT } from '@brgv/motifs'
import { call, serverOf } from '../server.ts'
import type { Answer } from './index.ts'

const no = (...problems: string[]) => ({ ok: false as const, problems })

/** Where the control center shows a world's plan. */
const pageOf = (world: string) => `#/world-lab/world/${world}/plan`

type Server = Extract<ReturnType<typeof serverOf>, { ok: true }>['server']

/** The elements Bhargav has made on the server, by id, with the build that is made. A server built before made
 * elements has none. */
async function madeOn(server: Server): Promise<{ readonly ok: true; readonly made: ReadonlyMap<string, number> } | { readonly ok: false; readonly problems: readonly string[] }> {
  const called = await call(server, elements.made, {})
  if (!called.answered) return no(...called.problems)
  return { ok: true, made: new Map(called.answer.ok ? called.answer.made.map(each => [each.id, each.build]) : []) }
}

/** The plan's elements that are made, by id, with where from: the kit, or the build Bhargav approved. */
const madeIn = (plan: plans.PlanDraft, made: ReadonlyMap<string, number>) =>
  plan.elements.flatMap(each => (KIT.some(kit => kit.id === each.id) ? [{ id: each.id, from: 'kit' }] : made.has(each.id) ? [{ id: each.id, from: `build ${made.get(each.id)}` }] : []))

/** The plan's elements not made yet, by their ids: what there is to build once the plan is approved. */
const toBuild = (plan: plans.PlanDraft, made: ReadonlyMap<string, number>) => plan.elements.filter(each => !KIT.some(kit => kit.id === each.id) && !made.has(each.id)).map(each => each.id)

/** Where a plan stands: waiting for his yes, or approved. */
const stateOf = (plan: plans.Plan) => (plan.approvedAt === null ? 'waiting' : 'approved')

export async function worldCreate(args: { name: string; description: string }): Promise<Answer> {
  const reached = serverOf()
  if (!reached.ok) return reached
  const called = await call(reached.server, worlds.create, args)
  if (!called.answered) return no(...called.problems)
  if (!called.answer.ok) return called.answer
  const { world } = called.answer
  return { ok: true, world, page: `#/world-lab/world/${world.id}` }
}

export async function planRegister({ world, plan }: { world: string; plan: plans.PlanDraft }): Promise<Answer> {
  const wrong = plans.planProblems(plan)
  if (wrong.length) return no(...wrong)
  const reached = serverOf()
  if (!reached.ok) return reached
  const before = await call(reached.server, plans.show, { world })
  if (!before.answered) return no(...before.problems)
  if (!before.answer.ok) return before.answer
  const called = await call(reached.server, plans.register, { world, ...plan })
  if (!called.answered) return no(...called.problems)
  if (!called.answer.ok) return called.answer
  const registered = called.answer.plan
  const made = await madeOn(reached.server)
  if (!made.ok) return made
  return { ok: true, changed: registered.number !== before.answer.plan?.number, world, plan: registered, state: stateOf(registered), made: madeIn(registered, made.made), toBuild: toBuild(registered, made.made), page: pageOf(world) }
}

export async function planShow({ world }: { world: string }): Promise<Answer> {
  const reached = serverOf()
  if (!reached.ok) return reached
  const called = await call(reached.server, plans.show, { world })
  if (!called.answered) return no(...called.problems)
  if (!called.answer.ok) return called.answer
  const { plan } = called.answer
  const made = await madeOn(reached.server)
  if (!made.ok) return made
  return { ok: true, world, plan, state: plan ? stateOf(plan) : 'none', made: plan ? madeIn(plan, made.made) : [], toBuild: plan ? toBuild(plan, made.made) : [], page: pageOf(world) }
}
