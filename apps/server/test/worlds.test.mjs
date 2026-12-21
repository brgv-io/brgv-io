import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { parseArgs, functionNamed } from '@brgv/api'
import { AGENT, startServer } from './server.mjs'

let server
before(async () => (server = await startServer()))
after(() => server.close())

test('a world is made from its name and description, with its Brief at revision 1, and the list shows it', async () => {
  assert.deepEqual((await server.call('worlds_list', {})).body, { ok: true, worlds: [] })
  const { status, body } = await server.call('worlds_create', { name: '  Dunes ', description: 'The home world.\nSand, wind and a ride.' })
  assert.equal(status, 200)
  assert.equal(body.world.id, 'dunes')
  assert.deepEqual(body.world.brief, { name: 'Dunes', description: 'The home world.\nSand, wind and a ride.', references: [], revision: 1, savedAt: body.world.madeAt })
  assert.equal(body.world.step, 'terrain')
  assert.equal(body.world.archived, false)
  const listed = (await server.call('worlds_list', {})).body.worlds
  assert.deepEqual(listed, [{ id: 'dunes', name: 'Dunes', line: 'The home world.', still: null, step: 'terrain', changedAt: body.world.changedAt }])
  assert.deepEqual((await server.call('worlds_show', { world: 'dunes' })).body.world, body.world)
})

test('worlds_create is safe to repeat while the world is as it was made, and refuses a name whose id is taken', async () => {
  const made = await server.call('worlds_create', { name: 'Salt flats', description: 'White.' })
  const again = await server.call('worlds_create', { name: 'Salt flats', description: 'White.' })
  assert.deepEqual(again, made)
  const other = await server.call('worlds_create', { name: 'Salt  Flats!', description: 'Another.' })
  assert.equal(other.status, 409)
  assert.deepEqual(other.body.problems, ['The id salt-flats, made from the name "Salt  Flats!", is taken by the world Salt flats: give the new world another name.'])
})

test('a name with no letter or digit makes no id, and is refused in the menu\'s own sentences', async () => {
  const args = { name: '砂丘', description: '' }
  const { status, body } = await server.call('worlds_create', args)
  assert.equal(status, 400)
  assert.deepEqual(body.problems, parseArgs(functionNamed('worlds_create'), args).problems)
})

test('a world no one made is refused', async () => {
  const { status, body } = await server.call('worlds_show', { world: 'nowhere' })
  assert.equal(status, 404)
  assert.deepEqual(body.problems, ['There is no world nowhere.'])
})

test('the Brief changes from the revision it started from, a retry of the same change is not refused, and a stale one is refused with the newer Brief', async () => {
  await server.call('worlds_create', { name: 'Reef', description: 'Coral.' })
  const changed = await server.call('worlds_brief', { world: 'reef', from: 1, name: 'Reef', description: 'Coral, and shallow water.' })
  assert.equal(changed.status, 200)
  assert.equal(changed.body.brief.revision, 2)
  assert.equal(changed.body.brief.description, 'Coral, and shallow water.')

  // The same change again, as a retry after a timeout sends it: nothing changes, nothing is refused.
  const retry = await server.call('worlds_brief', { world: 'reef', from: 1, name: 'Reef', description: 'Coral, and shallow water.' })
  assert.deepEqual(retry, changed)

  // Another device started from revision 1 and changes something else: refused, with the newer Brief.
  const stale = await server.call('worlds_brief', { world: 'reef', from: 1, name: 'Reef at dusk', description: 'Coral.' })
  assert.equal(stale.status, 409)
  assert.deepEqual(stale.body.brief, changed.body.brief)
  assert.deepEqual(stale.body.problems, ['The Brief of Reef was saved since revision 1, from another device: it is at revision 2 now. Look at the newer Brief, then make the change again.'])

  const ahead = await server.call('worlds_brief', { world: 'reef', from: 7, name: 'Reef at dusk', description: 'Coral.' })
  assert.equal(ahead.status, 409)
  assert.match(ahead.body.problems[0], /^The Brief of Reef has no revision 7 yet: it is at revision 2\./)

  const renamed = await server.call('worlds_brief', { world: 'reef', from: 2, name: 'Reef at dusk', description: 'Coral.' })
  assert.equal(renamed.body.brief.revision, 3)
  assert.equal((await server.call('worlds_show', { world: 'reef' })).body.world.id, 'reef', 'the id does not change with the name')
  assert.equal((await server.call('worlds_brief', { world: 'nowhere', from: 1, name: 'X', description: '' })).status, 404)
})

