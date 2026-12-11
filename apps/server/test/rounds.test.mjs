import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, test } from 'node:test'
import { AGENT, OWNER, png, recordOf, roundOf, startServer } from './server.mjs'

let server
let first
before(async () => {
  server = await startServer()
  await server.call('worlds_create', { name: 'Dunes', description: 'Sand.' })
  await server.call('worlds_create', { name: 'Reef', description: 'Coral.' })
})
after(() => server.close())

const CHECK = { fps: 72, triangles: 184000, device: 'Mac mini' }

test('a round is saved whole, with who saved it, the versions it uses, its still and the device\'s Check numbers', async () => {
  first = roundOf('dunes', { still: png(1), check: CHECK })
  const { status, body } = await server.call('rounds_save', first)
  assert.equal(status, 200)
  assert.equal(body.round.id, first.id)
  assert.equal(body.round.savedBy, OWNER)
  assert.deepEqual(body.round.uses, [{ element: 'dunes', version: 1 }, { element: 'sky', version: 1 }])
  assert.match(body.round.still, /^[a-f0-9]{64}\.png$/)
  assert.deepEqual(body.round.check, CHECK)
  assert.equal(body.round.from, null)
  assert.deepEqual((await server.call('pictures_show', { name: body.round.still })).body.picture, png(1))

  const shown = (await server.call('rounds_show', { world: 'dunes', round: first.id })).body.round
  assert.deepEqual(shown, { ...body.round, record: first.record })
  const card = (await server.call('worlds_list', {})).body.worlds.find(world => world.id === 'dunes')
  assert.equal(card.still, body.round.still, 'the Gallery shows the latest round\'s still')
  assert.equal(card.changedAt, body.round.savedAt)
})

test('saving the same round again answers with the round saved the first time, and makes no second one', async () => {
  const again = await server.call('rounds_save', first)
  assert.equal(again.status, 200)
  assert.equal(again.body.round.savedAt, (await server.call('rounds_show', { world: 'dunes', round: first.id })).body.round.savedAt)
  assert.equal((await server.call('rounds_list', { world: 'dunes' })).body.rounds.length, 1)
})

test('a repeat is the same round whatever the case of its ids, and whatever JSON makes of its numbers', async () => {
  const round = roundOf('dunes', { name: 'Upper', from: first.id.toUpperCase(), record: recordOf('dunes', s => ({ ...s, dunes: { ...s.dunes, lean: -0 } })) })
  round.id = round.id.toUpperCase()
  const saved = await server.call('rounds_save', round, { as: AGENT })
  assert.equal(saved.status, 200)
  assert.equal(saved.body.round.id, round.id.toLowerCase())
  assert.deepEqual(await server.call('rounds_save', round, { as: AGENT }), saved)
  assert.deepEqual(await server.call('rounds_save', { ...round, id: round.id.toLowerCase(), from: first.id }, { as: AGENT }), saved)
})

test('an id that already holds another round is refused', async () => {
  for (const other of [{ ...first, name: 'Another name' }, { ...first, record: recordOf('dunes', s => ({ ...s, dunes: { ...s.dunes, height: 20 } })) }, { ...first, still: png(2) }]) {
    const { status, body } = await server.call('rounds_save', other)
    assert.equal(status, 409)
    assert.deepEqual(body.problems, [`The id ${first.id} already holds another round: a new round needs a new id.`])
  }
  const asAgent = await server.call('rounds_save', first, { as: AGENT })
  assert.equal(asAgent.status, 409, 'a round someone else saved is another round')
})

