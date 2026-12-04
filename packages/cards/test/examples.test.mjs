import { test } from 'node:test'
import assert from 'node:assert/strict'
import { roughness } from '@brgv/loom'
import { EXAMPLES, MAX_BEND_CHANGE_RULE, MAX_LEAN_CHANGE_RULE, MAX_LEAN_RULE, bankOf, build, cameraFor, pathOf, turnOf, windowsOf } from '../src/index.ts'

const DEGREE = Math.PI / 180
const heading = f => Math.atan2(f.forward.y, f.forward.x)
const turnsOf = card => card.runs.reduce((sum, run) => sum + run.turn, 0)

const PASSING = ['testS', 'longSweep', 'hairpin', 'chicane', 'oval', 'narrow', 'wide', 'grownToFit']

test('every passing example passes every rule and is drawn', () => {
  for (const key of PASSING) {
    const built = build(EXAMPLES[key])
    assert.deepEqual(built.problems, [], key)
    assert.ok(built.ribbon, key)
  }
})

test('the refused examples are refused with the expected sentence alone', () => {
  assert.deepEqual(build(EXAMPLES.noRoom).problems, ['Run 3 is 10 m; going from a left turn to a right turn needs at least 50 m between them.'])
  assert.equal(build(EXAMPLES.noRoom).ribbon, null)
})

test('a turn too tight for its width grows the whole path, keeping its shape, by the least that fits', () => {
  assert.deepEqual(build(EXAMPLES.grownToFit).laid.runs.map(r => r.long), [100, 190, 100])
  // Möbius circle: 500 m fits three lanes; four need an 80 m radius, 503 m round, so 510 m; five, 630 m.
  assert.deepEqual(build(EXAMPLES.mobiusCircle).laid.runs, EXAMPLES.mobiusCircle.runs)
  for (const [lanes, long] of [[1, 500], [3, 500], [4, 510], [5, 630]]) {
    const built = build({ ...EXAMPLES.mobiusCircle, lanes })
    assert.deepEqual(built.problems, [], `${lanes} lanes`)
    assert.ok(built.ribbon, `${lanes} lanes`)
    assert.deepEqual(built.laid.runs, [{ long, turn: 360 }], `${lanes} lanes`)
  }
  // Every example still passes, or is refused for another rule, at every lane count.
  for (const key of PASSING) for (const lanes of [1, 2, 3, 4, 5]) assert.deepEqual(build({ ...EXAMPLES[key], lanes }).problems, [], `${key} at ${lanes} lanes`)
})

test('every example keeps its turns whole with per-joint windows', () => {
  for (const key of PASSING.filter(k => !EXAMPLES[k].closed)) {
    const p = pathOf(EXAMPLES[key])
    const total = turnsOf(EXAMPLES[key]) * DEGREE
    const off = heading(p.end) - total
    assert.ok(Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < 1e-9, `${key} ends heading ${heading(p.end) / DEGREE}°`)
    let turned = 0
    for (let s = 0.005; s < p.length; s += 0.01) turned += p.turnAt(s) * 0.01
    assert.ok(Math.abs(turned - total) < 1e-6, `${key} turns ${turned / DEGREE}° in all`)
  }
})

test('the hairpin is just wider than the tightest bend, and the chicane’s straight is the least that lets it ease', () => {
  const radius = EXAMPLES.hairpin.runs[1].long / Math.PI
  assert.ok(radius > 60 && radius < 61, `${radius} m`)
  const shorter = structuredClone(EXAMPLES.hairpin)
  shorter.runs[1].long -= 10
  assert.deepEqual(build(shorter).problems, [])
  // One tile shorter is too tight, so the whole hairpin grows just enough, each run rounded up to whole tiles.
  assert.deepEqual(build(shorter).laid.runs.map(r => r.long), [70, 190, 70])
  const chicane = structuredClone(EXAMPLES.chicane)
  chicane.runs[2].long -= 10
  assert.deepEqual(build(chicane).problems, ['Run 3 is 40 m; going from a left turn to a right turn needs at least 50 m between them.'])
})

test('the long sweep leans a little, the narrow path a lot, and no example more than 45°', () => {
  const most = card => {
    const [bank, p] = [bankOf(card), pathOf(card)]
    let largest = 0
    for (let s = 0; s <= p.length; s += 0.5) largest = Math.max(largest, Math.abs(bank(s)))
    return largest / DEGREE
  }
  assert.ok(most(EXAMPLES.longSweep) < 5, `the sweep leans ${most(EXAMPLES.longSweep)}°`)
  assert.ok(most(EXAMPLES.narrow) > 30, `the narrow path leans ${most(EXAMPLES.narrow)}°`)
  for (const key of PASSING) assert.ok(most(EXAMPLES[key]) <= MAX_LEAN_RULE / DEGREE + 1e-9, key)
})

test('the camera follows the width: close on the narrow path, far on the wide one', () => {
  assert.deepEqual(build(EXAMPLES.narrow).ride, cameraFor(10))
  assert.deepEqual(build(EXAMPLES.wide).ride, cameraFor(50))
})

test('the oval loop closes and wraps smoothly: no step or corner where its end meets its start', () => {
  const card = EXAMPLES.oval
  const p = pathOf(card)
  assert.equal(p.closed, true)
  assert.equal(windowsOf(card)[0], windowsOf(card)[1], 'the joint where the end meets the start is eased like the others')
  const [start, end] = [p.frameAt(0), p.end]
  assert.ok(Math.hypot(end.at.x - start.at.x, end.at.y - start.at.y) < 0.01, 'it meets its start')
  for (const [name, rate] of [['bend', turnOf(card)], ['lean', bankOf(card)]]) {
    const at = s => rate(((s % p.length) + p.length) % p.length)
    const h = 0.25
    const [before, after] = [(at(0) - at(-h)) / h, (at(h) - at(0)) / h]
    const [beforeMid, afterMid] = [(at(300) - at(300 - h)) / h, (at(300 + h) - at(300)) / h]
    assert.ok(Math.abs(at(0) - at(p.length)) < 1e-12, `the ${name} wraps to the same value`)
    assert.ok(Math.abs(after - before) <= Math.abs(afterMid - beforeMid) + 1e-9, `the ${name} changes as smoothly across the seam as at its twin joint half way round`)
    assert.ok(Math.abs(at(0) - at(300)) < 1e-12, `and is the same there: ${at(0) / DEGREE}`)
  }
  let turned = 0
  for (let s = 0.005; s < p.length; s += 0.01) turned += p.turnAt(s) * 0.01
  assert.ok(Math.abs(turned - 2 * Math.PI) < 1e-6, `it turns one whole turn: ${turned / DEGREE}°`)
  assert.deepEqual(roughness(p, bankOf(card), { bend: MAX_BEND_CHANGE_RULE, lean: MAX_LEAN_CHANGE_RULE }), [], 'the smoothness rule passes across the seam too')
  const { ribbon } = build(card)
  assert.equal(ribbon.closed, true)
})