test('the list shows the world changed last first', async () => {
  await server.call('worlds_create', { name: 'Glacier', description: 'Ice.' })
  await server.call('worlds_brief', { world: 'dunes', from: 1, name: 'Dunes', description: 'The home world, again.' })
  const ids = (await server.call('worlds_list', {})).body.worlds.map(world => world.id)
  assert.deepEqual(ids.slice(0, 2), ['dunes', 'glacier'])
})

test('a world is archived, not deleted: it leaves the list, is still shown, and archiving it again changes nothing', async () => {
  await server.call('worlds_create', { name: 'Tundra', description: 'Cold.' })
  const archived = await server.call('worlds_archive', { world: 'tundra' })
  assert.equal(archived.body.world.archived, true)
  assert.deepEqual(await server.call('worlds_archive', { world: 'tundra' }), archived)
  assert.ok(!(await server.call('worlds_list', {})).body.worlds.some(world => world.id === 'tundra'))
  assert.equal((await server.call('worlds_show', { world: 'tundra' })).body.world.archived, true)
  const reused = await server.call('worlds_create', { name: 'Tundra', description: 'Cold.' })
  assert.equal(reused.status, 409, 'an archived world keeps its id')
  assert.match(reused.body.problems[0], /taken by the world Tundra, which is archived/)
})

test('an agent makes a world as Bhargav does (W-049), and registers a plan for it, which only he approves', async () => {
  const args = { name: 'Mesa', description: 'Red rock.' }
  const made = await server.call('worlds_create', args, { as: AGENT })
  assert.deepEqual([made.status, made.body.world.id, made.body.world.brief.revision], [200, 'mesa', 1])
  assert.deepEqual(await server.call('worlds_create', args, { as: AGENT }), made, 'a retry makes nothing')
  assert.ok((await server.call('worlds_list', {})).body.worlds.some(world => world.id === 'mesa'), 'Bhargav sees it in the lab')
  const taken = await server.call('worlds_create', { name: 'Mesa', description: 'Another.' }, { as: AGENT })
  assert.equal(taken.status, 409, 'it never replaces a world')
  const plan = { world: 'mesa', said: 'Red rock.', floor: { x: 4, y: 4 }, elements: [], places: [], assumed: [] }
  assert.equal((await server.call('plans_register', plan, { as: AGENT })).status, 200)
  assert.equal((await server.call('plans_approve', { world: 'mesa', plan: 1 }, { as: AGENT })).status, 403)
})

test('changing a Brief and archiving a world are the owner\'s, even for a world an agent made', async () => {
  assert.equal((await server.call('worlds_list', {}, { as: AGENT })).status, 200)
  assert.equal((await server.call('worlds_show', { world: 'dunes' }, { as: AGENT })).status, 200)
  for (const [name, args] of [['worlds_brief', { world: 'mesa', from: 1, name: 'X', description: '' }], ['worlds_archive', { world: 'mesa' }]]) {
    const { status, body } = await server.call(name, args, { as: AGENT })
    assert.equal(status, 403)
    assert.deepEqual(body.problems, [`Claude Code may not call ${name}: only Bhargav does that, in the lab.`])
  }
  assert.deepEqual([(await server.call('worlds_show', { world: 'mesa' })).body.world].map(world => [world.brief.name, world.archived]), [['Mesa', false]], 'nothing changed')
})

test('a call that does not say who is calling is refused', async () => {
  for (const as of [null, '   ']) {
    const { status, body } = await server.call('worlds_list', {}, { as })
    assert.equal(status, 403)
    assert.deepEqual(body.problems, ['Every call says who is calling: give your name in the x-brgv-caller header.'])
  }
})
