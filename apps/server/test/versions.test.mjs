import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { parseArgs, functionNamed } from '@brgv/api'
import { AGENT, recordOf, roundOf, startServer } from './server.mjs'

let server
let one
let two
const PR = 'https://github.com/brgv-io/brgv-io/pull/12'

before(async () => {
  server = await startServer()
  await server.call('worlds_create', { name: 'Dunes', description: 'Sand.' })
  await server.call('worlds_create', { name: 'Reef', description: 'Coral.' })
  one = roundOf('dunes')
  two = roundOf('dunes', { from: one.id, record: recordOf('dunes', s => ({ ...s, crests: { ...s.crests, rise: 4 } })) })
  await server.call('rounds_save', one)
  await server.call('rounds_save', two)
})
after(() => server.close())

test('"Make this v1" makes v1 from a round, not shipped yet, and the same again answers with it', async () => {
  const made = await server.call('versions_make', { world: 'dunes', round: two.id, number: 1 })
  assert.equal(made.status, 200)
  assert.deepEqual({ ...made.body.version, madeAt: undefined }, { world: 'dunes', number: 1, round: two.id, madeAt: undefined, shipping: 'not shipped', pullRequest: null })
  assert.deepEqual(await server.call('versions_make', { world: 'dunes', round: two.id, number: 1 }), made)
  assert.deepEqual(await server.call('versions_make', { world: 'dunes', round: two.id.toUpperCase(), number: 1 }), made, 'whatever the case of the id')
})

test('a version number is the next one, and one already made is not made again from another round', async () => {
  const other = await server.call('versions_make', { world: 'dunes', round: one.id, number: 1 })
  assert.equal(other.status, 409)
  assert.deepEqual(other.body.problems, [`v1 of dunes is already made, from the round ${two.id}: it cannot be made again from another round.`])
  const skipped = await server.call('versions_make', { world: 'dunes', round: one.id, number: 3 })
  assert.deepEqual(skipped.body.problems, ['The next version of dunes is v2, not v3.'])
  const reefs = await server.call('versions_make', { world: 'reef', round: one.id, number: 1 })
  assert.equal(reefs.status, 404)
  assert.deepEqual(reefs.body.problems, [`The world reef has no round ${one.id}.`])
  assert.equal((await server.call('versions_make', { world: 'dunes', round: one.id, number: 2 }, { as: AGENT })).status, 403, 'making a version is the owner\'s')
  assert.equal((await server.call('versions_make', { world: 'dunes', round: one.id, number: 2 })).status, 200)
})

test('versions are listed v1 first', async () => {
  const listed = (await server.call('versions_list', { world: 'dunes' }, { as: AGENT })).body.versions
  assert.deepEqual(listed.map(each => [each.number, each.round]), [[1, two.id], [2, one.id]])
  assert.deepEqual((await server.call('versions_list', { world: 'reef' })).body.versions, [])
  assert.equal((await server.call('versions_list', { world: 'nowhere' })).status, 404)
})

test('an agent says where a version\'s pull request stands, and the same again changes nothing', async () => {
  const shipping = await server.call('versions_shipping', { world: 'dunes', number: 1, shipping: 'shipping', pullRequest: PR }, { as: AGENT })
  assert.equal(shipping.status, 200)
  assert.equal(shipping.body.version.shipping, 'shipping')
  assert.equal(shipping.body.version.pullRequest, PR)
  assert.deepEqual(await server.call('versions_shipping', { world: 'dunes', number: 1, shipping: 'shipping', pullRequest: PR }, { as: AGENT }), shipping)
  const closed = await server.call('versions_shipping', { world: 'dunes', number: 2, shipping: 'not shipped', pullRequest: 'https://github.com/brgv-io/brgv-io/pull/13' }, { as: AGENT })
  assert.equal(closed.body.version.shipping, 'not shipped', 'a pull request closed unmerged leaves it a version')
})

test('a shipped version stays shipped, with its pull request', async () => {
  const shipped = await server.call('versions_shipping', { world: 'dunes', number: 1, shipping: 'shipped', pullRequest: PR }, { as: AGENT })
  assert.equal(shipped.body.version.shipping, 'shipped')
  assert.deepEqual(await server.call('versions_shipping', { world: 'dunes', number: 1, shipping: 'shipped', pullRequest: PR }), shipped)
  for (const state of ['shipping', 'not shipped']) {
    const back = await server.call('versions_shipping', { world: 'dunes', number: 1, shipping: state, pullRequest: PR })
    assert.equal(back.status, 409)
    assert.deepEqual(back.body.problems, ['v1 of dunes is shipped, and a shipped version stays shipped.'])
  }
  const moved = await server.call('versions_shipping', { world: 'dunes', number: 1, shipping: 'shipped', pullRequest: 'https://github.com/brgv-io/brgv-io/pull/99' })
  assert.deepEqual(moved.body.problems, [`v1 of dunes shipped with ${PR}, and that stays its pull request.`])
})

test('a version no one made, and a pull request of another repository, are refused', async () => {
  assert.deepEqual((await server.call('versions_shipping', { world: 'dunes', number: 9, shipping: 'shipping', pullRequest: PR })).body.problems, ['The world dunes has no v9.'])
  const args = { world: 'dunes', number: 2, shipping: 'shipping', pullRequest: 'https://github.com/someone/else/pull/1' }
  const elsewhere = await server.call('versions_shipping', args)
  assert.equal(elsewhere.status, 400)
  assert.deepEqual(elsewhere.body.problems, parseArgs(functionNamed('versions_shipping'), args).problems)
})
