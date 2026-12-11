/* The "who's calling" step (W-031): one Nest guard that every call passes through before anything else. Until logins
   exist the network is the lock and a caller names itself with a label, which is not a proof. The guard reads the
   label from the menu's header and holds each function to the callers its menu entry allows, with the menu's own
   sentences. The logins study (WO-17) replaces what is inside this guard, and nothing else changes. */
import type { CanActivate, ExecutionContext } from '@nestjs/common'
import { CALLER_HEADER, Label, callerOf, callerProblems, type Fn } from '@brgv/api'
import { CALL, FUNCTION, FUNCTION_METADATA, type Call } from './menu.ts'
import { Refused, STATUS } from './refusal.ts'

/** What a route that is not a menu function asks of its caller: only that it names itself. */
export const ANY_CALLER_METADATA = 'brgv:any-caller'

export class CallerGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<{ headers: Record<string, string | string[] | undefined> } & Record<symbol, unknown>>()
    const f = Reflect.getMetadata(FUNCTION_METADATA, context.getHandler()) as Fn | undefined
    const given = request.headers[CALLER_HEADER]
    const label = Array.isArray(given) ? given.join(', ') : given
    if (f) {
      // The answers filter needs the function to put a refusal of its arguments in its own sentences.
      request[FUNCTION] = f
      const problems = callerProblems(f, label)
      if (problems.length) throw new Refused(STATUS.notAllowed, problems)
    } else if (!Reflect.getMetadata(ANY_CALLER_METADATA, context.getHandler()) || !Label.safeParse(label).success) {
      throw new Refused(STATUS.notAllowed, [`Every call says who is calling: give your name in the ${CALLER_HEADER} header.`])
    }
    const named = label!.trim()
    request[CALL] = { label: named, caller: callerOf(named) } satisfies Call
    return true
  }
}
