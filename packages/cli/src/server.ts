/* brgv.io's server, as the world and element commands call it: the menu in @brgv/api, over HTTP, under the caller's name (W-031).
   The server is BRGV_SERVER, else the Mac mini's own; the caller is BRGV_CALLER, else Claude Code. Node only. */
import { CALLER_HEADER, Label, OWNER, routeOf, type AnswerOf, type ArgsOf, type Fn } from '@brgv/api'

/** brgv.io's server, on the Mac mini. */
export const SERVER = 'http://localhost:3300'
/** Who calls when BRGV_CALLER does not say. */
export const CALLER = 'Claude Code'

export interface Server {
  readonly address: string
  /** The caller's name, sent with every call. */
  readonly caller: string
}

/** The server and the caller, from the environment; or why they cannot be used. The owner's name is refused: the world
 * commands are an agent's ways in, and Bhargav works in the lab. */
export function serverOf(env: NodeJS.ProcessEnv = process.env): { readonly ok: true; readonly server: Server } | { readonly ok: false; readonly problems: string[] } {
  const address = env.BRGV_SERVER || SERVER
  if (!URL.canParse(address) || !/^https?:$/.test(new URL(address).protocol)) return { ok: false, problems: [`BRGV_SERVER must be the server's address, such as ${SERVER}, not "${address}".`] }
  const caller = Label.safeParse(env.BRGV_CALLER || CALLER)
  if (!caller.success) return { ok: false, problems: [`BRGV_CALLER must be the agent's own name, such as ${CALLER}.`] }
  if (caller.data === OWNER) return { ok: false, problems: [`BRGV_CALLER may not be ${OWNER}: the world commands are an agent's ways in, and call under the agent's own name (W-031).`] }
  return { ok: true, server: { address, caller: caller.data } }
}

/** What a call came to: the server's answer, held to the menu, with the HTTP status that sorts a refusal; or none, when
 * the server could not be reached or its answer was lost, so whether it did the work is not known. */
export type Called<F extends Fn> = { readonly answered: true; readonly answer: AnswerOf<F>; readonly status: number } | { readonly answered: false; readonly problems: string[] }

/** Calls one function of the menu, as the menu says: POST at its route, the arguments as JSON. */
export async function call<F extends Fn>(server: Server, f: F, args: ArgsOf<F>, { seconds = 30 } = {}): Promise<Called<F>> {
  let response: Response
  try {
    response = await fetch(new URL(routeOf(f), server.address), {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CALLER_HEADER]: server.caller },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(seconds * 1000),
    })
  } catch (error) {
    return { answered: false, problems: [`brgv.io's server cannot be reached at ${server.address} (${reason(error, seconds)}). It runs on the Mac mini; BRGV_SERVER points the command at another.`] }
  }
  const body: unknown = await response.json().catch(() => undefined)
  const answer = f.answer.safeParse(body)
  if (!answer.success) return { answered: false, problems: [`brgv.io's server at ${server.address} answered ${f.name} with ${response.status}, in a shape its menu does not allow.`] }
  return { answered: true, answer: answer.data as AnswerOf<F>, status: response.status }
}

const reason = (error: unknown, seconds: number) => {
  const e = error as Error & { cause?: { code?: string } }
  if (e.name === 'TimeoutError' || e.name === 'AbortError') return `no answer within ${seconds} s`
  return e.cause?.code ?? (e.cause as Error | undefined)?.message ?? e.message
}
