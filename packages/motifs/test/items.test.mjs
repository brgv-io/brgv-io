import { test } from 'node:test'
import assert from 'node:assert/strict'
import { colours, fieldsOf, problems, withValues } from '@brgv/thread'
import * as motifs from '../src/index.ts'

const tile = motifs.items.find(i => i.id === 'tile')

test('every item keeps the contract: required fields, unique ids, defaults that fit their controls', () => {
  assert.deepEqual(problems(motifs), [])
})

test('the package is organised by kind', () => {
  assert.equal(motifs.icon, 'box')
  assert.deepEqual(motifs.levels, ['kind'])
})

test('the tile is an element with its data, and controls for its measures and colour roles', () => {
  assert.equal(tile.kind, 'element')
  assert.equal(tile.data, motifs.TILE)
  const fields = Object.fromEntries(fieldsOf(tile.controls).map(f => [f.path, f]))
  assert.deepEqual(Object.keys(fields), ['shape.cornerRadius', 'border.width', 'size.z', 'surface.colour', 'border.colour'])
  assert.deepEqual([fields['shape.cornerRadius'].default, fields['border.width'].default, fields['size.z'].default], [1, 0.1, 0.2])
  for (const path of ['surface.colour', 'border.colour']) assert.deepEqual(fields[path].options, Object.keys(colours))
})

test('changing a control changes the tile, not the original', () => {
  const values = tile.controls.parse({ 'shape.cornerRadius': 2.5, 'surface.colour': 'blue' })
  const changed = withValues(tile.data, values)
  assert.equal(changed.shape.cornerRadius, 2.5)
  assert.equal(changed.surface.colour, 'blue')
  assert.equal(motifs.TILE.shape.cornerRadius, 1)
  assert.throws(() => tile.controls.parse({ 'surface.colour': 'not-a-role' }))
})

test('every element has docs: its controls as props, its data as the first example, the colour roles it names as tokens', async () => {
  const docs = await motifs.docs()
  assert.deepEqual(Object.keys(docs), motifs.items.map(i => i.id))
  const [part] = docs.tile.parts
  assert.deepEqual(part.props.map(p => p.name), ['shape.cornerRadius', 'border.width', 'size.z', 'surface.colour', 'border.colour'])
  assert.equal(part.props[0].default, '1')
  assert.equal(docs.tile.examples[0].label, 'Its data')
  assert.deepEqual(docs.tile.tokens, ['--tile-edge', '--tile-surface'])
})
