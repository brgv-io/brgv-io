import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FLAT, landOf, steepness } from '../src/index.ts'
import { DUNES } from './library.ts'

const near = (a, b, by = 1e-9) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`)

test('the land before any element is level, at z 0', () => {
  assert.equal(FLAT.height(12, -40), 0)
  assert.deepEqual(FLAT.slope(12, -40), { x: 0, y: 0 })
  assert.equal(steepness(FLAT.slope(0, 0)), 0)
})

test('a land answers height and slope at a point, and a land made from heights works its slope out from them', () => {
  const tilted = landOf((x, y) => 3 + 0.5 * x - 0.25 * y)
  assert.equal(tilted.height(10, 4), 7)
  const slope = tilted.slope(10, 4)
  near(slope.x, 0.5)
  near(slope.y, -0.25)
  near(steepness({ x: 1, y: 0 }), 45)
  const bowl = landOf((x, y) => (x * x + y * y) / 100)
  near(bowl.slope(0, 0).x, 0)
  assert.ok(bowl.slope(20, 0).x > 0 && bowl.slope(-20, 0).x < 0, 'it rises away from the middle on both sides')
})

test('an element takes the land so far and hands it on, and the same settings always give the same land', () => {
  const base = landOf(() => 2)
  const [once, again] = [DUNES.make(DUNES.defaults, base), DUNES.make(DUNES.defaults, base)]
  for (const [x, y] of [[0, 0], [13, -7], [250, 90]]) {
    assert.equal(once.land.height(x, y), again.land.height(x, y))
    assert.ok(once.land.height(x, y) >= 2, 'it builds on the land it was given')
  }
  assert.deepEqual(once.part, again.part)
  assert.equal(DUNES.make(DUNES.defaults, base, 'blobs').land, base, 'part-made, at its first stage, it has not shaped the land yet')
})
