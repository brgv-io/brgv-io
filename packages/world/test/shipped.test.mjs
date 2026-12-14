import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { SHIPPED, SHIPPED_FILE, Shipped, WORLD_ID, checkShipped, convert, emptyRecord, placed, shippedFile, shippedStill } from '../src/index.ts'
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

test('a shipped record is read through the conversion steps first, from the format it shipped in', () => {
  const at = { world: 'dunes', version: 1 }
  // A made-up format 0, in which Terrain was called land: a file shipped then still checks once format 1 has come.
  const steps = [{ from: 0, says: 'Terrain was called land.', step: ({ land, ...rest }) => ({ ...rest, format: 1, terrain: land }) }]
  const old = { ...file, record: { format: 0, world: 'dunes', land: file.record.terrain } }
  assert.deepEqual(checkShipped(old, at, LIBRARY, steps), { ok: true, problems: [] })
  assert.deepEqual(checkShipped(old, at, LIBRARY).problems, ['packages/world/shipped/dunes/v1.json: The record is written in format 0, and no conversion step leads from it to format 1.'])
  assert.deepEqual(checkShipped({ ...file, record: { ...file.record, format: 2 } }, at, LIBRARY).problems, ['packages/world/shipped/dunes/v1.json: The record is written in format 2, and this code reads up to format 1: it was saved by newer code.'])
  assert.deepEqual(checkShipped({ ...file, record: { world: 'dunes', terrain: [] } }, at, LIBRARY).problems, ['packages/world/shipped/dunes/v1.json: The record does not say which format it is written in.'])
  assert.deepEqual(checkShipped({ ...file, record: 'dunes' }, at, LIBRARY).problems, ['packages/world/shipped/dunes/v1.json: "record" must be an object.'])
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
      // Read as the site reads it: the record through the conversion steps from the format it shipped in.
      const stored = JSON.parse(readFileSync(`${folder}/${world.name}/${name}`, 'utf8'))
      const converted = convert(stored.record)
      assert.ok(converted.ok, `${world.name}/${name}: ${converted.problems?.join(' ')}`)
      const shipped = Shipped.parse({ ...stored, record: converted.record })
      assert.deepEqual([shipped.world, shipped.version], [world.name, number])
      assert.ok(existsSync(`${ROOT}${shippedStill(world.name, number)}`), `${world.name} v${number} has no still beside it`)
    }
  }
})
