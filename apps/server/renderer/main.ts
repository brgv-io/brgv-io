/* brgv.io's still renderer (W-029): the one renderer, on the Mac mini's GPU. brgv.io's server runs walled off in a
   container (W-024), which cannot reach the GPU, so this small process runs on the Mac itself, beside it, and the
   server asks it for pictures. It holds nothing: no database, no password, no pictures. It listens only on the Mac's
   loopback, answers only calls addressed to the loopback by name and that say who is calling, and opens only a
   drawing page on the loopback, which draws inside Chromium's own sandbox. It draws one picture at a time. It keeps
   the page open between pictures, and opens it afresh when the server names another build of it. A picture is of a
   world's record, or of an element in progress: an agent's code, which the page runs, and which may fetch from no one
   there.

   From the repository's top, by hand (in a Rex tab):   node apps/server/renderer/main.ts
   At login, once Bhargav says so: the launchd file beside this one (README: "The still renderer").
   BRGV_RENDERER_PORT moves it from 3301. BRGV_RENDERER_SERVES lists the ports of the servers whose drawing pages it
   opens, comma separated: 3300, brgv.io's server, unless it says others. BRGV_HEADLESS_SHELL names another headless
   shell. */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { z } from 'zod'
import { CALLER_HEADER, Label, Refusal } from '@brgv/api'
import { Numbers } from '@brgv/api/stills'
import { sentencesOf } from '@brgv/world'
import { CALL_MOST, DrawCall, RENDERER_HOSTS, RENDERER_PORT, STILL_SIZE, Said, buildOf, type Drew } from '../src/renderer.ts'
import { openBrowser, type Browser } from './browser.ts'

const port = Number(process.env.BRGV_RENDERER_PORT || RENDERER_PORT)
/** The ports of the servers whose drawing pages it opens: no other page on the Mac's loopback. */
const serves = (process.env.BRGV_RENDERER_SERVES || '3300').split(',').map(each => each.trim()).filter(Boolean)
/** How long one picture may take, page load included, before the shell is stopped and opened afresh. */
const DRAW_SECONDS = 60
/** How many calls may wait their turn. */
const WAITING_MOST = 20

/** What the drawing page answers (`apps/lab/draw/draw.ts`). */
const PageAnswer = z.union([z.strictObject({ ok: z.literal(true), numbers: Numbers, backend: z.enum(['webgpu', 'webgl']), said: Said.optional() }), Refusal])

/** Why the renderer cannot draw now, whatever the record: its shell or its drawing page is not ready. The shell is
 * opened afresh for the next picture, and the call is answered 503, so the server asks again later. */
class NotReady extends Error {}

let browser: Browser | undefined
/** The drawing page open now: its address, and its build as the server named it. */
let open: { readonly page: string; readonly build: string } | undefined
let queue: Promise<unknown> = Promise.resolve()
let waiting = 0

const log = (line: string) => console.log(`${new Date().toISOString()} ${line}`)
// A terminal that closes takes the renderer's output with it, never the renderer.
for (const out of [process.stdout, process.stderr]) out.on('error', () => {})
const tell = (b: Browser) => { for (const line of b.said()) log(`  the page said ${line}`) }
/** Words as a sentence ends them. */
const ended = (words: string) => (/[.?!]$/.test(words) ? words : `${words}.`)

/** The shell, with the drawing page the call names open and ready to draw: loaded afresh when the page open is another,
 * or another build of it, as after the server is built again. `stopped` says the picture was given up on. */
async function ready({ page, build }: DrawCall, stopped: AbortSignal): Promise<Browser> {
  if (!browser || browser.closed) {
    const opened = await openBrowser(STILL_SIZE)
    // A shell that opens after its picture was given up on is closed: it never takes the place of the next one's.
    if (stopped.aborted) {
      await opened.close()
      throw new Error('the picture was given up on while the shell opened')
    }
    browser = opened
    open = undefined
  }
  const b = browser
  if (open?.page !== page || open.build !== build) {
    open = undefined
    // The load is waited for with the navigation, so its wait never fails unheard when the page cannot be opened.
    const loaded = b.once('Page.loadEventFired', 30_000)
    await Promise.all([loaded, b.send<{ errorText?: string }>('Page.navigate', { url: page }).then(({ errorText }) => {
      if (errorText) throw new Error(`could not open the drawing page at ${page} (${errorText}): is the server running, with the lab's drawing page built?`)
    })])
    const kind = await b.send<{ result: { value?: unknown } }>('Runtime.evaluate', { expression: 'typeof window.brgvDraw', returnByValue: true })
    if (kind.result.value !== 'function') throw new Error(`${page} is not a drawing page: it has no brgvDraw. Build it with pnpm --filter lab draw.`)
    const loadedBuild = await buildIn(b)
    if (loadedBuild !== build) throw new Error(`the drawing page at ${page} is the build ${loadedBuild}, not the build ${build} the server named: it was built again after the server started, so restart the server`)
    open = { page, build }
  }
  return b
}

