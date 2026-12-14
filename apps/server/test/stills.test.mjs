/* world_still with a stand-in for the renderer: it draws one picture at a time, a picture already drawn for the same
   record and view is answered again, and a round saved without a still gets one after it. The real renderer, on the
   Mac's GPU, is tried by hand (README: "The still renderer"). */
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { CALL_MOST, NotNow, buildOf, httpRenderer } from '../src/renderer.ts'
import { AGENT, OWNER, PAGE, drawingFolder, png, recordOf, roundOf, startServer } from './server.mjs'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

/** A renderer that draws a "picture" of what it was asked, slowly, and notes how many it drew at once. It can be
 * away (down), busy, refuse every record, or refuse the records `cannot` names. */
function standIn({ ms = 30 } = {}) {
  const r = {
    address: 'a stand-in',
    calls: [],
    now: 0,
    most: 0,
    down: false,
    busy: undefined,
    refuse: undefined,
    cannot: undefined,
    async draw(call) {
      if (r.down) throw new Error('connect ECONNREFUSED 127.0.0.1:3301')
      if (r.busy) throw new NotNow([r.busy])
      r.calls.push(call)
      r.most = Math.max(r.most, ++r.now)
      await new Promise(done => setTimeout(done, ms))
      r.now--
      const refusal = r.refuse ?? r.cannot?.(call)
      if (refusal) return { ok: false, problems: [refusal] }
      const said = createHash('sha256').update(JSON.stringify([call.record, call.view])).digest()
      return { ok: true, picture: { type: 'image/png', data: Buffer.concat([PNG, said]).toString('base64') }, numbers: { triangles: 1000 + r.calls.length, buildMs: 12.5, frameMs: 3.25 }, backend: 'webgpu' }
    },
  }
  return r
}

let server
let renderer
before(async () => {
  renderer = standIn()
  server = await startServer({ renderer })
  await server.call('worlds_create', { name: 'Dunes', description: 'Sand.' })
})
after(() => server.close())

const top = { kind: 'top' }
const bare = record => ({ kind: 'record', record })
const until = async (what, done, ms = 5000) => {
  const by = Date.now() + ms
  for (;;) {
    const value = await done()
    if (value) return value
    if (Date.now() > by) assert.fail(`${what} within ${ms / 1000} s`)
    await new Promise(next => setTimeout(next, 20))
  }
}

test('a record is drawn once: the same record and view again answers with the picture drawn the first time', async () => {
  const record = recordOf('dunes', settings => ({ ...settings, dunes: { ...settings.dunes, height: 31 } }))
  const before = renderer.calls.length
  const first = await server.call('world_still', { source: bare(record), view: top }, { as: AGENT })
  assert.equal(first.status, 200)
  assert.equal(first.body.picture.type, 'image/png')
  assert.deepEqual(first.body.numbers, { triangles: before + 1001, buildMs: 12.5, frameMs: 3.25 })
  assert.deepEqual(renderer.calls.at(-1), { page: PAGE, build: server.stills.drawing, record, view: top }, 'the renderer is told which drawing page to open, and which build of it')
  assert.equal(server.stills.drawing, buildOf(readFileSync(join(server.drawing, 'index.html'))), 'the build the stills are kept under')
  const again = await server.call('world_still', { source: bare(structuredClone(record)), view: top }, { as: OWNER })
  assert.deepEqual(again.body, first.body, 'the same picture and numbers')
  assert.equal(renderer.calls.length, before + 1, 'drawn once')
  const reordered = { terrain: record.terrain, world: record.world, format: 1 }
  await server.call('world_still', { source: bare(reordered), view: top })
  assert.equal(renderer.calls.length, before + 1, 'the order of its keys does not make a record another')
})

test('stills asked for at once are drawn one at a time, and the same one asked twice at once is drawn once', async () => {
  const before = renderer.calls.length
  renderer.most = 0
  const records = [1, 2, 3].map(n => recordOf('dunes', settings => ({ ...settings, dunes: { ...settings.dunes, height: n } })))
  const answers = await Promise.all([...records, records[0]].map(record => server.call('world_still', { source: bare(record), view: top }, { as: AGENT })))
  assert.ok(answers.every(answer => answer.status === 200))
  assert.equal(renderer.most, 1, 'never two at once')
  assert.equal(renderer.calls.length, before + 3)
  assert.deepEqual(answers[3].body, answers[0].body)
  assert.notDeepEqual(answers[1].body.picture, answers[0].body.picture)
})

