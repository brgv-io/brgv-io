import type { FunctionName } from '../declaration.ts'
import type { Garden } from '../garden.ts'
import { check } from './check.ts'
import { choices } from './choices.ts'
import { demoWrite } from './demo.ts'
import { push, register, show as elementShow, still } from './element.ts'
import { list, show } from './item.ts'
import { planRegister, planShow, worldCreate } from './plan.ts'
import { ship } from './ship.ts'
import { open, roundSave, set, worldStill } from './world.ts'

/** What every command answers: whether it worked, and when it did not, why, in sentences. */
export type Answer = { readonly ok: boolean; readonly problems?: readonly string[] } & Readonly<Record<string, unknown>>

/** A command's work. `byHand` says its arguments came as words and flags, not as one JSON object. */
type Handler = (args: never, garden: Garden, given: { readonly byHand: boolean }) => Promise<Answer>

export const HANDLERS: Record<FunctionName, Handler> = {
  item_list: list,
  item_show: show,
  item_choices: choices,
  demo_write: demoWrite,
  check,
  world_create: worldCreate,
  world_open: open,
  world_set: set,
  world_still: worldStill,
  world_round_save: roundSave,
  world_ship: ship,
  element_register: register,
  element_push: push,
  element_still: still,
  element_show: elementShow,
  world_plan_register: planRegister,
  world_plan_show: planShow,
}
