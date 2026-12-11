import { test } from 'node:test'
import assert from 'node:assert/strict'
import { z } from 'zod'
import { CONVERSIONS, FORMAT, Placed, SAVED_ON, STEP_NAMES, WorldRecord, convert, emptyRecord, placed, usedBy } from '../src/index.ts'
import { DUNES, DUNES_V3, SKY } from './library.ts'

test('record format 1 holds the world\'s id, Terrain as an ordered list of placed elements, and its format number', () => {
  assert.equal(FORMAT, 1)
  assert.deepEqual(Object.keys(WorldRecord.shape), ['format', 'world', 'terrain'])
  assert.deepEqual(Object.keys(Placed.shape), ['element', 'version', 'settings'])
  assert.deepEqual(emptyRecord('dunes'), { format: 1, world: 'dunes', terrain: [] })
  const record = { format: 1, world: 'dunes', terrain: [placed(DUNES), placed(SKY)] }
  assert.deepEqual(WorldRecord.parse(record), record)
  assert.deepEqual(placed(DUNES), { element: 'dunes', version: 4, settings: DUNES.defaults })
  assert.notEqual(placed(DUNES).settings, DUNES.defaults, "a placing has its own copy of the element's defaults")
  assert.deepEqual(JSON.parse(JSON.stringify(record)), record, 'it is one JSON document')
})

test('the record is plain Zod, so it is served as JSON Schema and refuses what it does not know', () => {
  const schema = z.toJSONSchema(WorldRecord)
  assert.equal(schema.additionalProperties, false)
  assert.deepEqual(schema.required, ['format', 'world', 'terrain'])
  assert.equal(schema.properties.format.const, 1)
  assert.equal(schema.properties.terrain.items.additionalProperties, false)
})

test('a round is saved on a step this format holds a part for: only Terrain so far', () => {
  assert.deepEqual([...SAVED_ON], ['terrain'])
  for (const step of SAVED_ON) assert.ok(STEP_NAMES.includes(step))
})

test('the element versions a record uses are each named once, in the order they are first placed', () => {
  const record = { ...emptyRecord('dunes'), terrain: [placed(DUNES), placed(SKY), placed(DUNES), placed(DUNES_V3)] }
  assert.deepEqual(usedBy(record), [{ element: 'dunes', version: 4 }, { element: 'sky', version: 1 }, { element: 'dunes', version: 3 }])
})

test('format 1 is the first, so it has no conversion steps, and a record in it opens as it is', () => {
  assert.deepEqual(CONVERSIONS, [])
  assert.equal(FORMAT, 1 + CONVERSIONS.length, 'one step for each format before this one')
  const record = { ...emptyRecord('dunes'), terrain: [placed(DUNES)] }
  assert.deepEqual(convert(record), { ok: true, record })
})

test('a later format opens an old round through its conversion steps, and what was stored is not changed', () => {
  // A made-up older format, 0, which called Terrain "land" and kept the world's id as "id".
  const steps = [{ from: 0, says: 'Terrain was called land, and the world\'s id was called id.', step: ({ id, land }) => ({ format: 1, world: id, terrain: land }) }]
  const stored = Object.freeze({ format: 0, id: 'dunes', land: Object.freeze([placed(SKY)]) })
  assert.deepEqual(convert(stored, steps), { ok: true, record: { format: 1, world: 'dunes', terrain: [placed(SKY)] } })
  assert.deepEqual(stored, { format: 0, id: 'dunes', land: [placed(SKY)] })
})

test('a record that cannot be brought to this format says why', () => {
  assert.deepEqual(convert({ world: 'dunes', terrain: [] }), { ok: false, problems: ['The record does not say which format it is written in.'] })
  assert.deepEqual(convert('dunes'), { ok: false, problems: ['The record does not say which format it is written in.'] })
  assert.deepEqual(convert({ format: 3, world: 'dunes' }), { ok: false, problems: ['The record is written in format 3, and this code reads up to format 1: it was saved by newer code.'] })
  assert.deepEqual(convert({ format: 0, id: 'dunes' }), { ok: false, problems: ['The record is written in format 0, and no conversion step leads from it to format 1.'] })
  assert.deepEqual(convert({ format: 0 }, [{ from: 0, says: 'A step that forgets the format.', step: record => record }]), { ok: false, problems: ['The conversion step from format 0 did not give a record in format 1.'] })
  assert.deepEqual(convert({ format: 0 }, [{ from: 0, says: 'A step that loses Terrain.', step: () => ({ format: 1, world: 'dunes' }) }]), { ok: false, problems: ['The record\'s "terrain" is missing.'] })
})

test('a record no step can read is refused, never thrown on', () => {
  const steps = [{ from: 0, says: 'Terrain was called land.', step: ({ land }) => ({ format: 1, world: 'dunes', terrain: land.map(each => each) }) }]
  assert.deepEqual(convert({ format: 0 }, steps), { ok: false, problems: ['The conversion step from format 0 could not read the record: it is not in the shape of format 0.'] })
  assert.deepEqual(convert({ format: 0 }, [{ from: 0, says: 'A step that gives nothing.', step: () => null }]), { ok: false, problems: ['The conversion step from format 0 did not give a record in format 1.'] })
  assert.deepEqual(convert({ format: 1, world: 'dunes', terrain: [], draw() {} }), { ok: false, problems: ['The record holds something that is not plain data, so it is not a stored record.'] })
})
