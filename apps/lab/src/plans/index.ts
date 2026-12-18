/* A world's plan, as the server has it (W-043, W-044): asked for every few seconds while the lab is in sight, so a plan
   an agent registers shows by itself, and one registered again takes the last one's place. Approving is here too: his
   yes, sent with the number of the plan the page showed him. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { approve, show, type Plan } from '@brgv/api/plans'
import { asking } from '../kit/in-progress.ts'
import { call, isUnreachable } from '../server/index.ts'

/** How often the plan is asked for again, in ms. */
const PLAN_EVERY = 3000

/** A world's plan, as far as the server has told: not yet; that the server cannot be reached; that it refused, with
 * why (a server that does not know plans yet, a world there is not); or the plan, null while none is registered. */
export type Planned =
  | { readonly state: 'loading' }
  | { readonly state: 'unreachable' }
  | { readonly state: 'refused'; readonly problems: readonly string[] }
  | { readonly state: 'shown'; readonly plan: Plan | null }

/** Whether a refusal is a server's that was built before plans: it has no such function, and says so. */
export const isOlder = (problems: readonly string[]) => problems.some(problem => problem.startsWith('There is no function at'))

const alike = (a: Plan | null, b: Plan | null) => a?.number === b?.number && a?.approvedAt === b?.approvedAt

export interface PlanOf {
  readonly planned: Planned
  /** Approves the plan shown. Answers with why not, a sentence each, when the server refuses or cannot be reached. */
  approve(): Promise<readonly string[] | null>
}

export function usePlan(world: string): PlanOf {
  const [planned, setPlanned] = useState<Planned>({ state: 'loading' })
  const latest = useRef(planned)
  latest.current = planned

  useEffect(() => {
    let gone = false
    setPlanned({ state: 'loading' })
    const stop = asking(async () => {
      const answer = await call(show, { world })
      if (gone) return true
      if (answer.ok) return void setPlanned(was => (was.state === 'shown' && alike(was.plan, answer.plan) ? was : { state: 'shown', plan: answer.plan }))
      // A plan that is shown stays while the server is away. A server that refuses is not asked again.
      if (isUnreachable(answer)) return void setPlanned(was => (was.state === 'shown' ? was : { state: 'unreachable' }))
      setPlanned({ state: 'refused', problems: answer.problems })
      return true
    }, PLAN_EVERY)
    return () => {
      gone = true
      stop()
    }
  }, [world])

  const yes = useCallback(async () => {
    const now = latest.current
    if (now.state !== 'shown' || !now.plan) return ['There is no plan to approve.']
    const answer = await call(approve, { world, plan: now.plan.number })
    if (!answer.ok) return answer.problems
    setPlanned({ state: 'shown', plan: answer.plan })
    return null
  }, [world])

  return { planned, approve: yes }
}
