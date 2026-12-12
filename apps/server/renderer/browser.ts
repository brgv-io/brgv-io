/* The headless shell on the Mac's GPU, as `checks/browser.mjs` drives it: the Playwright headless shell already on
   this Mac, with only Node's built-ins. Here it is spoken to over a pipe (--remote-debugging-pipe), not a port, so no
   other program on the Mac can drive it. It runs with a fresh profile in a temporary folder, removed when it closes,
   and keeps one page open. */
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Readable, Writable } from 'node:stream'

/** The newest Playwright headless shell installed on this Mac, unless BRGV_HEADLESS_SHELL names one. */
export function findShell(env: NodeJS.ProcessEnv = process.env): string {
  if (env.BRGV_HEADLESS_SHELL) return env.BRGV_HEADLESS_SHELL
  const base = join(homedir(), 'Library/Caches/ms-playwright')
  const dirs = readdirSync(base).filter(d => d.startsWith('chromium_headless_shell-')).sort()
  if (!dirs.length) throw new Error(`there is no Playwright headless shell in ${base}`)
  return join(base, dirs.at(-1)!, 'chrome-mac/headless_shell')
}

/** The flags `checks/browser.mjs` draws on the Mac's GPU with: Metal under ANGLE, and the GPU even where Chromium
 * would rather not. */
const GPU = ['--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=metal', '--enable-gpu']

/** Whether `promise` settles within `ms`. */
const within = (promise: Promise<unknown>, ms: number) => {
  let timer: NodeJS.Timeout | undefined
  const late = new Promise<false>(done => (timer = setTimeout(done, ms, false)))
  return Promise.race([promise.then(() => true, () => true), late]).finally(() => clearTimeout(timer))
}

type Message = { id?: number; method?: string; params?: Record<string, unknown>; sessionId?: string; result?: unknown; error?: { message: string } }

export interface Browser {
  /** Sends a DevTools command to the page. */
  send<T = Record<string, unknown>>(method: string, params?: Record<string, unknown>): Promise<T>
  /** Waits for the page to fire an event, for at most `ms`, and no longer than the shell runs. */
  once(method: string, ms: number): Promise<Record<string, unknown>>
  /** What the page has said in its console, errors and warnings only, since the last time this was read. */
  said(): string[]
  readonly closed: boolean
  /** Stops the shell: asked first, then killed when it has not stopped within `stopSeconds`. */
  close(): Promise<void>
}

/** Opens the shell with one blank page of that size. A shell that has not answered its first calls within
 * `openSeconds` is killed, and the opening fails. */
