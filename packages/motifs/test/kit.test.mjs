// The kit (W-036, W-037): it starts at one tile, whose size is fixed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { describe } from '@brgv/loom'
import { oneSentence } from '@brgv/item'
import { HEIGHT_STEP, KIT, KIT_TILE, UNIT } from '../src/index.ts'

test('one unit is one metre, and heights go up in steps of 0.2', () => {
  assert.equal(UNIT, 1)
  assert.equal(HEIGHT_STEP, 0.2)
  assert.equal(Math.round(UNIT / HEIGHT_STEP), 5)
})

test('the tile is one unit wide, one unit long and 0.2 units high', () => {
  assert.deepEqual(KIT_TILE.size, { x: 1, y: 1, z: 0.2 })
  assert.equal(describe(KIT_TILE), '1 × 1 × 0.2 m, corner radius 0.1 m, matte, border 0.01 m')
})

test('the kit holds the tile, and each of its elements says who it is', () => {
  assert.deepEqual(KIT.map(each => each.id), ['tile'])
  assert.equal(new Set(KIT.map(each => each.id)).size, KIT.length)
  for (const each of KIT) {
    assert.match(each.id, /^[a-z0-9]+(-[a-z0-9]+)*$/)
    assert.ok(each.name)
    assert.ok(oneSentence(each.says), `${each.name} says what it is in one sentence`)
  }
})
