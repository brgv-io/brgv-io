/* The picture check (W-016): every shipped world version is drawn again, the way brgv.io's still renderer drew the
   still that shipped with it, and the two are compared pixel by pixel. Element versions are frozen, but they draw
   through loom, and loom keeps improving, so frozen folders alone would not keep a shipped world from changing; this
   does.

   It draws as the renderer draws (apps/server/renderer): the lab's drawing page, built from this checkout, in the
   Playwright headless shell on this Mac's GPU, with the shell's flags `checks/browser.mjs` and the renderer share, at
   the still's own size, on the GPU interface the page picks (WebGPU on the Mac mini, as for the renderer). So it runs
   on the Mac mini, not in CI on GitHub, which has neither the shell nor the GPU. Node only. */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, type Server } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, normalize, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { ShippedVersion } from './shipped.ts'

/** How alike a picture drawn again must be to its still. On the Mac mini, on WebGPU, the same record has drawn the
 * very same picture, or one with a single pixel 1/255 off (7 of 13 runs, session 3); WebGL 2 draws it with thousands
 * of pixels up to 2/255 off WebGPU's. So at most this many pixels may differ, none by more than `most` of 255 in any
 * channel: the noise passes, and any real change fails. */
export const ALIKE = { pixels: 100, most: 1 } as const

/** A picture's pixels, as `checks/browser.mjs` reads a PNG: `at(x, y)` is [r, g, b]. */
export interface Pixels {
  readonly width: number
  readonly height: number
  at(x: number, y: number): readonly number[]
}

/** How a picture differs from another of the same size: how many pixels, and by how much the most, of 255. */
export function differ(a: Pixels, b: Pixels): { readonly pixels: number; readonly most: number } {
  let [pixels, most] = [0, 0]
  for (let y = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) {
      const [p, q] = [a.at(x, y), b.at(x, y)]
      const d = Math.max(...p.map((v, k) => Math.abs(v - q[k]!)))
      if (d) pixels++
      most = Math.max(most, d)
    }
  }
  return { pixels, most }
}

export const alike = (d: { readonly pixels: number; readonly most: number }) => d.pixels <= ALIKE.pixels && d.most <= ALIKE.most

/** One shipped still, drawn again and compared. */
export interface Drawn {
  readonly world: string
  readonly version: number
  /** The GPU interface it was drawn with this time. */
  readonly backend: string
  readonly pixels: number
  readonly most: number
  readonly alike: boolean
}

/** What `checks/browser.mjs` gives, as the check uses it. */
interface Page {
  goto(url: string): Promise<void>
  run<T>(expression: string): Promise<T>
  shot(): Promise<Pixels & { png: Buffer }>
  resize(width: number, height: number): Promise<void>
  readonly logs: string[]
  close(): Promise<void>
}
interface Browser {
  launch(options: { port: number; width: number; height: number }): Promise<Page>
  decodePng(png: Buffer): Pixels
}

const TYPES: Readonly<Record<string, string>> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.png': 'image/png', '.svg': 'image/svg+xml' }

/** Serves a built drawing page's files at /draw/ on this Mac's loopback, on a free port, and nothing else. */
async function serve(folder: string): Promise<Server> {
  const server = createServer((request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname))
    const file = join(folder, path.replace(/^\/draw\//, '/').replace(/\/$/, '/index.html'))
    if (request.method !== 'GET' || !path.startsWith('/draw/') || !file.startsWith(folder + sep) || !existsSync(file)) {
      response.writeHead(404)
      return response.end()
    }
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
    response.end(readFileSync(file))
  })
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  return server
}

/** A port no one listens on now, for the shell's DevTools. */
async function freePort(): Promise<number> {
  const server = createServer()
  await new Promise<void>(done => server.listen(0, '127.0.0.1', done))
  const { port } = server.address() as { port: number }
  await new Promise(done => server.close(done))
  return port
}

