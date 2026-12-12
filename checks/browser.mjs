// Drives headless Chromium through the DevTools protocol using only Node's built-in WebSocket and fetch.
// The browser is the Playwright headless shell already installed on this Mac.
import { spawn } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { inflateSync } from 'node:zlib'

function findShell() {
  const base = join(homedir(), 'Library/Caches/ms-playwright')
  const dirs = readdirSync(base).filter(d => d.startsWith('chromium_headless_shell-')).sort()
  if (!dirs.length) throw new Error(`No headless shell in ${base}`)
  return join(base, dirs.at(-1), 'chrome-mac/headless_shell')
}

export async function launch({ port = 9333, width = 1280, height = 800 } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'brgv-check-'))
  const child = spawn(findShell(), [
    `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, `--window-size=${width},${height}`,
    '--ignore-gpu-blocklist', '--enable-webgl', '--use-angle=metal', '--enable-gpu', '--hide-scrollbars', '--mute-audio', 'about:blank',
  ], { stdio: 'ignore' })
  let started = false
  for (let i = 0; i < 60 && !started; i++) {
    try { await (await fetch(`http://127.0.0.1:${port}/json/version`)).json(); started = true } catch { await wait(150) }
  }
  if (!started) { child.kill(); throw new Error('The headless shell did not start') }
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl)
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no })
  let id = 0
  const waiting = new Map()
  const listeners = []
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data)
    if (m.id && waiting.has(m.id)) {
      const { ok, no } = waiting.get(m.id)
      waiting.delete(m.id)
      if (m.error) no(new Error(m.error.message))
      else ok(m.result)
    } else for (const f of listeners) f(m)
  }
  const send = (method, params = {}) => new Promise((ok, no) => {
    const n = ++id
    waiting.set(n, { ok, no })
    ws.send(JSON.stringify({ id: n, method, params }))
  })
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false })
  const logs = []
  listeners.push(m => {
    if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) logs.push(`${m.params.type}: ${m.params.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300)}`)
    if (m.method === 'Runtime.exceptionThrown') logs.push(`exception: ${(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text).slice(0, 300)}`)
  })
  return {
    logs,
    /** Sends a DevTools protocol command, for what the helpers below do not cover. */
    send,
    async goto(url) {
      const loaded = new Promise(ok => {
        const f = m => { if (m.method === 'Page.loadEventFired') { listeners.splice(listeners.indexOf(f), 1); ok() } }
        listeners.push(f)
      })
      await send('Page.navigate', { url })
      await loaded
    },
    /** Evaluates an expression in the page, awaiting promises, and returns the value. */
    async run(expression) {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(`In the page: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`)
      return r.result.value
    },
    /** A PNG screenshot, of the page or of the `clip` rectangle in CSS pixels, and a reader for its pixels. */
    async shot(clip) {
      const png = Buffer.from((await send('Page.captureScreenshot', { format: 'png', ...(clip && { clip: { ...clip, scale: 1 } }) })).data, 'base64')
      return { png, ...decodePng(png) }
    },
    /** Presses and releases a key in whatever has focus, with the `MODIFIERS` held. */
    async press(key, modifiers = 0) {
      const keyCode = { Enter: 13, Escape: 27, PageUp: 33, PageDown: 34, End: 35, Home: 36, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, f: 70 }[key]
      for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key, code: key, windowsVirtualKeyCode: keyCode, modifiers })
    },
    /** Moves the mouse to a point of the page, in CSS pixels. */
    async move(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    },
    /** Presses and lets go of the mouse's button at a point of the page, holding it as long as a hand does. */
    async click(x, y) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
      await wait(120)
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
    },
    /** Drags the mouse from one point of the page to another in `steps` moves, holds still, and lets go. */
    async drag(x0, y0, x1, y1, steps = 10) {
      await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0, y: y0 })
      await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: x0, y: y0, button: 'left', clickCount: 1 })
      for (let i = 1; i <= steps; i++) await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: x0 + ((x1 - x0) * i) / steps, y: y0 + ((y1 - y0) * i) / steps, button: 'left', buttons: 1 })
      await wait(200)
      await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: x1, y: y1, button: 'left', clickCount: 1 })
    },
    /** Turns the mouse wheel over a point of the page, by CSS pixels, with the `MODIFIERS` held. */
    async wheel(x, y, deltaX, deltaY, modifiers = 0) {
      await send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX, deltaY, modifiers })
    },
    /** Sets the viewport; under 768 px wide it is a phone's. */
    async resize(width, height) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 768 })
    },
    save(file, png) { writeFileSync(file, png) },
    async close() {
      try { ws.close() } catch {}
      child.kill()
      await wait(300)
      rmSync(profile, { recursive: true, force: true })
    },
  }
}

export const wait = ms => new Promise(r => setTimeout(r, ms))

/** The keys held with `press` and `wheel`; add them for more than one. */
export const MODIFIERS = { command: 4, shift: 8 }

/** Decodes the 8-bit, non-interlaced RGB(A) PNGs Chromium produces. `at(x, y)` returns [r, g, b]. */
export function decodePng(png) {
  let at = 8
  let width = 0, height = 0, channels = 0
  const data = []
  while (at < png.length) {
    const length = png.readUInt32BE(at)
    const type = png.toString('ascii', at + 4, at + 8)
    const body = png.subarray(at + 8, at + 8 + length)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      if (body[8] !== 8 || body[12] !== 0) throw new Error('Only 8-bit, non-interlaced PNGs')
      channels = { 2: 3, 6: 4 }[body[9]]
      if (!channels) throw new Error('Only RGB or RGBA PNGs')
    }
    if (type === 'IDAT') data.push(body)
    at += 12 + length
  }
  const raw = inflateSync(Buffer.concat(data))
  const stride = width * channels
  const pixels = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x]
      const a = x >= channels ? pixels[y * stride + x - channels] : 0
      const b = y > 0 ? pixels[(y - 1) * stride + x] : 0
      const c = x >= channels && y > 0 ? pixels[(y - 1) * stride + x - channels] : 0
      const p = a + b - c
      const [pa, pb, pc] = [Math.abs(p - a), Math.abs(p - b), Math.abs(p - c)]
      const predicted = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter]
      pixels[y * stride + x] = (v + predicted) & 0xff
    }
  }
  return { width, height, at: (x, y) => [0, 1, 2].map(k => pixels[y * stride + x * channels + k]) }
}