test('an element at one of its stages is drawn as asked, and a place or stage the record lacks is refused', async () => {
  const record = recordOf('dunes')
  const view = { kind: 'element', at: 0, stage: 'crests' }
  const drawn = await server.call('world_still', { source: bare(record), view })
  assert.equal(drawn.status, 200)
  assert.deepEqual(renderer.calls.at(-1).view, view)
  const count = renderer.calls.length
  const nowhere = await server.call('world_still', { source: bare(record), view: { kind: 'element', at: 5, stage: 'crests' } })
  assert.equal(nowhere.status, 422)
  assert.deepEqual(nowhere.body.problems, ['Terrain has no element at place 5: it holds 2, counted from 0.'])
  const noStage = await server.call('world_still', { source: bare(record), view: { kind: 'element', at: 0, stage: 'waves' } })
  assert.equal(noStage.status, 422)
  assert.match(noStage.body.problems[0], /^Dunes v1 has no stage called "waves"/)
  const failing = await server.call('world_still', { source: bare(recordOf('dunes', settings => ({ ...settings, dunes: { ...settings.dunes, height: 400 } }))), view: top })
  assert.equal(failing.status, 422)
  assert.equal(renderer.calls.length, count, 'nothing the check refuses reaches the renderer')
})

test('a saved round is drawn from what it holds; a round the world lacks is not found', async () => {
  const round = roundOf('dunes')
  renderer.down = true
  await server.call('rounds_save', round)
  renderer.down = false
  const drawn = await server.call('world_still', { source: { kind: 'round', world: 'dunes', round: round.id }, view: top })
  assert.equal(drawn.status, 200)
  const same = await server.call('world_still', { source: bare(round.record), view: top })
  assert.deepEqual(same.body, drawn.body, 'a round and its record make the same still')
  const missing = await server.call('world_still', { source: { kind: 'round', world: 'dunes', round: '00000000-0000-4000-8000-000000000000' }, view: top })
  assert.equal(missing.status, 404)
  assert.deepEqual(missing.body.problems, ['The world dunes has no round 00000000-0000-4000-8000-000000000000.'])
  await server.call('worlds_create', { name: 'Reef', description: '' })
  const elsewhere = await server.call('world_still', { source: { kind: 'round', world: 'reef', round: round.id }, view: top })
  assert.equal(elsewhere.status, 404)
})

test("an agent's round, saved without a still, gets its top-view still after it", async () => {
  const round = roundOf('dunes', { record: recordOf('dunes', settings => ({ ...settings, dunes: { ...settings.dunes, height: 17 } })) })
  const saved = await server.call('rounds_save', round, { as: AGENT })
  assert.equal(saved.body.round.still, null, 'it saves at once, without waiting for the picture')
  const still = await until('the round has its still', async () => (await server.call('rounds_show', { world: 'dunes', round: round.id })).body.round.still)
  assert.match(still, /^[a-f0-9]{64}\.png$/)
  const drawn = await server.call('world_still', { source: bare(round.record), view: top })
  assert.deepEqual((await server.call('pictures_show', { name: still })).body.picture, drawn.body.picture, 'the round shows the still of its record')
})

test('while the renderer cannot be reached a still is refused plainly, and a round waits for its still until it is back', async () => {
  renderer.down = true
  const refused = await server.call('world_still', { source: bare(recordOf('dunes', settings => ({ ...settings, dunes: { ...settings.dunes, height: 9 } }))), view: top })
  assert.equal(refused.status, 503)
  assert.deepEqual(refused.body.problems, ['The still renderer cannot be reached at a stand-in (connect ECONNREFUSED 127.0.0.1:3301). It runs on the Mac mini beside the server: node apps/server/renderer/main.ts. Asking again once it runs is safe.'])
  const round = roundOf('dunes', { record: recordOf('dunes', settings => ({ ...settings, dunes: { ...settings.dunes, height: 23 } })) })
  assert.equal((await server.call('rounds_save', round, { as: AGENT })).status, 200, 'the round saves anyway (W-032)')
  await new Promise(done => setTimeout(done, 250))
  assert.equal((await server.call('rounds_show', { world: 'dunes', round: round.id })).body.round.still, null)
  renderer.down = false
  await until('the round has its still once the renderer is back', async () => (await server.call('rounds_show', { world: 'dunes', round: round.id })).body.round.still)
})

test('a round the renderer cannot draw goes to the back of the line, and after three tries is set aside, so the rounds behind it get theirs', async () => {
  const height = call => call.record.terrain[0].settings.dunes.height
  const tries = () => renderer.calls.filter(call => height(call) === 27).length
  renderer.cannot = call => (height(call) === 27 ? 'The still renderer could not draw it: it took more than 60 s.' : undefined)
  try {
    const stuck = roundOf('dunes', { record: recordOf('dunes', settings => ({ ...settings, dunes: { ...settings.dunes, height: 27 } })) })
    const behind = roundOf('dunes', { record: recordOf('dunes', settings => ({ ...settings, dunes: { ...settings.dunes, height: 29 } })) })
    assert.equal((await server.call('rounds_save', stuck, { as: AGENT })).status, 200)
    assert.equal((await server.call('rounds_save', behind, { as: AGENT })).status, 200)
    await until('the round behind it has its still', async () => (await server.call('rounds_show', { world: 'dunes', round: behind.id })).body.round.still)
    await until('the round it cannot draw is tried three times', () => tries() === 3)
    assert.equal((await server.call('rounds_save', stuck, { as: AGENT })).status, 200, 'saved again, as a retry does')
    await new Promise(done => setTimeout(done, 400))
    assert.equal(tries(), 3, 'then it is set aside, until the server starts again')
    assert.equal((await server.call('rounds_show', { world: 'dunes', round: stuck.id })).body.round.still, null)
  } finally {
    renderer.cannot = undefined
  }
})

