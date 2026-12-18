/* The still renderer itself (renderer/main.ts and renderer/browser.ts), with a stand-in for the headless shell
   (test/shell.mjs), so with no browser and no GPU: which build of the drawing page it draws with, what it answers 503
   and what 422, and that nothing a caller or a shell does ends it. The real shell, on the GPU, is tried by hand. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { CALLER_HEADER } from '@brgv/api'
import { openBrowser } from '../renderer/browser.ts'
import { buildOf } from '../src/renderer.ts'
import { recordOf } from './server.mjs'

const MAIN = fileURLToPath(new URL('../renderer/main.ts', import.meta.url))
const SHELL = fileURLToPath(new URL('./shell.mjs', import.meta.url))
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString('base64')
const DRAWN = { ok: true, numbers: { triangles: 10, buildMs: 1, frameMs: 1 }, backend: 'webgpu' }

/** The drawing page as the test's server serves it, and what its brgvDraw answers. */
const page = { index: '<!doctype html><title>A world, drawn</title><script type="module" src="./assets/draw-a.js"></script>\n', answer: DRAWN, state: 'drawn' }
const pages = createServer((request, response) => {
  if (request.url === '/draw/') return response.writeHead(200, { 'content-type': 'text/html' }).end(page.index)
  if (request.url === '/draw/answer') return response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ answer: page.answer, state: page.state }))
  response.writeHead(404).end()
})

