import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eased, path, roughness } from '@brgv/loom'
import { TILE_SIZE } from '@brgv/motifs'
import { LEAN_K, LEAN_LEAD, MAX_BEND_CHANGE_RULE, MAX_LEAN_CHANGE_RULE, MAX_LEAN_RULE, RULES, SHORTEST_EASE, TEST_S, bankOf, build, cameraFor, refusals, easeFor, leanFor, tightestFor, widthOf, windowsOf } from '../src/index.ts'

const DEGREE = Math.PI / 180
const near = (a, b, within = 1e-9) => Math.abs(a - b) <= within
const card = (lanes, ...legs) => ({ kind: 'runs', lanes, runs: legs.map(([long, turn]) => ({ long, turn })) })

test('every rule has a name, a group, a one-line says, and each of its numbers a unit', () => {
  for (const [key, rule] of Object.entries(RULES)) {
    assert.ok(rule.name && rule.says && !rule.says.includes('\n'), key)
    assert.ok(['Worked out', 'Enforced'].includes(rule.group), key)
    for (const measure of Object.values(rule.values)) assert.ok(Number.isFinite(measure.value) && measure.unit, key)
    assert.ok(Object.keys(rule.values).length > 0 || rule.uses?.length, `${key} has a number or uses another rule's`)
  }
})

test('the proposed numbers', () => {
  assert.equal(RULES.grid.values.tile.value, TILE_SIZE)
  assert.ok(near(MAX_BEND_CHANGE_RULE / DEGREE, 0.036))
  assert.equal(SHORTEST_EASE, 20)
  assert.ok(near(MAX_LEAN_RULE / DEGREE, 45))
  assert.equal(LEAN_LEAD, 2)
  assert.ok(near(MAX_LEAN_CHANGE_RULE / DEGREE, 1))
  assert.ok(near(LEAN_K, 64 * Math.tan(20 * DEGREE)) && near(LEAN_K, 23.29, 0.01), `K is ${LEAN_K} m`)
  assert.equal(RULES.clearance.values.gap.value, 2)
  assert.equal(tightestFor(30), 60)
})

test('fit the grid: a path is as wide as its lanes, each a tile', () => {
  assert.deepEqual([1, 3, 5].map(widthOf), [10, 30, 50])
  assert.equal(build(card(5, [100, 0])).ribbon.width, 50)
})

test('smooth bends: the window is worked out from the size of the change, W = 2Δ / limit, and no less than 20 m', () => {
  const perMetre = degrees => degrees * DEGREE
  assert.ok(near(easeFor(perMetre(0.9)), 50), 'the test S’s 90° over 100 m: 50 m')
  assert.ok(near(easeFor(perMetre(1.8)), 100), 'twice the change, twice the window')
  assert.ok(near(easeFor(-perMetre(0.9)), 50), 'either way')
  assert.equal(easeFor(perMetre(0.2)), 20, 'a small change takes the shortest ease')
  assert.equal(easeFor(0), 0, 'no change needs no window')
  // The steepest change of an eased step of size Δ over W is 2Δ / W: here exactly the limit.
  const step = perMetre(0.9)
  const rate = eased([{ long: 100, value: 0 }, { long: 100, value: step }], [0, easeFor(step)])
  let steepest = 0
  for (let s = 50; s < 150; s += 0.01) steepest = Math.max(steepest, (rate(s + 0.01) - rate(s)) / 0.01)
  assert.ok(near(steepest, MAX_BEND_CHANGE_RULE, MAX_BEND_CHANGE_RULE * 1e-4), `${steepest / DEGREE}°/m per metre`)
})

test('the tighter the bend, the more it leans: tan(lean) = K × rate, up to 45°, into the turn', () => {
  assert.ok(near(leanFor(1 / 64) / DEGREE, 20, 1e-9), 'a 64 m radius leans 20°')
  assert.ok(near(leanFor(1 / 60) / DEGREE, 21.2, 0.05), 'a 60 m radius about 21°')
  assert.ok(near(leanFor(1 / 300) / DEGREE, 4.4, 0.05), 'a 300 m radius about 4°')
  assert.ok(near(leanFor(1 / LEAN_K) / DEGREE, 45), `a ${LEAN_K.toFixed(1)} m radius leans 45°`)
  assert.equal(leanFor(1 / 10), MAX_LEAN_RULE, 'and no tighter bend leans further')
  assert.ok(leanFor(1 / 64) > 0 && leanFor(-1 / 64) < 0, 'a left turn lowers the left side (+), a right turn the right')
  assert.equal(leanFor(0), 0)
  assert.ok(near(bankOf(card(1, [100, 300]))(50), MAX_LEAN_RULE), 'a run that bends tighter than K leans the most, 45°')
})

test('the lean leads: it eases over twice each joint’s bend window', () => {
  const bank = bankOf(TEST_S)
  // The first joint is at 50 m with a 50 m bend window, so the lean's window runs from 0 m to 100 m.
  assert.equal(bank(0), 0)
  assert.ok(bank(1) > 0, 'it starts straight away, 25 m before the bend does')
  const leanAt = rate => Math.atan(LEAN_K * rate)
  assert.ok(near(bank(50), leanAt((Math.PI / 2 / 100) / 2), 1e-12), 'half the rate where the runs meet')
  assert.ok(near(bank(100), leanAt(Math.PI / 2 / 100), 1e-12), 'the full lean only at 100 m, the end of its window')
})

