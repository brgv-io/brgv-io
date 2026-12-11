/* How a call travels: the routes the menu gives, the caller's header, arguments held to the menu, the menu as JSON,
   and the answers that are not a function's own: a wrong host, a page from elsewhere, a body that is not JSON. */
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { FUNCTIONS, functionNamed, menu, parseArgs, routeOf } from '@brgv/api'
import { listOf } from '@brgv/world'
import { BODY_MOST } from '../src/app.ts'
import { Database } from '../src/database.ts'
import { LIBRARY } from '../src/library/library.ts'
import { AGENT, STARTED, startServer } from './server.mjs'

let server
before(async () => (server = await startServer()))
after(() => server.close())

test('every function on the menu has its route, and its guard', async () => {
  for (const f of FUNCTIONS) {
    const { status, body } = await server.raw(routeOf(f))
    assert.equal(status, 403, f.name)
    assert.deepEqual(body.problems, ['Every call says who is calling: give your name in the x-brgv-caller header.'])
  }
})

test('arguments that do not fit are refused in the menu\'s own sentences', async () => {
  for (const [name, args] of [['worlds_show', { world: 'Not An Id', colour: 'red' }], ['worlds_show', {}], ['rounds_save', { world: 'dunes' }], ['worlds_list', { more: 1 }]]) {
    const { status, body } = await server.call(name, args)
    assert.equal(status, 400)
    assert.deepEqual(body.problems, parseArgs(functionNamed(name), args).problems)
  }
  assert.equal((await server.call('worlds_list', undefined)).status, 200, 'no body is no arguments')
})

test('library_list answers with the library the server checks records against', async () => {
  const { body } = await server.call('library_list', {}, { as: AGENT })
  assert.deepEqual(body.elements, listOf(LIBRARY))
  assert.deepEqual(body.elements.map(each => `${each.name} v${each.version}`), ['Dunes v1', 'Sky v1'])
})

test('world_still refuses plainly until the renderer exists', async () => {
  const { status, body } = await server.call('world_still', { source: { kind: 'record', record: { format: 1, world: 'dunes', terrain: [] } }, view: { kind: 'top' } }, { as: AGENT })
  assert.equal(status, 501)
  assert.deepEqual(body.problems, ['This server cannot draw stills yet: the renderer comes in a later piece of work. A round saves without its still, and its still is drawn once the renderer exists.'])
})

test('pictures_show refuses a picture the server does not keep', async () => {
  const name = `${'0'.repeat(64)}.png`
  const { status, body } = await server.call('pictures_show', { name }, { as: AGENT })
  assert.equal(status, 404)
  assert.deepEqual(body.problems, [`The server keeps no picture called ${name}.`])
  assert.equal((await server.call('pictures_show', { name: '../../etc/passwd' })).status, 400)
})

test('status_show says the server is up since it started, and that no backup or restore test has run yet', async () => {
  const { body } = await server.call('status_show', {}, { as: AGENT })
  assert.deepEqual(body, { ok: true, since: STARTED.toISOString(), backup: null, restore: null })
})

test('with the database out of reach, status_show and every function say so', async () => {
  const down = await startServer({ database: new Database('postgres://brgv:none@127.0.0.1:1/brgv') })
  try {
    const status = await down.call('status_show', {})
    assert.equal(status.status, 503)
    assert.deepEqual(status.body.problems, ['The database cannot be reached.'])
    const list = await down.call('worlds_list', {})
    assert.equal(list.status, 503)
    assert.match(list.body.problems[0], /^The database cannot be reached right now/)
  } finally {
    await down.close()
  }
})

test('the menu is served as JSON, to a caller who names itself', async () => {
  const { status, body } = await server.raw('/menu', { method: 'GET', headers: { 'x-brgv-caller': AGENT } })
  assert.equal(status, 200)
  assert.deepEqual(body, JSON.parse(JSON.stringify(menu())))
  assert.equal((await server.raw('/menu', { method: 'GET' })).status, 403)
})

test('a route not on the menu is answered in the menu\'s shape', async () => {
  for (const [method, path] of [['POST', '/worlds/delete'], ['GET', '/worlds/list'], ['GET', '/']]) {
    const { status, body } = await server.raw(path, { method, headers: { 'x-brgv-caller': 'Bhargav' } })
    assert.equal(status, 404)
    assert.equal(body.ok, false)
    assert.match(body.problems[0], new RegExp(`^There is no function at ${method} ${path}: a function is called with POST`))
  }
})

test('a body that is not JSON, or is too large, is refused', async () => {
  const broken = await server.raw('/worlds/list', { headers: { 'x-brgv-caller': 'Bhargav', 'content-type': 'application/json' }, body: '{"world":' })
  assert.equal(broken.status, 400)
  assert.match(broken.body.problems[0], /^The call's body is not JSON the server can read/)
  const huge = await server.raw('/worlds/list', { headers: { 'x-brgv-caller': 'Bhargav', 'content-type': 'application/json' }, body: `"${'a'.repeat(BODY_MOST)}"` })
  assert.equal(huge.status, 413)
  assert.deepEqual(huge.body.problems, [`The call is larger than the server takes: at most ${Math.floor(BODY_MOST / 1024 / 1024)} MB.`])
})

test('a call addressed to a name that is not the server\'s is refused, so DNS rebinding reaches nothing', async () => {
  const { status, body } = await server.raw('/worlds/list', { headers: { host: 'evil.example:3300', 'x-brgv-caller': 'Bhargav' } })
  assert.equal(status, 421)
  assert.deepEqual(body.problems, ['This server does not answer calls addressed to evil.example.'])
  for (const host of ['localhost:3300', '127.0.0.1', '[::1]:3300']) {
    assert.equal((await server.raw('/worlds/list', { headers: { host, 'x-brgv-caller': 'Bhargav' } })).status, 200, host)
  }
})

test('a browser may call only from the lab\'s own pages', async () => {
  const ask = origin => server.raw('/worlds/list', { method: 'OPTIONS', headers: { origin, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type,x-brgv-caller' } })
  for (const origin of ['http://localhost:3200', 'tauri://localhost']) {
    const answer = await ask(origin)
    assert.equal(answer.headers['access-control-allow-origin'], origin)
    assert.match(answer.headers['access-control-allow-headers'], /x-brgv-caller/)
  }
  assert.equal((await ask('https://evil.example')).headers['access-control-allow-origin'], undefined)
})
