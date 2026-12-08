/* An agent in its nest, doing one thing over and over: pure, no element and no clock. A caller asks for the moment it
   wants (`at`), and paints it. */
import { actionDefaults, actionStill, agentAction, type AgentActionFrame } from './agent-actions.ts'
import { sphereMotionOf, type CharacterLook } from './agent-body.ts'
import type { SphereGeometry, SphereMotion } from './sphere-motion.ts'

/** What an agent does: live by its temperament (./life.ts), sit still, breathing and blinking as every agent does, or
 * one of its actions, again and again. */
export type Doing = 'itself' | 'still' | 'bounce' | 'jump' | 'dive'
export const DOINGS: readonly Doing[] = ['itself', 'still', 'bounce', 'jump', 'dive']

/** One moment of the loop: the action's frame, and the look it is painted in then. */
export type LoopFrame = AgentActionFrame & { m: SphereMotion }

export interface Loop {
  /** How long one round is, ms: the action, then the rest. 0 for still. */
  readonly round: number
  /** The moment `t` ms in. */
  readonly at: (t: number) => LoopFrame
}

/** The nest at column `col` of a row of cells `g.cell` px across with `g.gap` between them. */
export const nestOf = (g: SphereGeometry, col: number, row = 0) => ({
  x: col * (g.cell + g.gap) + g.cell / 2,
  y: row * (g.cell + g.gap) + g.cell / 2,
  r: g.cell / 2,
})

/** `look` in the nest at `col`, doing `doing` with each action's own defaults, resting `rest` ms between rounds, from
 * `offset` ms in (so a row of agents need not move as one). `once`, it does it one time, `offset` ms after the start,
 * and sits from then on. */
export function loopOf(look: CharacterLook, doing: Doing, g: SphereGeometry, col: number, rest = 1600, offset = 0, once = false): Loop {
  const cell = { col, row: 0 }
  const sitting = sphereMotionOf(look)
  const still = actionStill(sitting, g, cell)
  const action = doing === 'still' || doing === 'itself' ? undefined : agentAction(doing)
  if (!action) return { round: 0, at: t => ({ ...still.at(t), m: sitting }) }
  const moving = sphereMotionOf(look, actionDefaults(action))
  const play = action.play(moving, g, { from: cell, to: cell })
  const round = play.total + rest
  return {
    round,
    at: t => {
      const into = once ? t - offset : (((t + offset) % round) + round) % round
      return into >= 0 && into < play.total ? { ...play.at(into, t), m: moving } : { ...still.at(t), m: sitting }
    },
  }
}
