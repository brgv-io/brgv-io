#!/usr/bin/env node
/* A stand-in for the headless shell, for test/renderer.test.mjs: it speaks the DevTools pipe the renderer speaks
   (renderer/browser.ts), with no browser and no GPU. It "loads" a page by fetching it, and its brgvDraw answers what
   the test's page server says at answer beside the page. BRGV_STAND_IN_LOG names a file it notes each start and each
   page it opens in. BRGV_STAND_IN_SHELL makes it silent (it never answers) or stubborn (it does not stop when asked). */
import { appendFileSync } from 'node:fs'
import { Socket } from 'node:net'

const mode = process.env.BRGV_STAND_IN_SHELL
const note = line => process.env.BRGV_STAND_IN_LOG && appendFileSync(process.env.BRGV_STAND_IN_LOG, `${line}\n`)
note(`start ${process.pid}`)
if (mode === 'stubborn') process.on('SIGTERM', () => {})

const read = new Socket({ fd: 3, readable: true, writable: false })
const write = new Socket({ fd: 4, readable: false, writable: true })
// When the renderer goes, so does the shell.
read.on('end', () => process.exit(0))
read.on('error', () => process.exit(0))
write.on('error', () => process.exit(0))

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString('base64')
const session = 'session-1'
let page = 'about:blank'
let html = ''
let state = 'opening'

const say = message => write.write(`${JSON.stringify(message)}\0`)

async function answer({ method, params = {} }) {
  if (method === 'Target.getTargets') return { targetInfos: [{ targetId: 'page-1', type: 'page' }] }
  if (method === 'Target.attachToTarget') return { sessionId: session }
  if (method === 'Page.navigate') {
    const response = await fetch(params.url).catch(() => undefined)
    if (!response) return { frameId: 'frame-1', errorText: 'net::ERR_CONNECTION_REFUSED' }
    ;[page, html, state] = [params.url, await response.text(), 'ready']
    note(`open ${page}`)
    setTimeout(() => say({ method: 'Page.loadEventFired', params: { timestamp: 1 }, sessionId: session }), 5)
    return { frameId: 'frame-1' }
  }
  if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'frame-1', url: page } } }
  if (method === 'Page.getResourceContent') return { content: html, base64Encoded: false }
  if (method === 'Page.captureScreenshot') return { data: PNG }
  if (method === 'Runtime.evaluate') {
    if (params.expression === 'typeof window.brgvDraw') return { result: { type: 'string', value: 'function' } }
    if (params.expression === 'document.documentElement.dataset.state') return { result: { type: 'string', value: state } }
    note(`asked ${params.expression}`)
    const said = await (await fetch(new URL('answer', page))).json()
    state = said.state
    return { result: { type: 'object', value: said.answer } }
  }
  return {}
}

let buffered = ''
read.setEncoding('utf8')
read.on('data', chunk => {
  buffered += chunk
  let end
  while ((end = buffered.indexOf('\0')) >= 0) {
    const message = JSON.parse(buffered.slice(0, end))
    buffered = buffered.slice(end + 1)
    if (mode === 'silent') continue
    void answer(message).then(result => say({ id: message.id, result, ...(message.sessionId ? { sessionId: message.sessionId } : {}) }))
  }
})
