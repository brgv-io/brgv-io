/* The menu (W-026): every function brgv.io's server offers, in one list, and the same list as JSON with JSON Schema,
   the way `brgv capabilities --json` serves the command's declaration (D-028). The server carries the functions out;
   the lab, `brgv world` and, later, MCP are made from this list, so they never drift apart. */
import { z } from 'zod'
import api from '../package.json' with { type: 'json' }
import { CALLER_HEADER, OWNER, routeOf, type Fn } from './function.ts'
import * as elements from './elements.ts'
import * as library from './library.ts'
import * as pictures from './pictures.ts'
import * as plans from './plans.ts'
import * as references from './references.ts'
import * as rounds from './rounds.ts'
import * as status from './status.ts'
import * as stills from './stills.ts'
import * as versions from './versions.ts'
import * as worlds from './worlds.ts'

export * from './function.ts'

/** Every function on the menu, module by module. */
export const FUNCTIONS = [
  ...worlds.functions,
  ...references.functions,
  ...rounds.functions,
  ...versions.functions,
  ...library.functions,
  ...elements.functions,
  ...plans.functions,
  ...stills.functions,
  ...pictures.functions,
  ...status.functions,
] as const satisfies readonly Fn[]

export type FunctionName = (typeof FUNCTIONS)[number]['name']

/** One function, by its name. */
export const functionNamed = (name: string): Fn | undefined => FUNCTIONS.find(f => f.name === name)

/** How every function is called. */
export const CALL = `POST its route (its name with / for _, such as /worlds/list) with the arguments as one JSON object and the caller's name in the ${CALLER_HEADER} header. The answer is JSON, and always has ok.`

/** The menu as JSON: what the server serves, and Hyperbase's gate can load. For each function: its name, its
 * arguments and its answer as JSON Schema, whether it is safe to repeat, what it writes, and who may call it. `level`
 * is an agent's permission, as the garden's declaration says it: allowed, or not possible for what is the owner's. */
export function menu() {
  return {
    garden: 'brgv',
    server: 'brgv.io',
    version: api.version,
    call: CALL,
    caller: { header: CALLER_HEADER, owner: OWNER },
    functions: FUNCTIONS.map((f: Fn) => ({
      name: f.name,
      module: f.module,
      route: routeOf(f),
      description: f.description,
      arguments: z.toJSONSchema(f.args),
      answer: z.toJSONSchema(f.answer),
      safeToRepeat: f.safeToRepeat,
      repeat: f.repeat,
      writes: [...f.writes],
      callers: [...f.callers],
      level: f.callers.includes('agent') ? ('allowed' as const) : ('not possible' as const),
    })),
    events: [] as string[],
  }
}

export type Menu = ReturnType<typeof menu>
