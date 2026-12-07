import type { FunctionName } from '../declaration.ts'
import type { Garden } from '../garden.ts'
import { check } from './check.ts'
import { choices } from './choices.ts'
import { demoWrite } from './demo.ts'
import { list, show } from './item.ts'

/** What every command answers: whether it worked, and when it did not, why, in sentences. */
export type Answer = { readonly ok: boolean; readonly problems?: readonly string[] } & Readonly<Record<string, unknown>>

type Handler = (args: never, garden: Garden) => Promise<Answer>

export const HANDLERS: Record<FunctionName, Handler> = {
  item_list: list,
  item_show: show,
  item_choices: choices,
  demo_write: demoWrite,
  check,
}
