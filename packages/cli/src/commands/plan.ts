/* The plan commands (W-040 to W-044): an agent's way to put a world's plan in front of Bhargav. He says what he wants
   in words; the agent writes a plan from them, and world plan register sends it to brgv.io's server, as element
   register sends an element. Only then does it show on the world's page, where he approves it. world plan show reads
   the world's plan back, so the agent learns of his yes. Neither writes a file. */
import * as plans from '@brgv/api/plans'
import { KIT } from '@brgv/motifs'
import { call, serverOf } from '../server.ts'
import type { Answer } from './index.ts'

const no = (...problems: string[]) => ({ ok: false as const, problems })

/** Where the control center shows a world's plan. */
const pageOf = (world: string) => `#/world-lab/world/${world}/plan`

/** The plan's elements the kit does not have yet, by their ids: what there is to build once the plan is approved. */
const toBuild = (plan: plans.PlanDraft) => plan.elements.filter(each => !KIT.some(made => made.id === each.id)).map(each => each.id)

/** Where a plan stands: waiting for his yes, or approved. */
const stateOf = (plan: plans.Plan) => (plan.approvedAt === null ? 'waiting' : 'approved')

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
  return { ok: true, changed: registered.number !== before.answer.plan?.number, world, plan: registered, state: stateOf(registered), toBuild: toBuild(registered), page: pageOf(world) }
}

export async function planShow({ world }: { world: string }): Promise<Answer> {
  const reached = serverOf()
  if (!reached.ok) return reached
  const called = await call(reached.server, plans.show, { world })
  if (!called.answered) return no(...called.problems)
  if (!called.answer.ok) return called.answer
  const { plan } = called.answer
  return { ok: true, world, plan, state: plan ? stateOf(plan) : 'none', toBuild: plan ? toBuild(plan) : [], page: pageOf(world) }
}
