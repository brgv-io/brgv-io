/* How the lab calls brgv.io's server: every call goes through `call`, by a function on the menu (`@brgv/api`), so the
   lab can only ask for what the menu offers, in the shape it says. The arguments are held to the function's schema
   before they leave, and the answer is held to its answer's schema before it is used: an answer that is not in that
   shape is never used. How a call travels is a `Transport`: over HTTP to the server, or, in the tests, a stand-in. */
import { CALLER_HEADER, OWNER, parseArgs, routeOf, type AnswerOf, type ArgsOf, type Fn } from '@brgv/api'

/** What a call answers when the server could not be reached at all. It is a refusal, so it has `ok` and sentences;
 * `unreachable` tells it apart from the server saying no. */
export interface Unreachable {
  readonly ok: false
  readonly problems: readonly string[]
  readonly unreachable: true
}

export const UNREACHABLE: Unreachable = { ok: false, problems: ["Can't reach brgv.io's server."], unreachable: true }

/** What a call answers: the function's own answer, which has `ok`, or that the server could not be reached. */
export type Answered<F extends Fn> = AnswerOf<F> | Unreachable

export const isUnreachable = (answer: { readonly ok: boolean }): answer is Unreachable => 'unreachable' in answer && answer.unreachable === true

/** How a call travels: it sends the arguments and gives back what came back, as it came. It throws only when nothing
 * came back. */
export interface Transport {
  send(f: Fn, args: unknown): Promise<unknown>
}

/** The real server, at `base` (such as http://localhost:3300): each function is POSTed to its route, as the menu says,
 * with the owner's label. A refusal comes back with an error status and still has `ok`, so the body is read either way;
 * a body that is not JSON (a proxy's error page) counts as no answer. */
export const http = (base: string): Transport => ({
  async send(f, args) {
    const response = await fetch(new URL(routeOf(f), base), {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CALLER_HEADER]: OWNER },
      body: JSON.stringify(args),
    })
    return response.json()
  },
})

/** A way to call the menu's functions over a transport. */
export function clientOf(transport: Transport) {
  return async function call<F extends Fn>(f: F, args: ArgsOf<F>): Promise<Answered<F>> {
    const parsed = parseArgs(f, args)
    if (!parsed.ok) return parsed as unknown as AnswerOf<F>
    let sent: unknown
    try {
      sent = await transport.send(f, parsed.args)
    } catch {
      return UNREACHABLE
    }
    const answer = f.answer.safeParse(sent)
    if (answer.success) return answer.data as AnswerOf<F>
    console.error(`${f.name} answered out of shape`, answer.error)
    return { ok: false, problems: [`The server's answer to ${f.name} is not in the shape the menu says, so the lab did not use it.`] } as unknown as AnswerOf<F>
  }
}

export type Call = ReturnType<typeof clientOf>