export async function openBrowser({ width, height }: { width: number; height: number }, { openSeconds = 10, stopSeconds = 5 } = {}): Promise<Browser> {
  const profile = mkdtempSync(join(tmpdir(), 'brgv-renderer-'))
  const child: ChildProcess = spawn(findShell(), [...GPU, '--remote-debugging-pipe', `--user-data-dir=${profile}`, `--window-size=${width},${height}`, '--hide-scrollbars', '--mute-audio', 'about:blank'], {
    stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'],
  })
  const write = child.stdio[3] as Writable
  const read = child.stdio[4] as Readable
  let closed = false
  let id = 0
  const waiting = new Map<number, { ok: (value: unknown) => void; no: (error: Error) => void }>()
  /** The waits for an event, each to be failed when the shell goes. */
  const events = new Set<(error: Error) => void>()
  const listeners: ((m: Message) => void)[] = []
  const logs: string[] = []
  let session: string | undefined

  // However the renderer stops, the shell and its profile go with it.
  const leave = () => {
    child.kill()
    rmSync(profile, { recursive: true, force: true })
  }
  process.once('exit', leave)
  const gone = (why: string) => {
    if (closed) return
    closed = true
    for (const { no } of waiting.values()) no(new Error(why))
    waiting.clear()
    for (const no of events) no(new Error(why))
    process.off('exit', leave)
    rmSync(profile, { recursive: true, force: true })
  }
  child.on('exit', code => gone(`the headless shell stopped (${code ?? 'killed'})`))
  child.on('error', error => gone(`the headless shell could not start: ${error.message}`))
  // A shell that stops closes its pipe: that ends this shell, never the renderer.
  for (const pipe of [write, read]) pipe.on('error', () => gone('the headless shell closed its pipe'))

  // Each message is JSON, ended by a NUL.
  let buffered = ''
  read.setEncoding('utf8')
  read.on('data', (chunk: string) => {
    buffered += chunk
    let end: number
    while ((end = buffered.indexOf('\0')) >= 0) {
      let m: Message
      try {
        m = JSON.parse(buffered.slice(0, end)) as Message
      } catch {
        child.kill()
        return gone('the headless shell said something that is not JSON')
      } finally {
        buffered = buffered.slice(end + 1)
      }
      if (m.id !== undefined && waiting.has(m.id)) {
        const { ok, no } = waiting.get(m.id)!
        waiting.delete(m.id)
        if (m.error) no(new Error(m.error.message))
        else ok(m.result)
      } else for (const listener of [...listeners]) listener(m)
    }
  })

  const raw = <T>(method: string, params: Record<string, unknown> = {}, sessionId?: string) => new Promise<T>((ok, no) => {
    if (closed) return no(new Error('the headless shell is closed'))
    const n = ++id
    waiting.set(n, { ok: ok as (value: unknown) => void, no })
    write.write(`${JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) })}\0`)
  })

  listeners.push(m => {
    if (m.sessionId !== session) return
    const p = m.params ?? {}
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(p.type as string)) {
      logs.push(`${p.type}: ${(p.args as { value?: unknown; description?: string }[]).map(a => String(a.value ?? a.description ?? '')).join(' ').slice(0, 300)}`)
    }
    if (m.method === 'Runtime.exceptionThrown') {
      const details = p.exceptionDetails as { text: string; exception?: { description?: string } }
      logs.push(`exception: ${(details.exception?.description ?? details.text).slice(0, 300)}`)
    }
  })

  const opening = (async () => {
    const { targetInfos } = await raw<{ targetInfos: { targetId: string; type: string }[] }>('Target.getTargets')
    const page = targetInfos.find(t => t.type === 'page')?.targetId ?? (await raw<{ targetId: string }>('Target.createTarget', { url: 'about:blank' })).targetId
    session = (await raw<{ sessionId: string }>('Target.attachToTarget', { targetId: page, flatten: true })).sessionId
    for (const method of ['Page.enable', 'Runtime.enable']) await raw(method, {}, session)
    await raw('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, session)
  })()
  let timer: NodeJS.Timeout | undefined
  try {
    await Promise.race([opening, new Promise<never>((_, no) => (timer = setTimeout(() => no(new Error(`the headless shell did not open its page within ${openSeconds} s`)), openSeconds * 1000)))])
  } catch (error) {
    // A shell that could not open its page is killed: it never draws, and never answers late.
    child.kill('SIGKILL')
    gone('the headless shell could not open its page')
    throw error
  } finally {
    clearTimeout(timer)
  }

  return {
    send: (method, params) => raw(method, params, session),
    once: (method, ms) => new Promise((ok, no) => {
      if (closed) return no(new Error('the headless shell is closed'))
      const done = () => {
        clearTimeout(timer)
        listeners.splice(listeners.indexOf(listener), 1)
        events.delete(fail)
      }
      const fail = (error: Error) => {
        done()
        no(error)
      }
      const timer = setTimeout(() => fail(new Error(`the page did not fire ${method} within ${ms / 1000} s`)), ms)
      const listener = (m: Message) => {
        if (m.sessionId !== session || m.method !== method) return
        done()
        ok(m.params ?? {})
      }
      listeners.push(listener)
      events.add(fail)
    }),
    said: () => logs.splice(0),
    get closed() {
      return closed
    },
    async close() {
      if (closed) return
      const exited = new Promise(done => child.once('exit', done))
      child.kill()
      if (!(await within(exited, stopSeconds * 1000))) {
        child.kill('SIGKILL')
        await within(exited, stopSeconds * 1000)
      }
      // However it went, the shell is done with: nothing waits on it, and nothing more is sent to it.
      gone('the headless shell was closed')
    },
  }
}