test('one camera, sized from the width', () => {
  assert.deepEqual(cameraFor(30), { behind: 30, height: 12, ahead: 39, lean: 0.6, glide: 0.2, scroll: 10 })
  assert.deepEqual(cameraFor(10), { behind: 10, height: 4, ahead: 13, lean: 0.6, glide: 0.2, scroll: 10 })
  assert.deepEqual(cameraFor(50), { behind: 50, height: 20, ahead: 65, lean: 0.6, glide: 0.2, scroll: 10 })
  assert.deepEqual(build(card(1, [50, 0])).ride, cameraFor(10))
})

test('enforced, whole tiles: a run of 45 m or 0 m is refused', () => {
  assert.deepEqual(build(card(3, [50, 0], [45, 10])).problems, ['Run 2 is 45 m; runs are whole tiles, so it must be a multiple of 10 m, such as 40 m or 50 m.'])
  assert.deepEqual(build(card(3, [0, 0], [50, 0])).problems, ['Run 1 is 0 m; a run is at least one tile, 10 m.'])
})

test('worked out, tightest bend: the radius is at least twice the width, the whole path growing until it is', () => {
  const laid = c => build(c).laid.runs.map(r => r.long)
  assert.deepEqual(build(card(3, [60, 0], [180, 180], [60, 0])).problems, [])
  assert.deepEqual(laid(card(3, [60, 0], [180, 180], [60, 0])), [70, 190, 70])
  assert.deepEqual(laid(card(3, [60, 0], [190, 180], [60, 0])), [60, 190, 60])
  assert.deepEqual(laid(card(4, [100, 0], [130, 90], [100, 0])), [100, 130, 100])
  assert.deepEqual(laid(card(4, [100, 0], [120, 90], [100, 0])), [110, 130, 110])
  // A loop keeps its exact shape to close: rounded one by one, 10:12 tiles would become 21:26, so it grows in steps of
  // 2 tiles, by 2.5, the least step over the 2.09 it needs.
  assert.deepEqual(laid({ ...card(4, [100, 0], [120, 180], [100, 0], [120, 180]), closed: true }), [250, 300, 250, 300])
  // Asked directly, the rule still says why a run is too tight.
  assert.deepEqual(refusals(card(4, [100, 0], [120, 90], [100, 0])), ['Run 2 turns 90° in 120 m, a 76.4 m radius; a 40 m wide path bends no tighter than an 80 m radius, so this turn needs at least 130 m.'])
})

test('enforced, room to ease: a run holds half the window at each end', () => {
  assert.deepEqual(build(card(3, [50, 0], [50, 45], [20, 0], [50, -45], [50, 0])).problems, ['Run 3 is 20 m; going from a left turn to a right turn needs at least 50 m between them.'])
  assert.deepEqual(build(card(3, [50, 0], [50, 45], [20, 0], [50, 45], [50, 0])).problems, ['Run 3 is 20 m; going from a left turn to another left turn needs at least 50 m between them.'])
  assert.deepEqual(build(card(3, [10, 0], [100, 90], [10, 0])).problems, [
    'Run 1 is 10 m; easing into the left turn after it needs at least 30 m.',
    'Run 3 is 10 m; easing out of the left turn before it needs at least 30 m.',
  ])
  assert.deepEqual(build(card(3, [50, 0], [30, 20], [50, 0])).problems, ['Run 2 is 30 m; easing into and out of its 20° left turn needs at least 40 m.'])
  assert.deepEqual(build(card(3, [50, 0], [40, 20], [50, 0])).problems, [])
  // A straight between two turns needs the sum of half their windows, which is exactly the test S's 50 m.
  assert.ok(near(windowsOf(TEST_S)[2] / 2 + windowsOf(TEST_S)[3] / 2, 50, 1e-9))
})

test('enforced, smoothness: a rate that changes too fast or starts at once is named by distance', () => {
  const stepped = roughness(path({ length: 200, closed: false, turn: eased([{ long: 100, value: 0 }, { long: 100, value: 0.9 * DEGREE }], [0, 0]) }), undefined, { bend: MAX_BEND_CHANGE_RULE, lean: MAX_LEAN_CHANGE_RULE })
  assert.deepEqual(stepped, ['At 100 m the bend changes too fast: by 3.6°/m per metre; at most 0.036°/m per metre.'])
  const leant = s => (s < 100 ? 0 : Math.min(s - 100, 30) * 1.5 * DEGREE)
  assert.match(roughness(path({ length: 200, closed: false }), leant, { bend: MAX_BEND_CHANGE_RULE, lean: MAX_LEAN_CHANGE_RULE })[0], /^At 1[0-3]\d m the lean changes too fast: by 1\.5° per metre; at most 1° per metre\.$/)
})

test('enforced, clearance: no two parts come within the width and 2 m', () => {
  assert.deepEqual(build(card(3, [100, 0], [290, 270], [200, 0])).problems, ['At 38 m the path crosses itself at 452 m; a 30 m wide surface needs 32 m between its parts.'])
})

test('enforced, loops: a closed path meets its start, and its turns add up to whole turns', () => {
  const loop = (...legs) => ({ ...card(3, ...legs), closed: true })
  assert.deepEqual(build(loop([100, 0], [200, 180], [100, 0], [200, 90])).problems, ['The path is closed, but its turns add up to 270°; a loop’s turns must add up to whole turns of 360°.'])
  assert.equal(build(loop([100, 0], [200, 180], [50, 0], [200, 180])).problems[0], 'The path is closed, but its end is 50 m from its start.')
  assert.deepEqual(build(loop([100, 0], [200, 180], [100, 0], [200, 180])).problems, [])
})
