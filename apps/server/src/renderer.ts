/* The still renderer, as the server sees it (W-029). The server runs in a container, and a container on macOS cannot
   reach the Mac mini's GPU, so the one renderer is a small process on the Mac itself (`renderer/main.ts`), beside the
   container: it holds nothing, listens only on the Mac's loopback, and opens only a drawing page. The server asks it
   for one picture at a time, over HTTP, with what is said here; inside its container it reaches the Mac's loopback as
   host.docker.internal. A picture is of a world's record, or of an element in progress, drawn alone from its code. */
import { createHash } from 'node:crypto'
import { z } from 'zod'
import { CALLER_HEADER, Refusal } from '@brgv/api'
import { CODE_MOST, ElementId, ElementLook, ElementValues, SAID_LINE_MOST, SAID_MOST } from '@brgv/api/elements'
import { Picture } from '@brgv/api/pictures'
import { Numbers, View } from '@brgv/api/stills'
import { WorldRecord } from '@brgv/world'

/** Where the renderer listens on the Mac, beside the server's 3300. */
export const RENDERER_PORT = 3301

/** The size of every still, in CSS pixels, drawn at one device pixel each. */
export const STILL_SIZE = { width: 1280, height: 800 } as const

/** The host names the renderer answers: the Mac's loopback, and that loopback as a container on the Mac names it. */
export const RENDERER_HOSTS = ['127.0.0.1', 'localhost', '::1', 'host.docker.internal']

/** The most a call to the renderer may hold, in bytes: a record is a few kilobytes. The server sends no larger call,
 * and says why instead. */
export const CALL_MOST = 2 * 1024 * 1024

/** A built drawing page's own name, its build: the SHA-256 of its index.html, which names its scripts by their
 * contents. The server keeps each still under the build that drew it, and tells the renderer which build that is. */
export const buildOf = (index: string | Buffer) => createHash('sha256').update(index).digest('hex').slice(0, 16)

/** Where a drawing page may be: on this Mac's loopback, under /draw/. The renderer opens nothing else. */
export function pageProblems(page: string): string[] {
  let url: URL
  try {
    url = new URL(page)
  } catch {
    return [`The drawing page "${page}" is not an address.`]
  }
  if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(url.hostname) || !url.pathname.startsWith('/draw/') || url.search || url.hash) {
    return [`The renderer opens only a drawing page on this Mac's loopback, such as http://127.0.0.1:3300/draw/, not ${page}.`]
  }
  return []
}

/** Where the server asks for a picture to be drawn: on the drawing page at `page`, which is the build `build`. */
const on = {
  page: z.string().refine(page => pageProblems(page).length === 0, { error: "must be a drawing page on this Mac's loopback, such as http://127.0.0.1:3300/draw/." }),
  build: z.string().regex(/^[a-f0-9]{16}$/, { error: "must be the drawing page's build, as the server names it." }),
}

/** An element in progress to draw, alone: its code, one JavaScript module that exports draw, a value for each of
 * its controls, and the look it is drawn in, already held to what they take. */
export const ElementToDraw = z.strictObject({ id: ElementId, code: z.string().min(1).max(CODE_MOST), values: ElementValues, look: ElementLook })
export type ElementToDraw = z.infer<typeof ElementToDraw>

/** What the server asks the renderer for: a record, in today's format and already checked, seen one way; or an
 * element in progress, drawn alone. */
export const DrawCall = z.union([
  z.strictObject({ ...on, record: WorldRecord, view: View }),
  z.strictObject({ ...on, element: ElementToDraw }),
], { error: 'must hold the drawing page and its build, with a record and a view, or with an element.' })
export type DrawCall = z.infer<typeof DrawCall>

/** What the drawing page said while it drew an element, errors and warnings: at most so many lines, each so long. */
export const Said = z.array(z.string().max(SAID_LINE_MOST)).max(SAID_MOST)

/** What the renderer answers: a PNG and its numbers, and which GPU interface drew it, with what the page said when it
 * drew an element; or a refusal. */
export const Drew = z.union([
  z.strictObject({ ok: z.literal(true), picture: Picture, numbers: Numbers, backend: z.enum(['webgpu', 'webgl']), said: Said.optional() }),
  Refusal,
])
export type Drew = z.infer<typeof Drew>

/** What `draw` throws when the renderer answers that it cannot draw now, whatever the record: it is busy, or its shell
 * or its drawing page is not ready. The problems are the renderer's own sentences. */
export class NotNow extends Error {
  readonly problems: readonly string[]
  constructor(problems: readonly string[]) {
    super(problems.join(' '))
    this.problems = problems
  }
}

/** How the server reaches the renderer. `draw` answers a picture, or the renderer's refusal of this record; it throws
 * when the renderer cannot draw now (NotNow), cannot be reached, or answers out of shape. */
export interface Renderer {
  /** Where it is, as a sentence names it. */
  readonly address: string
  draw(call: DrawCall): Promise<Drew>
}

/** The renderer at `address`, such as http://127.0.0.1:3301. A first drawing opens the headless shell and builds the
 * page's shaders, so it is given a minute and a half. */
export const httpRenderer = (address: string, { seconds = 90 } = {}): Renderer => ({
  address,
  async draw(call) {
    const body = JSON.stringify(call)
    if (Buffer.byteLength(body) > CALL_MOST) return { ok: false, problems: [`The ${'element' in call ? 'element' : 'record'} is larger than the still renderer takes: at most ${CALL_MOST / 1024 / 1024} MB.`] }
    const response = await fetch(new URL('/draw', address), {
      method: 'POST',
      headers: { 'content-type': 'application/json', [CALLER_HEADER]: "brgv.io's server" },
      body,
      signal: AbortSignal.timeout(seconds * 1000),
    })
    const answer = Drew.safeParse(await response.json())
    if (!answer.success) throw new Error("the renderer's answer is not in the shape the server takes")
    // 422 is the renderer's refusal of this record, or this element. Any other, such as 503 when it is busy, is of
    // every one for now.
    if (!answer.data.ok && response.status !== 422) throw new NotNow(answer.data.problems)
    return answer.data
  },
})
