import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { AGENT, OWNER, startServer } from './server.mjs'

let server
before(async () => {
  server = await startServer()
  await server.call('worlds_create', { name: 'Avenue', description: 'A path with trees on either side.' })
  await server.call('worlds_create', { name: 'Old world', description: '' })
  await server.call('worlds_archive', { world: 'old-world' })
})
after(() => server.close())

const PATH = { id: 'path', name: 'Path', says: 'A flat path to walk on, 2 tiles wide.', size: { x: 10, y: 2, steps: 1 } }
const TREE = { id: 'tree', name: 'Tree', says: 'One tree on one tile.', size: { x: 1, y: 1, steps: 5 } }
const DRAFT = {
  said: 'A path with trees on either side.',
  floor: { x: 10, y: 6 },
  elements: [PATH, TREE],
  places: [{ element: 'path', x: 0, y: 2 }, ...[0, 2, 4, 6, 8].flatMap(x => [{ element: 'tree', x, y: 1 }, { element: 'tree', x, y: 4 }])],
  assumed: ['The floor is 10 by 6 tiles.', 'The path is straight, 2 tiles wide, down the middle.', 'Five trees stand on each side, every second tile.'],
}

test('a world has no plan until an agent registers one, which then waits for his yes', async () => {
  assert.deepEqual((await server.call('plans_show', { world: 'avenue' }, { as: AGENT })).body, { ok: true, plan: null })
  const { status, body } = await server.call('plans_register', { world: 'avenue', ...DRAFT, said: `  ${DRAFT.said} ` }, { as: AGENT })
  assert.equal(status, 200)
  assert.deepEqual(body.plan, { ...DRAFT, world: 'avenue', number: 1, registeredBy: AGENT, registeredAt: body.plan.registeredAt, approvedAt: null })
  assert.deepEqual(Object.keys(body.plan), ['said', 'floor', 'elements', 'places', 'assumed', 'world', 'number', 'registeredBy', 'registeredAt', 'approvedAt'])
  assert.deepEqual((await server.call('plans_show', { world: 'avenue' })).body, { ok: true, plan: body.plan })
})

test('plans_register is safe to repeat: the same plan again, while it is the latest, registers nothing', async () => {
  const first = (await server.call('plans_show', { world: 'avenue' })).body.plan
  const again = await server.call('plans_register', { world: 'avenue', ...DRAFT }, { as: 'Kino' })
  assert.deepEqual(again.body.plan, first, 'the plan as it was registered, by who registered it')
  assert.equal((await server.database.query('select count(*)::int as n from plans')).rows[0].n, 1)
})

test('a plan is refused for a world there is not, an archived world, and what is wrong beyond its shape', async () => {
  const none = await server.call('plans_register', { world: 'nowhere', ...DRAFT }, { as: AGENT })
  assert.deepEqual([none.status, none.body.problems], [404, ['There is no world nowhere.']])
  const old = await server.call('plans_register', { world: 'old-world', ...DRAFT }, { as: AGENT })
  assert.deepEqual([old.status, old.body.problems], [422, ['The world Old world is archived: a plan is for a world that is still being built.']])
  const wrong = await server.call('plans_register', { world: 'avenue', ...DRAFT, elements: [PATH, TREE, TREE], places: [{ element: 'path', x: 1, y: 2 }, { element: 'bench', x: 0, y: 0 }] }, { as: AGENT })
  assert.deepEqual([wrong.status, wrong.body.problems], [422, [
    "Two of the plan's elements have the id tree: each has its own.",
    "Place 0 stands Path past the floor's edge: at 1, 2 it reaches 11, 4, and the floor is 10 by 6 tiles.",
    'Place 1 names the element bench, which the plan does not list: its elements are path, tree.',
  ]])
  const shape = await server.call('plans_register', { world: 'avenue', ...DRAFT, floor: { x: 10.5, y: 0 } }, { as: AGENT })
  assert.equal(shape.status, 400)
  assert.equal((await server.call('plans_show', { world: 'nowhere' })).status, 404)
  assert.equal((await server.database.query('select count(*)::int as n from plans')).rows[0].n, 1, 'nothing refused is kept')
})

