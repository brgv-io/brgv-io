import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldsOf, problems, withValues } from '@brgv/item'
import { TILE_SWATCHES } from '@brgv/thread'
import * as motifs from '../src/index.ts'

const tile = motifs.items.find(i => i.id === 'tile')
const sand = motifs.items.find(i => i.id === 'sand')

test('every item keeps the contract: required fields, unique ids, defaults that fit their controls', () => {
  assert.deepEqual(problems(motifs), [])
})

test('the package is organised by kind', () => {
  assert.equal(motifs.icon, 'box')
  assert.deepEqual(motifs.levels, ['kind'])
})

test('the tile is an element with its data, and controls for its measures and its one swatch', () => {
  assert.equal(tile.kind, 'element')
  assert.equal(tile.data, motifs.TILE)
  const fields = Object.fromEntries(fieldsOf(tile.controls).map(f => [f.path, f]))
  assert.deepEqual(Object.keys(fields), ['shape.cornerRadius', 'border.width', 'border.glow', 'size.z', 'swatch'])
  assert.deepEqual([fields['shape.cornerRadius'].default, fields['border.width'].default, fields['border.glow'].default, fields['size.z'].default], [1, 0.1, 0, 0.2])
  assert.deepEqual(fields.swatch.options, [...TILE_SWATCHES])
  assert.equal(fields.swatch.default, 'tile-black')
})

test('changing a control changes the tile, not the original', () => {
  const values = tile.controls.parse({ 'shape.cornerRadius': 2.5, swatch: 'tile-blue' })
  const changed = withValues(tile.data, values)
  assert.equal(changed.shape.cornerRadius, 2.5)
  assert.equal(changed.swatch, 'tile-blue')
  assert.equal(motifs.TILE.shape.cornerRadius, 1)
  assert.throws(() => tile.controls.parse({ swatch: 'blue' }), 'only a tile swatch, not any colour')
})

test('every element has docs: its controls as props, its data as the first example, the colour roles it names as tokens', async () => {
  const docs = await motifs.docs()
  assert.deepEqual(Object.keys(docs), motifs.items.map(i => i.id))
  const [part] = docs.tile.parts
  assert.deepEqual(part.props.map(p => p.name), ['shape.cornerRadius', 'border.width', 'border.glow', 'size.z', 'swatch'])
  assert.equal(part.props[0].default, '1')
  assert.equal(docs.tile.examples[0].label, 'Its data')
  assert.deepEqual(docs.tile.tokens, ['--tile-black'])
})

test('sand is an element of the world, the ground under the rest, with controls for its range, its dunes, its crests, its haze, its grain and its light', () => {
  assert.equal(sand.kind, 'element')
  assert.equal(sand.data, motifs.SAND_FIELD)
  const fields = Object.fromEntries(fieldsOf(sand.controls).map(f => [f.path, f]))
  assert.deepEqual(Object.keys(fields), ['range', 'dunes.height', 'dunes.length', 'crests.shape', 'crests.radius', 'crests.wander', 'surface', 'haze.height', 'grain.size', 'light.strength', 'light.swatch'])
  assert.deepEqual([fields.range.default, fields['dunes.height'].default, fields['dunes.length'].default, fields['haze.height'].default, fields['grain.size'].default, fields['light.strength'].default], [400, 14, 110, 2, 1, 1])
  assert.deepEqual(fields['light.swatch'].options, [...motifs.SAND_LIGHTS])
  assert.equal(fields['light.swatch'].default, 'blue')
  assert.equal(withValues(sand.data, sand.controls.parse({ range: 800 })).range, 800)
  assert.equal(motifs.SAND_FIELD.range, 400)
  assert.deepEqual([fields['crests.shape'].default, fields['crests.shape'].options], ['rows', ['rows', 'rings']])
})

test('the sand for a round platform has its first crest under the platform and a hollow in its middle', () => {
  const round = motifs.sandRound(30)
  assert.deepEqual(round.crests, { shape: 'rings', radius: 30, wander: 12 })
  assert.equal(round.dunes.length, 60)
  assert.equal(sand.controls.parse({ 'crests.shape': 'rings' })['crests.shape'], 'rings')
})

test('sand names only colour roles, and its docs list them as tokens', async () => {
  const docs = await motifs.docs()
  assert.deepEqual(docs.sand.tokens, ['--blue', '--line'])
  assert.equal(docs.sand.examples[0].label, 'Its data')
})
