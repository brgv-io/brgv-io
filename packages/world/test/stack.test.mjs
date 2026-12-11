import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FLAT, emptyRecord, placed, stack } from '../src/index.ts'
import { DUNES, DUNES_V3, LIBRARY as MERGED, RINGS, SAND, SKY } from './library.ts'

// The made-up library, with the element whose first stage is seen by itself.
const LIBRARY = [...MERGED, RINGS]

const record = (...terrain) => ({ ...emptyRecord('dunes'), terrain })
const names = stacked => stacked.laid.map(each => each.version.name)

test("a stack makes Terrain's elements in Terrain's order, each handed the land as those before it left it", () => {
  const stacked = stack(record(placed(DUNES_V3), placed(SAND), placed(DUNES), placed(SKY)), LIBRARY)
  assert.equal(stacked.ok, true)
  assert.deepEqual(names(stacked), ['Dunes', 'Sand', 'Dunes', 'Sky'])
  assert.deepEqual(stacked.laid.map(each => each.at), [0, 1, 2, 3])
  const [first, sand, second, sky] = stacked.laid
  assert.equal(first.before, FLAT, 'the first element is handed the level land')
  assert.equal(sand.before, first.land)
  assert.equal(sand.land, first.land, 'an element that does not shape the land hands on the land it was given')
  assert.equal(second.before, first.land)
  assert.notEqual(second.land, first.land)
  assert.equal(sky.land, second.land)
  assert.equal(stacked.land, second.land, 'the land is as the last element left it')
  assert.equal(stacked.shaped, true)
  // Two fields of dunes, one on the other: the second is piled on the first.
  const [x, y] = [12, 34]
  assert.equal(second.land.height(x, y), first.land.height(x, y) + DUNES.make(DUNES.defaults, FLAT).land.height(x, y))
  assert.deepEqual(first.part, { crests: 3 })
})

test('an empty Terrain, or one that only fills the air, leaves the land level', () => {
  const empty = stack(emptyRecord('salt-flats'), LIBRARY)
  assert.deepEqual([empty.ok, empty.laid, empty.land, empty.shaped], [true, [], FLAT, false])
  const sky = stack(record(placed(SKY)), LIBRARY)
  assert.deepEqual([names(sky), sky.land, sky.shaped], [['Sky'], FLAT, false])
})

test('a wrong order is refused in the check\'s own words, and nothing is made: "Sand needs a shape under it"', () => {
  assert.deepEqual(stack(record(placed(SAND), placed(DUNES)), LIBRARY), { ok: false, problems: ['Sand needs a shape under it: nothing before it in Terrain shapes the land.'] })
  assert.deepEqual(stack(record(placed(SKY), placed(SAND)), LIBRARY), { ok: false, problems: ['Sand needs a shape under it: nothing before it in Terrain shapes the land.'] })
  assert.deepEqual(stack(record({ ...placed(DUNES), version: 5 }), LIBRARY), { ok: false, problems: ["Dunes v5 isn't merged yet: the library's latest is Dunes v4."] })
  assert.deepEqual(stack({ terrain: [] }, LIBRARY).ok, false)
})

test('the same record always makes the same land', () => {
  const made = () => stack(record(placed(DUNES), placed(SKY)), LIBRARY)
  const [a, b] = [made(), made()]
  for (const [x, y] of [[0, 0], [10, -20], [333, 7.5]]) assert.equal(a.land.height(x, y), b.land.height(x, y))
  assert.deepEqual(a.laid.map(each => each.part), b.laid.map(each => each.part))
})

test('one element shown at its last stage is whole, in its terrain with every other element', () => {
  const stacked = stack(record(placed(RINGS), placed(SAND), placed(SKY)), LIBRARY, { at: 0, stage: 'land' })
  assert.deepEqual(names(stacked), ['Rings', 'Sand', 'Sky'])
  assert.deepEqual(stacked.laid.map(each => each.stage), [undefined, undefined, undefined])
  assert.equal(stacked.shaped, true)
})

test('one element shown at an earlier stage is seen by itself, made only that far, on the land those before it left', () => {
  const stacked = stack(record(placed(DUNES), placed(RINGS), placed(SKY)), LIBRARY, { at: 1, stage: 'rings' })
  assert.deepEqual(names(stacked), ['Rings'], 'the dunes before it are made for their land and are not seen; the sky after it is not made')
  const [rings] = stacked.laid
  assert.deepEqual([rings.at, rings.stage, rings.part], [1, 'rings', { stage: 'rings', count: 2 }])
  assert.equal(rings.before.height(5, 5), DUNES.make(DUNES.defaults, FLAT).land.height(5, 5))
  assert.equal(rings.land, rings.before, 'part-made, it has not shaped the land yet')
  assert.equal(stacked.shaped, true, 'the dunes under it have')
  const first = stack(record(placed(RINGS), placed(SKY)), LIBRARY, { at: 0, stage: 'rings' })
  assert.deepEqual([names(first), first.land, first.shaped], [['Rings'], FLAT, false])
})

test('a place or a stage the record does not have is refused in a sentence', () => {
  const made = record(placed(RINGS), placed(SKY))
  assert.deepEqual(stack(made, LIBRARY, { at: 2, stage: 'rings' }), { ok: false, problems: ['Terrain has no element at place 2: it holds 2, counted from 0.'] })
  assert.deepEqual(stack(made, LIBRARY, { at: -1, stage: 'rings' }), { ok: false, problems: ['Terrain has no element at place -1: it holds 2, counted from 0.'] })
  assert.deepEqual(stack(made, LIBRARY, { at: 0, stage: 'blobs' }), { ok: false, problems: ['Rings v1 has no stage called "blobs": its stages are rings, land.'] })
})
