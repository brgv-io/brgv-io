/* A refusal, as the menu says one: { ok: false, problems: [...] }, a plain sentence each, with the HTTP status that
   says what kind of refusal it is. A service throws one; the function's controller answers with it, held to the
   function's own answer schema like any other answer. */

/** The HTTP statuses the server answers with. The body is always the menu's answer; the status only sorts it. */
export const STATUS = {
  ok: 200,
  badArgs: 400,
  notAllowed: 403,
  notFound: 404,
  wrongHost: 421,
  taken: 409,
  tooLarge: 413,
  failsCheck: 422,
  failed: 500,
  notYet: 501,
  down: 503,
} as const

export type Status = (typeof STATUS)[keyof typeof STATUS]

export interface RefusalBody {
  readonly ok: false
  readonly problems: readonly string[]
  readonly [more: string]: unknown
}

export class Refused extends Error {
  readonly status: Status
  readonly body: RefusalBody

  /** `more` adds what the function's refusal carries beside its problems, such as worlds_brief's newer Brief. */
  constructor(status: Status, problems: readonly string[], more: Readonly<Record<string, unknown>> = {}) {
    super(problems.join(' '))
    this.status = status
    this.body = { ok: false, problems: [...problems], ...more }
  }
}

export const refused = (status: Status, ...problems: string[]) => new Refused(status, problems)
