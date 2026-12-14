// A round's name, from what changed since the round its draft started from.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DUNES_V1 as DUNES, LIBRARY, SKY_V1 as SKY } from '@brgv/motifs'
import { emptyRecord, placed } from '@brgv/world'
import { ROUND_NAME_MOST } from '@brgv/api/rounds'
import { beforeOpening, listed, roundName } from '../src/rounds/naming.ts'

const record = (...terrain) => ({ ...emptyRecord('dunes'), terrain })
const dunes = (change = s => s) => ({ ...placed(DUNES), settings: change(structuredClone(DUNES.defaults)) })
const sky = (change = s => s) => ({ ...placed(SKY), settings: change(structuredClone(SKY.defaults)) })

test('elements added to a new world are named', () => {
  assert.equal(roundName(emptyRecord('dunes'), record(dunes()), LIBRARY), 'Dunes added')
  assert.equal(roundName(emptyRecord('dunes'), record(dunes(), sky()), LIBRARY), 'Dunes and Sky added')
})

test('one setting changed is named by its title, without its unit', () => {
  const after = record(dunes(), sky(s => ({ ...s, light: { ...s.light, height: s.light.height === 45 ? 50 : 45 } })))
  assert.equal(roundName(record(dunes(), sky()), after, LIBRARY), 'Sky · Sun height')
})

test('several settings of one stage are named by the stage', () => {
  const after = record(dunes(s => ({ ...s, blobs: { ...s.blobs, count: s.blobs.count === 3 ? 4 : 3, apart: s.blobs.apart + 5 } })), sky())
  assert.equal(roundName(record(dunes(), sky()), after, LIBRARY), 'Dunes · Blobs')
})

test('a title two settings share is said with its stage', () => {
  const blobSeed = Object.keys(DUNES.defaults.blobs.seeds)[0]
  const after = record(dunes(s => ({ ...s, blobs: { ...s.blobs, seeds: { ...s.blobs.seeds, [blobSeed]: s.blobs.seeds[blobSeed] === 7 ? 8 : 7 } } })))
  assert.match(roundName(record(dunes()), after, LIBRARY), /^Dunes · Blobs, seed /)
})

test('changes in two elements, and one taken out, are each named', () => {
  const before = record(dunes(), sky())
  const after = record(dunes(s => ({ ...s, blobs: { ...s.blobs, count: s.blobs.count === 3 ? 4 : 3 }, dunes: { ...s.dunes, sharp: s.dunes.sharp === 0.5 ? 0.55 : 0.5 } })))
  assert.equal(roundName(before, after, LIBRARY), 'Dunes · Blobs, Dunes; Sky removed')
})

test('the second of two is named with its number, and a new order is said', () => {
  assert.equal(roundName(record(dunes()), record(dunes(), dunes()), LIBRARY), 'Dunes 2 added')
  assert.equal(roundName(record(dunes(), sky()), record(sky(), dunes()), LIBRARY), 'Terrain order')
})

test('a name never runs past what a round’s name may hold', () => {
  const long = Array.from({ length: 12 }, () => sky())
  const name = roundName(emptyRecord('dunes'), record(...long), LIBRARY)
  assert.ok(name.length <= ROUND_NAME_MOST, name)
  assert.ok(beforeOpening('x'.repeat(ROUND_NAME_MOST)).length <= ROUND_NAME_MOST)
  assert.equal(beforeOpening('First whole dunes'), 'Before opening “First whole dunes”')
})

test('lists read as a sentence does', () => {
  assert.equal(listed(['Dunes']), 'Dunes')
  assert.equal(listed(['Dunes', 'Sky', 'Grass']), 'Dunes, Sky and Grass')
})
