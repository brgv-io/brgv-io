/* A world's plans (W-040 to W-044): an agent registers a plan from what Bhargav said, as it registers an element, and
   the plan then shows on the world's page for his yes. Each registering makes the world's next plan; a plan never
   changes, but for his yes, which is given once. Nothing is deleted. */
import * as plans from '@brgv/api/plans'
import type { ArgsOf } from '@brgv/api'
import type { Core } from '../core.ts'
import type { Queries } from '../database.ts'
import { menuModule, type Call, type Worked } from '../menu.ts'
import { Refused, STATUS } from '../refusal.ts'
import { existingWorld } from '../rows.ts'

type F = typeof plans

interface PlanRow {
  readonly world: string
  readonly number: number
  readonly plan: plans.PlanDraft
  readonly registered_by: string
  readonly registered_at: Date
  readonly approved_at: Date | null
}

const planOf = (row: PlanRow): plans.Plan => ({
  ...row.plan,
  world: row.world,
  number: row.number,
  registeredBy: row.registered_by,
  registeredAt: row.registered_at.toISOString(),
  approvedAt: row.approved_at?.toISOString() ?? null,
})

/** A world's latest plan, or undefined before any is registered. */
async function latestRow(q: Queries, world: string): Promise<PlanRow | undefined> {
  return (await q.query<PlanRow & Record<string, unknown>>('select * from plans where world = $1 order by number desc limit 1', [world])).rows[0]
}

export class Plans {
  readonly #core: Core
  constructor(core: Core) {
    this.#core = core
  }

  /** Safe to repeat: the same plan again, while it is still the world's latest, registers nothing. */
  async plans_register({ world, ...draft }: ArgsOf<F['register']>, call: Call): Promise<Worked<F['register']>> {
    const problems = plans.planProblems(draft)
    if (problems.length) throw new Refused(STATUS.failsCheck, problems)
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      // The world's row is locked, so two registerings for one world wait for each other and take numbers in turn.
      const row = await existingWorld(q, world, true)
      if (row.archived_at) throw new Refused(STATUS.failsCheck, [`The world ${row.name} is archived: a plan is for a world that is still being built.`])
      const latest = await latestRow(q, world)
      const sent = JSON.stringify(draft)
      if (latest && JSON.stringify(latest.plan) === sent) return { ok: true, plan: planOf(latest) }
      const number = (latest?.number ?? 0) + 1
      await q.query('insert into plans (world, number, plan, registered_by, registered_at) values ($1, $2, $3, $4, $5)', [world, number, sent, call.label, now])
      return { ok: true, plan: planOf((await latestRow(q, world))!) }
    })
  }

  async plans_show({ world }: ArgsOf<F['show']>): Promise<Worked<F['show']>> {
    await existingWorld(this.#core.database, world)
    const latest = await latestRow(this.#core.database, world)
    return { ok: true, plan: latest ? planOf(latest) : null }
  }

  /** Safe to repeat: an approved plan stays approved, at the time it was first approved. Refused when a newer plan
   * has been registered since the one named, so his yes is never given to a plan he did not see. */
  async plans_approve({ world, plan: number }: ArgsOf<F['approve']>): Promise<Worked<F['approve']>> {
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      const row = await existingWorld(q, world, true)
      const latest = await latestRow(q, world)
      if (!latest) throw new Refused(STATUS.notFound, [`The world ${row.name} has no plan yet: plans_register registers one.`])
      if (number > latest.number) throw new Refused(STATUS.notFound, [`The world ${row.name} has no plan ${number}: its latest is plan ${latest.number}.`])
      if (number < latest.number) throw new Refused(STATUS.taken, [`A newer plan was registered for ${row.name} since plan ${number}: it is plan ${latest.number} now. Look at the newer plan, then approve that one.`])
      if (latest.approved_at) return { ok: true, plan: planOf(latest) }
      await q.query('update plans set approved_at = $3 where world = $1 and number = $2', [world, number, now])
      return { ok: true, plan: planOf((await latestRow(q, world))!) }
    })
  }
}

export const PlansModule = menuModule('plans', plans.functions, core => new Plans(core))
