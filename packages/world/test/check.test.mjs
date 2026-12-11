import { test } from 'node:test'
import assert from 'node:assert/strict'
import { check, emptyRecord, placed } from '../src/index.ts'
import { DUNES, DUNES_V3, LAMP, LIBRARY, SAND, SKY } from './library.ts'

const record = (...terrain) => ({ ...emptyRecord('dunes'), terrain })
const problems = (made, library = LIBRARY) => check(made, library).problems

test('a record passes when every placed element is in the library, its settings fit, and the order gives each what it needs', () => {
  assert.deepEqual(check(record(placed(DUNES), placed(SAND), placed(SKY)), LIBRARY), { ok: true, problems: [] })
  assert.deepEqual(check(emptyRecord('salt-flats'), LIBRARY), { ok: true, problems: [] }, 'a new world, with nothing in Terrain yet')
  assert.deepEqual(check(record(placed(SKY)), LIBRARY), { ok: true, problems: [] }, 'a sky needs nothing under it')
  assert.deepEqual(check(record(placed(DUNES_V3), placed(DUNES)), LIBRARY), { ok: true, problems: [] }, 'one element placed twice, on two versions')
})

test('a version that is not in the library yet is refused: "Dunes v5 isn\'t merged yet"', () => {
  assert.deepEqual(check(record({ ...placed(DUNES), version: 5 }), LIBRARY), { ok: false, problems: ["Dunes v5 isn't merged yet: the library's latest is Dunes v4."] })
})

test('a version that has been pruned is refused: "needs Dunes v2, which is gone"', () => {
  assert.deepEqual(problems(record({ ...placed(DUNES), version: 2 })), ["Terrain needs Dunes v2, which is gone: the library's latest is Dunes v4."])
  assert.deepEqual(problems(record({ ...placed(DUNES), version: 1 })), ["Terrain needs Dunes v1, which is gone: the library's latest is Dunes v4."])
})

test('a wrong order in Terrain is refused, from what each element needs and gives: "Sand needs a shape under it"', () => {
  assert.deepEqual(problems(record(placed(SAND), placed(DUNES))), ['Sand needs a shape under it: nothing before it in Terrain shapes the land.'])
  assert.deepEqual(problems(record(placed(SKY), placed(SAND))), ['Sand needs a shape under it: nothing before it in Terrain shapes the land.'], 'a sky gives no shape')
  assert.deepEqual(problems(record(placed(DUNES), placed(SKY), placed(SAND))), [], 'the shape only has to come before')
})

test('after an element the library does not hold whole, the order is not judged: what the missing one gives is not known', () => {
  assert.deepEqual(problems(record({ ...placed(DUNES), version: 2 }, placed(SAND))), ["Terrain needs Dunes v2, which is gone: the library's latest is Dunes v4."])
})

test('an element the library has never heard of is refused by its id', () => {
  assert.deepEqual(problems(record({ element: 'dune', version: 1, settings: {} })), ['Terrain names the element "dune", which is not in the library.'])
})

test('a version below the latest that the library lost altogether is refused', () => {
  assert.deepEqual(problems(record({ ...placed(DUNES), version: 3 }), LIBRARY.filter(each => each !== DUNES_V3)), ['Dunes v3 is not in the library.'])
})

test('an element that goes elsewhere is refused in Terrain', () => {
  assert.deepEqual(problems(record(placed(LAMP))), ["Lamp v1 can't go in Terrain: it goes at a station."])
})

test("each placed element's settings are held to its own version's schema", () => {
  const dunes = settings => ({ ...placed(DUNES), settings })
  const { blobs, crests } = DUNES.defaults
  assert.deepEqual(problems(record(dunes({ blobs: { ...blobs, count: 7 }, crests }))), ['Dunes v4: the setting "blobs.count" must be at most 6.'])
  assert.deepEqual(problems(record(dunes({ blobs: { ...blobs, count: 0 }, crests }))), ['Dunes v4: the setting "blobs.count" must be at least 1.'])
  assert.deepEqual(problems(record(dunes({ blobs, crests: { ...crests, height: 12.25 } }))), ['Dunes v4: the setting "crests.height" must be in steps of 0.5.'])
  assert.deepEqual(problems(record(dunes({ blobs, crests: { ...crests, shape: 'stars' } }))), ['Dunes v4: the setting "crests.shape" must be one of: rows, rings.'])
  assert.deepEqual(problems(record(dunes({ blobs, crests: { ...crests, height: 'tall' } }))), ['Dunes v4: the setting "crests.height" must be a number.'])
  assert.deepEqual(problems(record(dunes({ blobs }))), ['Dunes v4: the setting "crests" is missing.'])
  assert.deepEqual(problems(record(dunes({ blobs, crests, wind: 3 }))), ['Dunes v4 has no setting called "wind".'])
  assert.deepEqual(problems(record(placed(DUNES), { ...placed(DUNES), settings: { blobs, crests: { ...crests, height: 41 } } })), ['Dunes v4 (2nd in Terrain): the setting "crests.height" must be at most 40.'], 'placed twice, it says which')
})

test('every problem is found at once, each as its own sentence', () => {
  assert.deepEqual(problems(record(placed(SAND), { ...placed(DUNES), version: 5 }, placed(LAMP))), [
    'Sand needs a shape under it: nothing before it in Terrain shapes the land.',
    "Dunes v5 isn't merged yet: the library's latest is Dunes v4.",
    "Lamp v1 can't go in Terrain: it goes at a station.",
  ])
})

test('a record that is not in the shape of its format is refused part by part', () => {
  assert.deepEqual(problems({ format: 1, world: 'Salt Flats', terrain: [{ element: 'dunes', version: 1.5 }], stations: [] }), [
    'The record\'s "world" must be lower case words and dashes, such as salt-flats.',
    'The record\'s "terrain.0.version" must be a whole number.',
    'The record\'s "terrain.0.settings" is missing.',
    'The record has no part called "stations".',
  ])
  assert.deepEqual(problems({ world: 'dunes', terrain: [] }), ['The record\'s "format" is missing.'])
  assert.deepEqual(problems(null), ['The record must be an object.'])
  assert.deepEqual(problems({ format: 1, world: 'dunes', terrain: [{ element: 'sky', version: 1, settings: [] }] }), ['The record\'s "terrain.0.settings" must be an object.'])
  assert.deepEqual(problems({ format: 1, world: 'dunes', terrain: [], brief: { name: 'Dunes' } }), ['The record has no part called "brief".'], 'the Brief is the world\'s, not the record\'s (W-014)')
})

test('a record in another format is not checked: an older one goes through its conversion steps first, a newer one needs newer code', () => {
  assert.deepEqual(problems({ format: 0, world: 'dunes' }), ['The record is written in format 0, and a record is checked in format 1: take it through its conversion steps first.'])
  assert.deepEqual(problems({ format: 2, world: 'dunes', terrain: [] }), ['The record is written in format 2, and this code reads up to format 1: it was saved by newer code.'])
})