const listening = async server => (await new Promise(done => server.listen(0, '127.0.0.1', done)), server.address().port)
/** A port nothing listens on. */
const freePort = async () => {
  const server = createServer()
  const port = await listening(server)
  await new Promise(done => server.close(done))
  return port
}
const until = async (what, done, ms = 3000) => {
  const by = Date.now() + ms
  while (!(await done())) {
    if (Date.now() > by) assert.fail(`${what} within ${ms / 1000} s`)
    await new Promise(next => setTimeout(next, 20))
  }
}
const alive = pid => {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

let folder
let log
let renderer
let port
let pagePort
let dead
let said = ''
const noted = kind => readFileSync(log, 'utf8').split('\n').filter(line => line.startsWith(`${kind} `)).map(line => line.slice(kind.length + 1))
const PAGE = () => `http://127.0.0.1:${pagePort}/draw/`

before(async () => {
  folder = mkdtempSync(join(tmpdir(), 'brgv-renderer-test-'))
  log = join(folder, 'shell.log')
  pagePort = await listening(pages)
  ;[port, dead] = [await freePort(), await freePort()]
  const env = { ...process.env, BRGV_RENDERER_PORT: String(port), BRGV_RENDERER_SERVES: `${pagePort},${dead}`, BRGV_HEADLESS_SHELL: SHELL, BRGV_STAND_IN_LOG: log }
  delete env.BRGV_STAND_IN_SHELL
  renderer = spawn(process.execPath, [MAIN], { env, stdio: ['ignore', 'pipe', 'pipe'] })
  renderer.stdout.on('data', chunk => (said += chunk))
  renderer.stderr.on('data', chunk => (said += chunk))
  await until('the renderer listens', () => said.includes('draws on this Mac'), 15_000)
})

after(async () => {
  if (renderer.exitCode === null) {
    const exited = new Promise(done => renderer.once('exit', done))
    renderer.kill()
    await exited
  }
  await new Promise(done => pages.close(done))
  rmSync(folder, { recursive: true, force: true })
})

async function draw(call) {
  const response = await fetch(`http://127.0.0.1:${port}/draw`, { method: 'POST', headers: { 'content-type': 'application/json', [CALLER_HEADER]: 'A test' }, body: JSON.stringify(call) })
  return { status: response.status, body: await response.json() }
}
const callOf = (build, at = PAGE()) => ({ page: at, build, record: recordOf('dunes'), view: { kind: 'top' } })
const drawn = { status: 200, body: { ok: true, picture: { type: 'image/png', data: PNG }, numbers: DRAWN.numbers, backend: 'webgpu' } }

test('it draws with the build of the drawing page the server names, opened afresh when the server names another', async () => {
  const first = buildOf(page.index)
  assert.deepEqual(await draw(callOf(first)), drawn)
  assert.deepEqual(await draw(callOf(first)), drawn)
  assert.equal(noted('open').length, 1, 'the same build again is drawn on the page already open')
  page.index = page.index.replace('draw-a.js', 'draw-b.js')
  const second = buildOf(page.index)
  assert.deepEqual(await draw(callOf(second)), drawn)
  assert.equal(noted('open').length, 2, 'the server was built again: its page is opened afresh')

  const starts = noted('start').length
  const stale = await draw(callOf(first))
  assert.equal(stale.status, 503)
  assert.deepEqual(stale.body.problems, [
    `The still renderer cannot draw now: the drawing page at ${PAGE()} is the build ${second}, not the build ${first} the server named: it was built again after the server started, so restart the server.`,
    'It opens its drawing page afresh for the next picture.',
  ])
  assert.deepEqual(await draw(callOf(second)), drawn)
  assert.equal(noted('start').length, starts + 1, 'a page that is not the build named leaves the shell to be opened afresh')
})

test('a record its page cannot draw is refused, 422; a page whose 3D could not start is opened afresh, 503', async () => {
  const build = buildOf(page.index)
  const starts = noted('start').length
  Object.assign(page, { answer: { ok: false, problems: ['Dunes v1 cannot be drawn here.'] }, state: 'ready' })
  assert.deepEqual(await draw(callOf(build)), { status: 422, body: { ok: false, problems: ['Dunes v1 cannot be drawn here.'] } })
  assert.equal(noted('start').length, starts, 'the page is kept')
  Object.assign(page, { answer: { ok: false, problems: ["3D can't run here: no adapter."] }, state: 'failed' })
  assert.deepEqual(await draw(callOf(build)), { status: 503, body: { ok: false, problems: ["The still renderer cannot draw now: 3D can't run here: no adapter.", 'It opens its drawing page afresh for the next picture.'] } })
  Object.assign(page, { answer: DRAWN, state: 'drawn' })
  assert.deepEqual(await draw(callOf(build)), drawn)
  assert.equal(noted('start').length, starts + 1, 'the page whose 3D could not start left the shell to be opened afresh')
})

test('an element in progress is drawn from its code and values, with what the page said; code the page cannot draw is refused, 422', async () => {
  const build = buildOf(page.index)
  const element = { id: 'test-block', code: 'export function draw() {}\n', values: { height: 2, colour: 'tile-black' }, look: { family: 'storybook', values: { grain: 0.6, edge: 0.5 } } }
  const call = { page: PAGE(), build, element }
  Object.assign(page, { answer: { ...DRAWN, said: ['warning: a made-up warning.'] }, state: 'drawn' })
  assert.deepEqual(await draw(call), { status: 200, body: { ...drawn.body, said: ['warning: a made-up warning.'] } })
  assert.equal(noted('asked').at(-1), `window.brgvDraw(${JSON.stringify({ element: { code: element.code, values: element.values, look: element.look } })})`, 'the page is handed the code, the values and the look')
  assert.match(said, /drew the element in progress test-block, for "A test"/)

  const starts = noted('start').length
  Object.assign(page, { answer: { ok: false, problems: ["The element's draw failed: nothing is not defined"] }, state: 'ready' })
  assert.deepEqual(await draw(call), { status: 422, body: { ok: false, problems: ["The element's draw failed: nothing is not defined"] } })
  assert.equal(noted('start').length, starts, 'the page is kept')
  Object.assign(page, { answer: DRAWN, state: 'drawn' })

  for (const bad of [{ page: PAGE(), build, element, view: { kind: 'top' } }, { page: PAGE(), build, element: { ...element, code: '' } }, { page: PAGE(), build }]) {
    const refused = await draw(bad)
    assert.equal(refused.status, 400, JSON.stringify(refused.body))
  }
  assert.deepEqual(await draw(callOf(build)), drawn, 'a world is drawn after it as before')
})

test('a drawing page that cannot be opened is answered 503, and the wait for it to load ends without harm', async () => {
  const refused = await draw(callOf(buildOf(page.index), `http://127.0.0.1:${dead}/draw/`))
  assert.equal(refused.status, 503)
  assert.equal(refused.body.problems[0], `The still renderer cannot draw now: could not open the drawing page at http://127.0.0.1:${dead}/draw/ (net::ERR_CONNECTION_REFUSED): is the server running, with the lab's drawing page built?`)
  await new Promise(done => setTimeout(done, 200))
  assert.equal(renderer.exitCode, null, 'the renderer runs on')
  assert.deepEqual(await draw(callOf(buildOf(page.index))), drawn)
})

test('a caller that goes before its call is all sent ends that call, never the renderer', async () => {
  await new Promise(done => {
    const socket = connect(port, '127.0.0.1', () => {
      socket.write(`POST /draw HTTP/1.1\r\nHost: 127.0.0.1\r\n${CALLER_HEADER}: A test\r\nContent-Type: application/json\r\nContent-Length: 100000\r\n\r\n{"page":`)
      setTimeout(() => done(socket.destroy()), 100)
    })
  })
  await new Promise(done => setTimeout(done, 200))
  assert.equal(renderer.exitCode, null, 'the renderer runs on')
  assert.doesNotMatch(said, /Unhandled|unhandled|Error: aborted/)
  assert.deepEqual(await draw(callOf(buildOf(page.index))), drawn)
})

test('a shell that does not open its page in time is killed, and the opening fails', async t => {
  const shell = join(folder, 'silent.log')
  Object.assign(process.env, { BRGV_HEADLESS_SHELL: SHELL, BRGV_STAND_IN_SHELL: 'silent', BRGV_STAND_IN_LOG: shell })
  t.after(() => ['BRGV_HEADLESS_SHELL', 'BRGV_STAND_IN_SHELL', 'BRGV_STAND_IN_LOG'].forEach(name => delete process.env[name]))
  const began = Date.now()
  await assert.rejects(openBrowser({ width: 64, height: 40 }, { openSeconds: 0.3 }), { message: 'the headless shell did not open its page within 0.3 s' })
  assert.ok(Date.now() - began < 2000)
  const [pid] = readFileSync(shell, 'utf8').trim().split('\n').map(line => Number(line.split(' ')[1]))
  await until('the shell is gone', () => !alive(pid))
})

test('a shell that does not stop when asked is killed soon after, and a wait on its page ends with it', async t => {
  const shell = join(folder, 'stubborn.log')
  Object.assign(process.env, { BRGV_HEADLESS_SHELL: SHELL, BRGV_STAND_IN_SHELL: 'stubborn', BRGV_STAND_IN_LOG: shell })
  t.after(() => ['BRGV_HEADLESS_SHELL', 'BRGV_STAND_IN_SHELL', 'BRGV_STAND_IN_LOG'].forEach(name => delete process.env[name]))
  const browser = await openBrowser({ width: 64, height: 40 }, { stopSeconds: 0.3 })
  const [pid] = readFileSync(shell, 'utf8').trim().split('\n').map(line => Number(line.split(' ')[1]))
  const loaded = browser.once('Page.loadEventFired', 30_000)
  const began = Date.now()
  await browser.close()
  assert.ok(Date.now() - began < 2000, 'close does not wait on it for ever')
  assert.equal(browser.closed, true)
  await assert.rejects(loaded, /^Error: the headless shell (stopped|was closed)/)
  await assert.rejects(browser.send('Page.enable'), { message: 'the headless shell is closed' })
  assert.equal(alive(pid), false)
})
