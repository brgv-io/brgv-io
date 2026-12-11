import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { after, before, test } from 'node:test'
import { AGENT, jpeg, png, startServer } from './server.mjs'

let server
before(async () => {
  server = await startServer()
  await server.call('worlds_create', { name: 'Dunes', description: 'Sand.' })
})
after(() => server.close())

const nameOf = picture => `${createHash('sha256').update(Buffer.from(picture.data, 'base64')).digest('hex')}.${{ 'image/png': 'png', 'image/jpeg': 'jpg' }[picture.type]}`

test('a reference is kept under the name its bytes give, listed at the end of the Brief, and counted as a revision', async () => {
  const added = await server.call('references_add', { world: 'dunes', picture: png(1) })
  assert.equal(added.status, 200)
  assert.equal(added.body.picture, nameOf(png(1)))
  assert.deepEqual(added.body.brief.references, [nameOf(png(1))])
  assert.equal(added.body.brief.revision, 2)
  assert.deepEqual((await server.call('pictures_show', { name: added.body.picture })).body.picture, png(1))

  const second = await server.call('references_add', { world: 'dunes', picture: jpeg(2) })
  assert.deepEqual(second.body.brief.references, [nameOf(png(1)), nameOf(jpeg(2))])
  assert.equal(second.body.brief.revision, 3)
})

test('adding a picture the Brief has changes nothing', async () => {
  const before = (await server.call('worlds_show', { world: 'dunes' })).body.world.brief
  const again = await server.call('references_add', { world: 'dunes', picture: png(1) })
  assert.equal(again.status, 200)
  assert.deepEqual(again.body.brief, before)
})

test('taking a reference out leaves its file, and taking out one that is not there changes nothing', async () => {
  const removed = await server.call('references_remove', { world: 'dunes', picture: nameOf(png(1)) })
  assert.deepEqual(removed.body.brief.references, [nameOf(jpeg(2))])
  assert.equal(removed.body.brief.revision, 4)
  assert.deepEqual(await server.call('references_remove', { world: 'dunes', picture: nameOf(png(1)) }), removed)
  assert.equal((await server.call('pictures_show', { name: nameOf(png(1)) })).status, 200, 'nothing is deleted')
})

test('a picture whose bytes are not the kind it says is refused, and nothing is kept', async () => {
  const lie = { type: 'image/png', data: jpeg(9).data }
  const { status, body } = await server.call('references_add', { world: 'dunes', picture: lie })
  assert.equal(status, 400)
  assert.deepEqual(body.problems, ["The picture says it is a PNG, and its bytes are not a PNG's."])
  assert.equal((await server.call('pictures_show', { name: nameOf(lie) })).status, 404)
})

test('a reference on a world no one made is refused', async () => {
  assert.equal((await server.call('references_add', { world: 'nowhere', picture: png(3) })).status, 404)
  assert.equal((await server.call('references_remove', { world: 'nowhere', picture: nameOf(png(3)) })).status, 404)
})

test('references are the owner\'s', async () => {
  assert.equal((await server.call('references_add', { world: 'dunes', picture: png(4) }, { as: AGENT })).status, 403)
  assert.equal((await server.call('references_remove', { world: 'dunes', picture: nameOf(jpeg(2)) }, { as: AGENT })).status, 403)
})

test('a picture added on one device makes a Brief change started before it stale, as the menu says', async () => {
  const brief = (await server.call('worlds_show', { world: 'dunes' })).body.world.brief
  await server.call('references_add', { world: 'dunes', picture: png(5) })
  const stale = await server.call('worlds_brief', { world: 'dunes', from: brief.revision, name: 'Dunes', description: 'Sand, and wind.' })
  assert.equal(stale.status, 409)
  assert.equal(stale.body.brief.revision, brief.revision + 1)
})
