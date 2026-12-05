import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ACTIVE, activeTargets, easeToward, intensity, tilesApart } from '../src/index.ts'

const near = (a, b, e = 1e-6) => Math.abs(a - b) < e

test('intensity is 1 on the active tile and falls off smoothly, still above 0 at the range\'s edge, 0 past it', () => {
  assert.deepEqual([0, 1, 2, 3].map(d => +intensity(d, 2).toFixed(2)), [1, 0.75, 0.25, 0])
  assert.equal(intensity(0, 0), 1)
  assert.equal(intensity(1, 0), 0)
  for (let r = 1; r <= 6; r++) for (let d = 1; d <= r; d++) assert.ok(intensity(d, r) < intensity(d - 1, r) && intensity(d, r) > 0, `range ${r}, ${d} apart`)
})

test('on a ring the range wraps round; on an open path it stops at the ends', () => {
  assert.equal(tilesApart(0, 19, 20, true), 1)
  assert.equal(tilesApart(0, 19, 20, false), 19)
  const ring = activeTargets(20, true, { tile: 0, range: 2, height: 1, swatch: 'tile-blue' })
  assert.deepEqual([...ring.chosen].map((c, k) => (c ? k : -1)).filter(k => k >= 0), [0, 1, 2, 18, 19])
  assert.ok(near(ring.lift[19], ring.lift[1]) && near(ring.lift[18], ring.lift[2]), 'the hill is even either side')
  const open = activeTargets(20, false, { tile: 0, range: 2, height: 1, swatch: 'tile-blue' })
  assert.deepEqual([...open.chosen].map((c, k) => (c ? k : -1)).filter(k => k >= 0), [0, 1, 2])
})

test('every tile in the range takes the active look in full; only the height varies; nothing is active without a state', () => {
  const t = activeTargets(20, true, { tile: 7, range: 3, height: 1, swatch: 'tile-blue' })
  for (let k = 4; k <= 10; k++) assert.equal(t.chosen[k], 1)
  assert.equal(Math.max(...t.lift), t.lift[7])
  const none = activeTargets(20, true, null)
  assert.ok(none.lift.every(v => v === 0) && none.chosen.every(v => v === 0))
})

test('easing gets 95% of the way in the settle time', () => {
  assert.ok(near(easeToward(0, 1, ACTIVE.settle), 0.95, 1e-9))
  assert.equal(easeToward(0.3, 0.3, 0.1), 0.3)
})

test('the active state shows as the focus comes to the active tile and is gone by the reach: rising toward it, resting away', async () => {
  const { presence } = await import('../src/index.ts')
  assert.equal(presence(0), 1)
  assert.equal(presence(ACTIVE.reach), 0)
  assert.equal(presence(-ACTIVE.reach * 2), 0)
  assert.equal(presence(ACTIVE.reach / 2), 0.5)
  for (let d = 1; d <= ACTIVE.reach; d++) assert.ok(presence(d) < presence(d - 1), `falls steadily: ${d} m`)
  assert.equal(presence(-10), presence(10), 'the same coming and going')
})