test('while the renderer is busy a still is refused in its own words, and a round waits in its place however long', async () => {
  renderer.busy = 'The renderer has 20 pictures waiting already: ask again in a moment.'
  try {
    const refused = await server.call('world_still', { source: bare(recordOf('dunes', settings => ({ ...settings, dunes: { ...settings.dunes, height: 13 } }))), view: top })
    assert.deepEqual([refused.status, refused.body.problems], [503, [renderer.busy]])
    const round = roundOf('dunes', { record: recordOf('dunes', settings => ({ ...settings, dunes: { ...settings.dunes, height: 15 } })) })
    assert.equal((await server.call('rounds_save', round, { as: AGENT })).status, 200)
    await new Promise(done => setTimeout(done, 600))
    renderer.busy = undefined
    await until('the round has its still once the renderer has room', async () => (await server.call('rounds_show', { world: 'dunes', round: round.id })).body.round.still)
  } finally {
    renderer.busy = undefined
  }
})

test("the renderer's answers are sorted by status: 422 refuses this record, any other refusal every record for now", async () => {
  const answers = []
  let sent = 0
  const local = createServer((request, response) => {
    sent++
    request.resume().on('end', () => {
      const [status, body] = answers.shift()
      response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
    })
  })
  await new Promise(done => local.listen(0, '127.0.0.1', done))
  const address = `http://127.0.0.1:${local.address().port}`
  const http = httpRenderer(address)
  const call = { page: PAGE, build: server.stills.drawing, record: recordOf('dunes'), view: top }
  try {
    answers.push([200, { ok: true, picture: png(), numbers: { triangles: 1, buildMs: 1, frameMs: 1 }, backend: 'webgpu' }])
    assert.equal((await http.draw(call)).ok, true)
    const cannot = { ok: false, problems: ['The still renderer could not draw it: it took more than 60 s.'] }
    answers.push([422, cannot])
    assert.deepEqual(await http.draw(call), cannot)
    answers.push([503, { ok: false, problems: ['The renderer has 20 pictures waiting already: ask again in a moment.'] }])
    await assert.rejects(http.draw(call), error => error instanceof NotNow && error.problems[0] === 'The renderer has 20 pictures waiting already: ask again in a moment.')
    const large = { ...call, record: { ...call.record, more: 'x'.repeat(CALL_MOST) } }
    assert.deepEqual(await http.draw(large), { ok: false, problems: [`The record is larger than the still renderer takes: at most ${CALL_MOST / 1024 / 1024} MB.`] })
    assert.equal(sent, 3, 'a call larger than the renderer takes is not sent')
  } finally {
    await new Promise(done => local.close(done))
  }
  await assert.rejects(http.draw(call), error => !(error instanceof NotNow), 'a renderer that cannot be reached is away')
})

test("the renderer's own refusal is passed on", async () => {
  renderer.refuse = '3D can\'t run here: no GPU adapter.'
  const { status, body } = await server.call('world_still', { source: bare(recordOf('dunes', settings => ({ ...settings, dunes: { ...settings.dunes, height: 11 } }))), view: top })
  renderer.refuse = undefined
  assert.equal(status, 503)
  assert.deepEqual(body.problems, ["3D can't run here: no GPU adapter."])
})

test('the drawing page is served at /draw/, its files and nothing else', async () => {
  const page = await server.raw('/draw/', { method: 'GET' })
  assert.equal(page.status, 200)
  assert.match(page.body, /<title>A world, drawn<\/title>/)
  assert.equal((await server.raw('/draw/assets/draw-test.js', { method: 'GET' })).status, 200)
  for (const path of ['/draw/../package.json', '/draw/%2e%2e/package.json', '/draw/assets/nothing.js']) {
    const { status, body } = await server.raw(path, { method: 'GET' })
    assert.equal(status, 404, path)
    assert.equal(body.ok, false)
  }
  assert.equal((await server.raw('/draw/', { method: 'GET', headers: { host: 'evil.example:3300' } })).status, 421, 'only to the hosts the server answers')
})

test('a server whose drawing page is not built says so', async () => {
  const empty = await drawingFolder()
  const { rm } = await import('node:fs/promises')
  await rm(`${empty}/index.html`)
  const bare2 = await startServer({ renderer: standIn(), draw: empty })
  try {
    const { status, body } = await bare2.call('world_still', { source: bare(recordOf('dunes')), view: top })
    assert.equal(status, 503)
    assert.deepEqual(body.problems, [`This server cannot draw stills: its drawing page is not built in ${empty} (pnpm --filter lab draw).`])
    assert.deepEqual((await bare2.raw('/draw/', { method: 'GET' })).body.problems, ['The drawing page is not built: pnpm --filter lab draw builds it.'])
  } finally {
    await bare2.close()
    await rm(empty, { recursive: true, force: true })
  }
})
