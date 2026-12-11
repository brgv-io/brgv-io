import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { SHIPPED, SHIPPED_FILE, Shipped, WORLD_ID, checkShipped, emptyRecord, placed, shippedFile, shippedStill } from '../src/index.ts'
import { DUNES, LIBRARY, SKY } from './library.ts'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const file = { world: 'dunes', version: 1, name: 'Dunes', description: 'A field of dunes at dusk.', record: { ...emptyRecord('dunes'), terrain: [placed(DUNES), placed(SKY)] } }

test('a shipped version lies at packages/world/shipped/<world>/v<N>.json, with its still beside it', () => {
  assert.equal(shippedFile('dunes', 1), 'packages/world/shipped/dunes/v1.json')
  assert.equal(shippedStill('dunes', 1), 'packages/world/shipped/dunes/v1.png')
  assert.equal(SHIPPED_FILE.exec('v12.json')[1], '12')
  for (const name of ['v0.json', 'v01.json', 'v1.png', 'latest.json']) assert.equal(SHIPPED_FILE.test(name), false, name)
})

test('a shipped version carries the record and what the world is called and is for, and no reference pictures', () => {
  assert.deepEqual(Object.keys(Shipped.shape), ['world', 'version', 'name', 'description', 'record'])
  assert.deepEqual(Shipped.parse(file), file)
  assert.deepEqual(checkShipped(file, { world: 'dunes', version: 1 }, LIBRARY), { ok: true, problems: [] })
})

test('a shipped version is refused when it is misplaced, misshapen, or names an element version the code does not carry', () => {
  const problems = (made, at = { world: 'dunes', version: 1 }, library = LIBRARY) => checkShipped(made, at, library).problems
  assert.deepEqual(problems(file, { world: 'dunes', version: 2 }), ['packages/world/shipped/dunes/v2.json holds dunes v1: a shipped version lies at the place its world and number give.'])
  assert.deepEqual(problems({ ...file, record: emptyRecord('salt-flats') }), ['packages/world/shipped/dunes/v1.json holds a record of the world "salt-flats", not "dunes".'])
  assert.deepEqual(problems({ ...file, name: undefined, references: [] }), [
    'packages/world/shipped/dunes/v1.json: "name" is missing.',
    'packages/world/shipped/dunes/v1.json has no part called "references".',
  ])
  assert.deepEqual(problems(file, undefined, LIBRARY.filter(each => each !== SKY)), ['Terrain names the element "sky", which is not in the library.'])
  assert.deepEqual(problems({ ...file, record: { ...file.record, terrain: [{ ...placed(DUNES), version: 2 }] } }), ["Terrain needs Dunes v2, which is gone: the library's latest is Dunes v4."])
})

test('the shipped folder holds only worlds, and in each only versions in the shipped shape, each with its still (none yet)', () => {
  const folder = `${ROOT}${SHIPPED}`
  const worlds = readdirSync(folder, { withFileTypes: true }).filter(entry => entry.isDirectory())
  for (const world of worlds) {
    assert.match(world.name, WORLD_ID)
    for (const name of readdirSync(`${folder}/${world.name}`)) {
      if (name.endsWith('.png')) continue
      const number = Number(SHIPPED_FILE.exec(name)?.[1])
      assert.ok(number >= 1, `${world.name}/${name} is not a shipped version's file`)
      const shipped = Shipped.parse(JSON.parse(readFileSync(`${folder}/${world.name}/${name}`, 'utf8')))
      assert.deepEqual([shipped.world, shipped.version], [world.name, number])
      assert.ok(existsSync(`${ROOT}${shippedStill(world.name, number)}`), `${world.name} v${number} has no still beside it`)
    }
  }
})