/** Builds the lab's drawing page from the checkout into `out`, as the server's image builds it; or says why not. */
function build(root: string, out: string): string | undefined {
  const lab = join(root, 'apps', 'lab')
  const run = spawnSync(join(lab, 'node_modules', '.bin', 'vite'), ['build', '--config', join(lab, 'draw', 'vite.config.ts'), '--outDir', out, '--emptyOutDir', '--logLevel', 'error'], { cwd: lab, encoding: 'utf8', timeout: 5 * 60_000 })
  if (run.error) return `The lab's drawing page could not be built here (${run.error.message}): install the workspace with pnpm install.`
  if (run.status !== 0) return `The lab's drawing page could not be built: ${(run.stderr || run.stdout).trim().split('\n').slice(-3).join(' ')}`
  return undefined
}

/** Draws every shipped version again from the top, on the drawing page built from the checkout at `root`, and
 * compares each with its still. Nothing is drawn, and nothing is needed, when nothing is shipped. A picture that
 * differs is kept in a temporary folder, named in its sentence, to look at. */
export async function drawAgain(root: string, versions: readonly ShippedVersion[]): Promise<{ problems: string[]; drawn: Drawn[] }> {
  const problems: string[] = []
  const drawn: Drawn[] = []
  if (!versions.length) return { problems, drawn }
  let browser: Browser
  try {
    browser = (await import(pathToFileURL(join(root, 'checks', 'browser.mjs')).href)) as Browser
  } catch (error) {
    return { problems: [`The picture check could not load checks/browser.mjs: ${(error as Error).message}`], drawn }
  }
  const stills = versions.map(each => browser.decodePng(readFileSync(join(root, each.still))))
  const work = mkdtempSync(join(tmpdir(), 'brgv-world-pictures-'))
  let kept: string | undefined
  let server: Server | undefined
  let page: Page | undefined
  try {
    const failed = build(root, join(work, 'draw'))
    if (failed) return { problems: [failed], drawn }
    server = await serve(join(work, 'draw'))
    const address = `http://127.0.0.1:${(server.address() as { port: number }).port}/draw/`
    try {
      page = await browser.launch({ port: await freePort(), width: stills[0]!.width, height: stills[0]!.height })
    } catch (error) {
      return { problems: [`The picture check draws on this Mac's GPU, in the Playwright headless shell, and could not start it (${(error as Error).message}): it runs on the Mac mini, not in CI.`], drawn }
    }
    await page.goto(address)
    if ((await page.run<string>('typeof window.brgvDraw')) !== 'function') return { problems: [`${address} is not the drawing page: it has no brgvDraw.`], drawn }
    for (const [i, each] of versions.entries()) {
      const still = stills[i]!
      const label = `${each.world} v${each.version}`
      await page.resize(still.width, still.height)
      const answer = await page.run<{ ok: boolean; backend?: string; problems?: string[] }>(`window.brgvDraw(${JSON.stringify({ record: each.record, view: { kind: 'top' } })})`)
      if (!answer.ok) {
        problems.push(`${label} could not be drawn again: ${(answer.problems ?? []).join(' ')}`)
        continue
      }
      const shot = await page.shot()
      const d = shot.width === still.width && shot.height === still.height ? differ(shot, still) : { pixels: still.width * still.height, most: 255 }
      drawn.push({ world: each.world, version: each.version, backend: answer.backend ?? 'unknown', ...d, alike: alike(d) })
      if (alike(d)) continue
      kept ??= mkdtempSync(join(tmpdir(), 'brgv-world-drawn-'))
      const now = join(kept, `${each.world}-v${each.version}.png`)
      writeFileSync(now, shot.png)
      problems.push(`${label} draws differently from its still, ${each.still}: ${d.pixels.toLocaleString('en')} pixels differ, by up to ${d.most}/255 (at most ${ALIKE.pixels} may, by ${ALIKE.most}/255), drawn now on ${answer.backend}. The picture drawn now: ${now}.`)
    }
    // three.js says once a page where WebGPU is missing; anything else the page says is worth reading.
    const said = page.logs.filter(line => !line.includes('WebGPU is not available'))
    if (problems.length && said.length) problems.push(`The drawing page said: ${said.join(' ')}`)
  } finally {
    await page?.close()
    server?.close()
    rmSync(work, { recursive: true, force: true })
  }
  return { problems, drawn }
}
