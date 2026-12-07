import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SAND, SAND_STAND, SAND_TILT, SAND_VIEW, describeSand, sandHeight, sandView } from '../src/index.ts'

const sand = { id: 'sand', name: 'Sand', says: 'Sand.', range: 400, dunes: { height: 14, length: 110 }, grain: { size: 1 }, haze: { height: 2 }, light: { swatch: 'blue', strength: 1 }, body: 'line' }
const places = Array.from({ length: 41 }, (_, i) => -200 + i * 10)

test('the sand is never under z 0 nor over its dunes\' height', () => {
  for (const x of places) for (const y of places) {
    const h = sandHeight(sand, x, y)
    assert.ok(h >= 0 && h <= sand.dunes.height, `${h} at ${x}, ${y}`)
  }
})

test('the dunes rise most of their height in the middle, and are flat at the edge and past it', () => {
  const middle = places.filter(x => Math.abs(x) <= 100).map(x => sandHeight(sand, x, 0))
  assert.ok(Math.max(...middle) - Math.min(...middle) > sand.dunes.height * 0.6)
  for (const turn of [0, 1, 2, 3, 4, 5]) assert.equal(sandHeight(sand, 200 * Math.cos(turn), 200 * Math.sin(turn)), 0)
  assert.equal(sandHeight(sand, 300, 300), 0)
})

test('the dunes keep their full height up to where the edge starts to flatten them', () => {
  const inside = (SAND.edge * sand.range) / 2
  const flat = { ...sand, dunes: { height: 0, length: 110 } }
  assert.equal(sandHeight(flat, 10, 10), 0)
  const heights = places.filter(x => Math.abs(x) < inside).map(x => sandHeight(sand, x, 20))
  assert.ok(Math.max(...heights) > sand.dunes.height * 0.8)
})

test('a longer dune length sets the crests further apart', () => {
  const crests = length => {
    const s = { ...sand, range: 4000, dunes: { height: 14, length } }
    const h = Array.from({ length: 1000 }, (_, i) => sandHeight(s, i - 500, 0))
    return h.filter((v, i) => i > 0 && i < h.length - 1 && v > h[i - 1] && v >= h[i + 1]).length
  }
  assert.ok(crests(50) > crests(200))
})

test('the camera circles the middle at a share of the range, looks at it, and never goes under the sand', () => {
  const view = sandView(sand, SAND_VIEW)
  assert.deepEqual(view.at, { x: 0, y: 0, z: 7 })
  const away = Math.hypot(view.from.x, view.from.y)
  assert.ok(Math.abs(away - sand.range * SAND_STAND.away * Math.cos(SAND_VIEW.tilt)) < 1e-9)
  for (let turn = 0; turn < 7; turn += 0.1) {
    const { from } = sandView(sand, { turn, tilt: 0 })
    assert.ok(from.z >= sandHeight(sand, from.x, from.y) + SAND_STAND.clear - 1e-9)
  }
  const over = sandView(sand, { turn: 0, tilt: 9 })
  assert.ok(Math.abs(Math.atan2(over.from.z, Math.hypot(over.from.x, over.from.y)) - SAND_TILT.most) < 1e-9)
})

test('sand is described in one line', () => {
  assert.equal(describeSand(sand), '400 m across, dunes 14 m high and 110 m apart, grains blown 2 m up, lit blue')
})