/** The build of the page open in the shell, named as the server names it: from the index.html it loaded. */
async function buildIn(b: Browser): Promise<string> {
  const { frameTree } = await b.send<{ frameTree: { frame: { id: string; url: string } } }>('Page.getFrameTree')
  const { content, base64Encoded } = await b.send<{ content: string; base64Encoded: boolean }>('Page.getResourceContent', { frameId: frameTree.frame.id, url: frameTree.frame.url })
  return buildOf(base64Encoded ? Buffer.from(content, 'base64') : content)
}

async function draw(b: Browser, call: DrawCall): Promise<Drew> {
  const evaluated = await b.send<{ result: { value?: unknown }; exceptionDetails?: { text: string; exception?: { description?: string } } }>('Runtime.evaluate', {
    expression: `window.brgvDraw(${JSON.stringify('element' in call ? { element: { code: call.element.code, values: call.element.values, look: call.element.look } } : { record: call.record, view: call.view })})`,
    awaitPromise: true,
    returnByValue: true,
  })
  tell(b)
  if (evaluated.exceptionDetails) throw new Error(`the drawing page failed: ${evaluated.exceptionDetails.exception?.description ?? evaluated.exceptionDetails.text}`)
  const drawn = PageAnswer.safeParse(evaluated.result.value)
  if (!drawn.success) throw new Error("the drawing page's answer is not in the shape the renderer takes")
  if (!drawn.data.ok) {
    // A page whose 3D could not start draws nothing at all, and a fresh one may: the shell is opened afresh.
    const state = await b.send<{ result: { value?: unknown } }>('Runtime.evaluate', { expression: 'document.documentElement.dataset.state', returnByValue: true })
    if (state.result.value === 'failed') throw new NotReady(drawn.data.problems.join(' '))
    return drawn.data
  }
  const { data } = await b.send<{ data: string }>('Page.captureScreenshot', { format: 'png' })
  return { ok: true, picture: { type: 'image/png', data }, numbers: drawn.data.numbers, backend: drawn.data.backend, ...(drawn.data.said ? { said: drawn.data.said } : {}) }
}

/** One picture, in its turn, with the status to answer it with: 200 drawn; 422 this record, or this element, could not
 * be drawn; 503 nothing can be drawn now. A picture that fails or takes too long leaves the shell to be opened
 * afresh. */
function inTurn(call: DrawCall, label: string): Promise<readonly [number, Drew]> {
  const seen = 'element' in call ? `the element in progress ${call.element.id}` : `${call.record.world}, ${call.view.kind === 'top' ? 'from the top' : `element ${call.view.at} at ${call.view.stage}`}`
  const what = `${seen}, for ${JSON.stringify(label)}`
  waiting++
  const done = queue.then(async (): Promise<readonly [number, Drew]> => {
    waiting--
    const began = performance.now()
    log(`began ${what}`)
    let timer: NodeJS.Timeout | undefined
    const stop = new AbortController()
    let readied = false
    try {
      const drew = await Promise.race([
        ready(call, stop.signal).then(b => ((readied = true), draw(b, call))),
        new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error(`it took more than ${DRAW_SECONDS} s`)), DRAW_SECONDS * 1000))),
      ])
      const ms = Math.round(performance.now() - began)
      log(drew.ok ? `drew ${what} in ${ms} ms: ${drew.numbers.triangles} triangles, built in ${drew.numbers.buildMs} ms, ${drew.numbers.frameMs} ms a frame, on ${drew.backend}` : `refused ${what}: ${drew.problems.join(' ')}`)
      return [drew.ok ? 200 : 422, drew]
    } catch (error) {
      stop.abort()
      const why = (error as Error).message
      log(`failed ${what}: ${why}`)
      if (browser) tell(browser)
      await browser?.close()
      browser = undefined
      // Until the page is ready, what fails is the shell or the page, not this record or element.
      if (!readied || error instanceof NotReady) return [503, { ok: false, problems: [ended(`The still renderer cannot draw now: ${why}`), 'It opens its drawing page afresh for the next picture.'] }]
      return [422, { ok: false, problems: [ended(`The still renderer could not draw it: ${why}`)] }]
    } finally {
      clearTimeout(timer)
    }
  })
  queue = done.catch(() => undefined)
  return done
}

