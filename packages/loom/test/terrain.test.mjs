import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TERRAIN, blobPath, blobRadius, crestHeight, fieldAt, fieldOf, planOf, seeded, steepestClimb, tighterThan, tightestBend } from '../src/index.ts'

const blob = { seed: 1, lobes: 3, depth: 0.25 }
const crest = { rise: 6, waves: 2, seed: 1 }
const level = { rise: 0, waves: 2, seed: 1 }
const turns = Array.from({ length: 360 }, (_, i) => i / 360)

test('the same seed is the same run of numbers, and another seed another', () => {
  const [a, b, c] = [seeded(7), seeded(7), seeded(8)]
  const run = r => Array.from({ length: 5 }, () => r())
  const first = run(a)
  assert.deepEqual(first, run(b))
  assert.notDeepEqual(first, run(c))
  assert.ok(first.every(v => v >= 0 && v < 1))
})

test('a blob with no depth is a circle; with depth it stays within its depth of one, and never reaches its middle', () => {
  const circle = blobRadius({ ...blob, depth: 0 })
  assert.ok(turns.every(t => circle(t) === 1))
  const r = turns.map(blobRadius(blob))
  assert.ok(Math.max(...r) <= 1.25 + 1e-9 && Math.min(...r) >= 0.75 - 1e-9 && Math.max(...r) - Math.min(...r) > 0.2)
  const deep = turns.map(blobRadius({ ...blob, depth: 5 }))
  assert.ok(Math.min(...deep) >= 1 - TERRAIN.deepest - 1e-9)
  assert.notDeepEqual(r, turns.map(blobRadius({ ...blob, seed: 2 })))
})

test('a crest goes from its lowest, 0, to its rise, and a crest with no rise is level', () => {
  const h = turns.map(crestHeight(crest))
  assert.ok(Math.abs(Math.min(...h)) < 1e-3 && Math.abs(Math.max(...h) - 6) < 1e-3)
  assert.ok(turns.every(t => crestHeight(level)(t) === 0))
})

test('a blob\'s path is closed, exactly as long as asked with its rises, counter-clockwise, its left toward the middle', () => {
  const p = blobPath(blob, crest, 400)
  assert.equal(p.length, 400)
  assert.ok(p.closed)
  let [long, prev, low, high, turned] = [0, p.frameAt(0).at, Infinity, -Infinity, 0]
  for (let s = 0.25; s <= 400; s += 0.25) {
    const { at } = p.frameAt(s)
    long += Math.hypot(at.x - prev.x, at.y - prev.y, at.z - prev.z)
    prev = at
    ;[low, high] = [Math.min(low, at.z), Math.max(high, at.z)]
    turned += p.turnAt(s) * 0.25
  }
  assert.ok(Math.abs(long - 400) < 0.01, `${long} m`)
  assert.ok(Math.abs(low) < 0.01 && Math.abs(high - 6) < 0.01)
  assert.ok(Math.abs(turned - 2 * Math.PI) < 0.02, `it turns once round: ${turned}`)
  for (const s of [0, 100, 250]) {
    const f = p.frameAt(s)
    assert.ok(-(f.at.x * f.left.x + f.at.y * f.left.y) > 0)
    assert.ok(Math.abs(Math.hypot(f.forward.x, f.forward.y, f.forward.z) - 1) < 1e-9 && f.up.z > 0.9)
    assert.ok(Math.abs(f.forward.x * f.up.x + f.forward.y * f.up.y + f.forward.z * f.up.z) < 1e-9)
  }
  const wrapped = [p.frameAt(0).at, p.frameAt(400).at]
  assert.deepEqual(wrapped[0], wrapped[1])
})

test('a circle bends at its radius everywhere; a deep blob bends tighter, and says where', () => {
  const circle = blobPath({ ...blob, depth: 0 }, level, 400)
  assert.ok(Math.abs(tightestBend(circle).radius - 400 / (2 * Math.PI)) < 0.5)
  assert.deepEqual(tighterThan(circle, 20), [])
  const deep = blobPath({ seed: 1, lobes: 6, depth: 0.5 }, level, 400)
  assert.ok(tightestBend(deep).radius < 20)
  const tight = tighterThan(deep, 20)
  assert.ok(tight.length > 0 && tight.every(t => t.to >= t.from && Math.abs(deep.turnAt(t.from)) > 1 / 20))
})

test('the field a path gives the sand is 0 on the path, grows with the distance from it, and carries its height', () => {
  const p = blobPath(blob, crest, 400)
  const field = fieldOf(p, 400, 96)
  for (const s of [0, 60, 130, 290]) {
    const f = p.frameAt(s)
    const on = fieldAt(field, f.at.x, f.at.y)
    assert.ok(Math.abs(on.out) < 0.3 && Math.abs(on.lift - f.at.z) < 0.3, `${on.out}, ${on.lift} for ${f.at.z}`)
    const inside = fieldAt(field, f.at.x + f.left.x * 15, f.at.y + f.left.y * 15)
    const outside = fieldAt(field, f.at.x - f.left.x * 15, f.at.y - f.left.y * 15)
    assert.ok(Math.abs(inside.out - 15) < 1 && Math.abs(outside.out + 15) < 1, `${inside.out}, ${outside.out}`)
  }
  assert.equal(planOf(p).length, 400)
})

test('a steep path is measured by its line on the ground, and a tight stretch over the start is one stretch', () => {
  const steep = blobPath({ seed: 1, lobes: 3, depth: 0.25 }, { rise: 30, waves: 8, seed: 1 }, 400)
  assert.ok(steepestClimb(steep) > (30 * Math.PI) / 180)
  assert.ok(tightestBend(steep).radius < 5)
  assert.ok(steepestClimb(blobPath({ seed: 1, lobes: 3, depth: 0.25 }, { rise: 6, waves: 2, seed: 1 }, 400)) < (10 * Math.PI) / 180)
  const lobed = blobPath({ seed: 1, lobes: 6, depth: 0.6 }, { rise: 0, waves: 2, seed: 1 }, 400)
  const tight = tighterThan(lobed, 20)
  assert.ok(tight.every((t, i) => i === 0 || t.from > tight[i - 1].to + 1))
  assert.ok(!(tight[0].from === 0 && tight[tight.length - 1].to >= 399))
})

test('the height the sand is given does not jump inside the blob', () => {
  const path = blobPath({ seed: 1, lobes: 3, depth: 0.25 }, { rise: 30, waves: 2, seed: 1 }, 400)
  const field = fieldOf(path, 200)
  let most = 0
  for (let j = 0; j < field.cells; j++) for (let i = 1; i < field.cells; i++) most = Math.max(most, Math.abs(field.data[2 * (j * field.cells + i) + 1] - field.data[2 * (j * field.cells + i - 1) + 1]))
  assert.ok(most < 8, `jumps ${most}`)
})
