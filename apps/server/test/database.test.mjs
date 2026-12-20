/* The database keeps what the decisions say it keeps: nothing is deleted, a round never changes but for its name
   (and its still, once), a version never changes but for where it stands. It refuses even a query that tries. */
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { Database, MIGRATIONS, migrate } from '../src/database.ts'
import { dropDatabase, freshDatabase, roundOf, startServer } from './server.mjs'

let server
let round
before(async () => {
  server = await startServer()
  await server.call('worlds_create', { name: 'Dunes', description: '' })
  round = roundOf('dunes')
  await server.call('rounds_save', round)
  await server.call('versions_make', { world: 'dunes', round: round.id, number: 1 })
})
after(() => server.close())

const refuses = (sql, values, says) => assert.rejects(server.database.query(sql, values), error => says.test(error.message))

test('nothing is deleted from worlds, rounds, versions or stills', async () => {
  await refuses('delete from stills', [], /Nothing is deleted from stills/)
  await refuses('delete from versions', [], /Nothing is deleted from versions/)
  await refuses('delete from rounds', [], /Nothing is deleted from rounds/)
  await refuses('delete from worlds', [], /Nothing is deleted from worlds/)
  await refuses('truncate worlds cascade', [], /Nothing is deleted from/)
})

test('an element approval is only ever added: it is never changed or deleted', async () => {
  await server.call('elements_register', { name: 'Kerb', says: 'A kerb stone.' }, { as: 'Claude Code' })
  await server.call('elements_push', { element: 'kerb', code: 'export function draw() {}', controls: {} }, { as: 'Claude Code' })
  await server.call('elements_approve', { element: 'kerb', build: 1 })
  await refuses('delete from element_approvals', [], /Nothing is deleted from element_approvals/)
  await refuses('truncate element_approvals', [], /Nothing is deleted from/)
  await refuses("update element_approvals set code = 'x' where element = 'kerb'", [], /An approval never changes/)
  await refuses("update element_approvals set approved_by = 'Someone' where element = 'kerb'", [], /An approval never changes/)
})

test('what a round holds never changes: its name can, and its still once', async () => {
  await refuses(`update rounds set record = '{}'::jsonb where id = $1`, [round.id], /What a round holds never changes/)
  await refuses(`update rounds set saved_by = 'Someone' where id = $1`, [round.id], /What a round holds never changes/)
  await server.database.query('update rounds set name = $2 where id = $1', [round.id, 'Renamed'])
  await server.database.query('update rounds set still = $2 where id = $1', [round.id, `${'a'.repeat(64)}.png`])
  await refuses('update rounds set still = $2 where id = $1', [round.id, `${'b'.repeat(64)}.png`], /What a round holds never changes/)
})

test('a version never changes but for where it stands, and a world keeps its id', async () => {
  await refuses('update versions set round = $1', [round.id.replace(/.$/, last => last === '0' ? '1' : '0')], /A world version never changes/)
  await server.database.query(`update versions set shipping = 'shipping'`)
  await refuses(`update worlds set id = 'sand'`, [], /A world keeps its id/)
})

test('bringing the shape up to date runs each step once', async () => {
  const url = await freshDatabase()
  const database = new Database(url)
  try {
    assert.equal(await migrate(database), MIGRATIONS.length)
    assert.equal(await migrate(database), 0)
  } finally {
    await database.close()
    await dropDatabase(url)
  }
})