const hostOf = (header: string | undefined) => (!header ? undefined : (header.startsWith('[') ? header.slice(1, header.indexOf(']')) : header.split(':')[0]!).toLowerCase())

function answer(response: ServerResponse, status: number, body: unknown) {
  response.writeHead(status, { 'content-type': 'application/json' })
  response.end(JSON.stringify(body))
}

/** The call's body as text, or why there is none: it is larger than the renderer takes, or the caller went before it
 * was all sent. */
async function bodyOf(request: IncomingMessage): Promise<{ readonly text: string } | { readonly not: 'large' | 'gone' }> {
  let size = 0
  const chunks: Buffer[] = []
  try {
    for await (const chunk of request) {
      size += (chunk as Buffer).length
      if (size > CALL_MOST) return { not: 'large' }
      chunks.push(chunk as Buffer)
    }
  } catch {
    return { not: 'gone' }
  }
  return { text: Buffer.concat(chunks).toString('utf8') }
}

async function handle(request: IncomingMessage, response: ServerResponse) {
  const refuse = (status: number, problem: string) => answer(response, status, { ok: false, problems: [problem] })
  const host = hostOf(request.headers.host)
  if (!host || !RENDERER_HOSTS.includes(host)) return refuse(421, `The renderer does not answer calls addressed to ${host ?? 'no host'}.`)
  if (request.method !== 'POST' || request.url !== '/draw') return refuse(404, 'The renderer has one call: POST /draw.')
  // A web page cannot send this header without asking first, and the renderer never says yes: pages cannot call it.
  const label = Label.safeParse(request.headers[CALLER_HEADER])
  if (!label.success) return refuse(403, `Every call says who is calling: give your name in the ${CALLER_HEADER} header.`)
  const body = await bodyOf(request)
  if ('not' in body) {
    // A caller that went before sending it all has no one to answer.
    if (body.not === 'gone') return response.destroy()
    return refuse(413, `The call is larger than the renderer takes: at most ${CALL_MOST / 1024 / 1024} MB.`)
  }
  let given: unknown
  try {
    given = JSON.parse(body.text)
  } catch {
    return refuse(400, "The call's body is not JSON.")
  }
  const call = DrawCall.safeParse(given)
  if (!call.success) return answer(response, 400, { ok: false, problems: sentencesOf(call.error, given, { whole: 'The call', part: path => `The call's "${path}"`, unknown: path => `The renderer takes no "${path}".` }) })
  const served = new URL(call.data.page).port || '80'
  if (!serves.includes(served)) return refuse(403, `The renderer opens the drawing pages of the servers on port ${serves.join(', ')} only, not of one on port ${served}. BRGV_RENDERER_SERVES lists them.`)
  if (waiting >= WAITING_MOST) return refuse(503, `The renderer has ${waiting} pictures waiting already: ask again in a moment.`)
  const [status, drew] = await inTurn(call.data, label.data)
  answer(response, status, drew)
}

const server = createServer((request, response) => {
  // Whatever goes wrong with one call ends that call, never the renderer.
  handle(request, response).catch((error: unknown) => {
    log(`a call failed: ${(error as Error).message}`)
    if (response.headersSent || response.destroyed) return response.destroy()
    answer(response, 400, { ok: false, problems: ['The renderer could not read the call.'] })
  })
})

try {
  browser = await openBrowser(STILL_SIZE)
} catch (error) {
  console.error(`The still renderer cannot start: ${(error as Error).message}.`)
  process.exit(1)
}
server.listen(port, '127.0.0.1', () => log(`brgv.io's still renderer draws on this Mac's GPU, one picture at a time, for calls to 127.0.0.1:${port}. It opens the drawing pages of the servers on port ${serves.join(', ')}.`))

for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) {
  process.once(signal, async () => {
    server.close()
    await browser?.close()
    log(`Stopped, on ${signal}.`)
    process.exit(0)
  })
}
