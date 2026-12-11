/* Every answer has ok, and a refusal is { ok: false, problems: [...] } in plain sentences (W-026). This filter makes
   sure of it for what does not reach a function's own answer: arguments that do not fit, a caller who may not call,
   a route that is not on the menu, an answer that does not fit the menu, and the server failing. */
import { Catch, HttpException, NotFoundException, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common'
import { ZodSerializationException, ZodValidationException } from 'nestjs-zod'
import { parseArgs, type Fn } from '@brgv/api'
import { isDatabaseDown } from './database.ts'
import { FUNCTION } from './menu.ts'
import { Refused, STATUS, type RefusalBody } from './refusal.ts'

interface Request extends Record<symbol, unknown> {
  readonly method: string
  readonly originalUrl: string
  readonly body?: unknown
}
interface Response {
  headersSent: boolean
  status(code: number): Response
  json(body: unknown): void
}

/** What anything thrown answers with: its status and its body. */
export function answerFor(error: unknown, request: Request): readonly [number, RefusalBody] {
  if (error instanceof Refused) return [error.status, error.body]
  if (error instanceof ZodValidationException) {
    const f = request[FUNCTION] as Fn | undefined
    const parsed = f ? parseArgs(f, request.body) : undefined
    if (parsed && !parsed.ok) return [STATUS.badArgs, { ok: false, problems: parsed.problems }]
    return [STATUS.badArgs, { ok: false, problems: ['The arguments do not fit the function.'] }]
  }
  if (error instanceof ZodSerializationException) {
    const f = request[FUNCTION] as Fn | undefined
    console.error(`The answer to ${f?.name ?? request.originalUrl} did not fit the menu:`, error.getZodError())
    return [STATUS.failed, { ok: false, problems: [`The server's answer to ${f?.name ?? 'that call'} did not fit the menu: that is a fault in the server, and its log says where.`] }]
  }
  if (error instanceof NotFoundException) {
    return [STATUS.notFound, { ok: false, problems: [`There is no function at ${request.method} ${request.originalUrl.split('?')[0]}: a function is called with POST at its route, such as POST /worlds/list, and the menu is at GET /menu.`] }]
  }
  if (error instanceof HttpException) return [error.getStatus(), { ok: false, problems: [error.message.endsWith('.') ? error.message : `${error.message}.`] }]
  if (isDatabaseDown(error)) {
    console.error('The database cannot be reached:', (error as Error).message)
    return [STATUS.down, { ok: false, problems: ['The database cannot be reached right now, so nothing was read or saved. Every function is safe to repeat: try again once it is back.'] }]
  }
  console.error(`${request.method} ${request.originalUrl} failed:`, error)
  return [STATUS.failed, { ok: false, problems: ['The server failed while doing that. Every function is safe to repeat: try again, and if it fails again, the server\'s log says why.'] }]
}

export class AnswersFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp()
    const response = http.getResponse<Response>()
    const [status, body] = answerFor(error, http.getRequest<Request>())
    if (!response.headersSent) response.status(status).json(body)
  }
}
Catch()(AnswersFilter)