test('approving is his alone, by the plan\'s number, and safe to repeat', async () => {
  const agent = await server.call('plans_approve', { world: 'avenue', plan: 1 }, { as: AGENT })
  assert.deepEqual([agent.status, agent.body.problems], [403, [`${AGENT} may not call plans_approve: only ${OWNER} does that, in the lab.`]])
  assert.equal((await server.call('plans_show', { world: 'avenue' })).body.plan.approvedAt, null)

  const none = await server.call('plans_approve', { world: 'avenue', plan: 2 })
  assert.deepEqual([none.status, none.body.problems], [404, ['The world Avenue has no plan 2: its latest is plan 1.']])
  const { status, body } = await server.call('plans_approve', { world: 'avenue', plan: 1 })
  assert.equal(status, 200)
  assert.ok(body.plan.approvedAt > body.plan.registeredAt)
  assert.deepEqual((await server.call('plans_approve', { world: 'avenue', plan: 1 })).body, body, 'approved once, at the time it was first approved')
  assert.deepEqual((await server.call('plans_show', { world: 'avenue' }, { as: AGENT })).body.plan, body.plan, 'an agent learns of his yes by asking')
  assert.deepEqual((await server.call('plans_register', { world: 'avenue', ...DRAFT }, { as: AGENT })).body.plan, body.plan, 'the same plan again is the approved plan, not a new one')
})

test('a changed plan is the world\'s next plan, which waits for his yes in its turn; a yes to the older one is refused', async () => {
  const wider = { ...DRAFT, floor: { x: 12, y: 6 }, assumed: ['The floor is 12 by 6 tiles.'] }
  const { body } = await server.call('plans_register', { world: 'avenue', ...wider }, { as: AGENT })
  assert.deepEqual([body.plan.number, body.plan.approvedAt, body.plan.floor], [2, null, { x: 12, y: 6 }])
  assert.equal((await server.call('plans_show', { world: 'avenue' })).body.plan.number, 2)
  const older = await server.call('plans_approve', { world: 'avenue', plan: 1 })
  assert.deepEqual([older.status, older.body.problems], [409, ['A newer plan was registered for Avenue since plan 1: it is plan 2 now. Look at the newer plan, then approve that one.']])
  assert.equal((await server.call('plans_show', { world: 'avenue' })).body.plan.approvedAt, null)
  const back = await server.call('plans_register', { world: 'avenue', ...DRAFT }, { as: AGENT })
  assert.deepEqual([back.body.plan.number, back.body.plan.approvedAt], [3, null], 'the first plan sent again after another is a new plan')
  const empty = await server.call('plans_approve', { world: 'old-world', plan: 1 })
  assert.deepEqual([empty.status, empty.body.problems], [404, ['The world Old world has no plan yet: plans_register registers one.']])
})

test('the database keeps every plan whole: no delete, and no change but the one approval', async () => {
  const refuses = (sql, values, message) => assert.rejects(server.database.query(sql, values), message)
  await refuses('delete from plans', [], /Nothing is deleted/i)
  await refuses(`update plans set plan = '{}'::json where world = 'avenue' and number = 1`, [], /A plan never changes/)
  await refuses(`update plans set registered_by = 'Someone' where world = 'avenue' and number = 3`, [], /A plan never changes/)
  await refuses(`update plans set approved_at = now() where world = 'avenue' and number = 1`, [], /A plan never changes/)
  await refuses(`update plans set approved_at = null where world = 'avenue' and number = 1`, [], /A plan never changes/)
  assert.equal((await server.database.query('select count(*)::int as n from plans')).rows[0].n, 3)
})