test('an agent saves a round with no still and no Check numbers, from the round it opened', async () => {
  const round = roundOf('dunes', { name: 'Dunes · Crests', from: first.id, record: recordOf('dunes', s => ({ ...s, blobs: { ...s.blobs, seeds: { ...s.blobs.seeds, 3: 33 } }, dunes: { ...s.dunes, height: 18 } })) })
  const { status, body } = await server.call('rounds_save', round, { as: AGENT })
  assert.equal(status, 200)
  assert.equal(body.round.savedBy, AGENT)
  assert.equal(body.round.still, null)
  assert.equal(body.round.check, null)
  assert.equal(body.round.from, first.id)
  const listed = (await server.call('rounds_list', { world: 'dunes' }, { as: AGENT })).body.rounds
  assert.deepEqual(listed.map(each => each.id).filter(id => [round.id, first.id].includes(id)), [round.id, first.id], 'newest first')
  assert.equal((await server.call('worlds_list', {})).body.worlds.find(world => world.id === 'dunes').still, null, 'the latest round has no still yet')
})

test('a record that fails @brgv/world\'s check is not stored, and the answer is the check\'s sentences', async () => {
  const cases = [
    [recordOf('dunes', s => ({ ...s, blobs: { ...s.blobs, count: 7 } })), ['Dunes v1: the setting "blobs.count" must be at most 6.']],
    [{ format: 1, world: 'dunes', terrain: [{ element: 'dunes', version: 2, settings: {} }] }, ["Dunes v2 isn't merged yet: the library's latest is Dunes v1."]],
    [{ format: 1, world: 'dunes', terrain: [{ element: 'sand', version: 1, settings: {} }] }, ['Terrain names the element "sand", which is not in the library.']],
    [recordOf('reef'), ['The record is of the world reef, not of dunes.']],
  ]
  for (const [record, problems] of cases) {
    const round = roundOf('dunes', { record })
    const { status, body } = await server.call('rounds_save', round, { as: AGENT })
    assert.equal(status, 422, JSON.stringify(body))
    assert.deepEqual(body.problems, problems)
    assert.equal((await server.call('rounds_show', { world: 'dunes', round: round.id })).status, 404, 'nothing was stored')
  }
})

test('a round must start from a round of its own world, on a world that exists and is not archived', async () => {
  const reefs = roundOf('reef', { record: recordOf('reef') })
  await server.call('rounds_save', reefs)
  const crossed = await server.call('rounds_save', roundOf('dunes', { from: reefs.id }))
  assert.equal(crossed.status, 422)
  assert.deepEqual(crossed.body.problems, [`The round it started from, ${reefs.id}, is not a round of dunes.`])
  assert.equal((await server.call('rounds_save', roundOf('dunes', { from: randomUUID() }))).status, 422)
  assert.equal((await server.call('rounds_save', roundOf('nowhere', { record: recordOf('nowhere') }))).status, 404)

  await server.call('worlds_create', { name: 'Tundra', description: '' })
  await server.call('worlds_archive', { world: 'tundra' })
  const archived = await server.call('rounds_save', roundOf('tundra', { record: recordOf('tundra') }))
  assert.equal(archived.status, 409)
  assert.deepEqual(archived.body.problems, ['The world Tundra is archived: a round cannot be saved on it.'])
})

test('a round is shown only from its own world', async () => {
  assert.equal((await server.call('rounds_show', { world: 'reef', round: first.id })).status, 404)
  const missing = await server.call('rounds_show', { world: 'dunes', round: '00000000-0000-4000-8000-000000000000' })
  assert.deepEqual(missing.body.problems, ['The world dunes has no round 00000000-0000-4000-8000-000000000000.'])
  assert.equal((await server.call('rounds_list', { world: 'nowhere' })).status, 404)
})

test('a round\'s name is the one thing that changes, and only the owner changes it', async () => {
  const renamed = await server.call('rounds_rename', { world: 'dunes', round: first.id, name: 'The first try' })
  assert.equal(renamed.body.round.name, 'The first try')
  assert.deepEqual(await server.call('rounds_rename', { world: 'dunes', round: first.id, name: 'The first try' }), renamed)
  const { record } = (await server.call('rounds_show', { world: 'dunes', round: first.id })).body.round
  assert.deepEqual(record, first.record)
  assert.equal((await server.call('rounds_rename', { world: 'dunes', round: first.id, name: 'Mine' }, { as: AGENT })).status, 403)
  assert.equal((await server.call('rounds_rename', { world: 'reef', round: first.id, name: 'Mine' })).status, 404)
})
