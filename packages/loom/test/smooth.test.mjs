import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eased, smoothed, windowBefore, windowed } from '../src/index.ts'

const STEPS = [{ long: 50, value: 0 }, { long: 100, value: 2 }, { long: 50, value: 0 }, { long: 100, value: -1 }, { long: 50, value: 0 }]
const sum = (rate, from, to, h = 0.01) => {
  let total = 0
  for (let s = from + h / 2; s < to; s += h) total += rate(s) * h
  return total
}

test('the window rises from 0 to 1 in a smooth S, half way at its centre', () => {
  assert.equal(windowBefore(-30, 60), 0)
  assert.equal(windowBefore(30, 60), 1)
  assert.equal(windowBefore(0, 60), 0.5)
  assert.ok(Math.abs(windowBefore(-10, 60) + windowBefore(10, 60) - 1) < 1e-12, 'symmetric')
  const values = Array.from({ length: 61 }, (_, i) => windowBefore(i - 30, 60))
  assert.ok(values.every((v, i) => i === 0 || v > values[i - 1]), 'always rising inside it')
})

test('smoothing keeps the total along the stretches', () => {
  const rate = smoothed(STEPS, 60)
  assert.ok(Math.abs(sum(rate, -100, 450) - (2 * 100 - 1 * 100)) < 1e-6, `${sum(rate, -100, 450)}`)
  const one = smoothed([{ long: 50, value: 0 }, { long: 100, value: 2 }, { long: 100, value: 0 }], 60)
  assert.ok(Math.abs(sum(one, 0, 250) - 200) < 1e-6, 'and within the stretches, once the window is inside them')
})

test('a step becomes a smooth S: the rate, its slope and its slope\'s slope are continuous', () => {
  const rate = smoothed(STEPS, 60)
  const h = 0.05
  let [slope, bend] = [0, 0]
  for (let s = 0; s <= 350; s += h) {
    const [a, b, c, d] = [rate(s - h), rate(s), rate(s + h), rate(s + 2 * h)]
    slope = Math.max(slope, Math.abs(c - b))
    bend = Math.max(bend, Math.abs((d - 2 * c + b) - (c - 2 * b + a)))
  }
  assert.ok(slope < 2 * (2 / 60) * h + 1e-9, `the rate moves at most ${slope} in ${h} m: no jump`)
  assert.ok(bend < 1e-5, `its slope changes evenly, with no corner: ${bend}`)
  assert.equal(rate(10), 0, 'flat before the window reaches the step')
  assert.equal(rate(100), 2, 'and holds where it is wider than the window')
  assert.equal(rate(50), 1, 'half way where the stretches meet')
})

test('with no width the values step; beyond the ends the end values carry on', () => {
  const rate = smoothed(STEPS, 0)
  assert.deepEqual([rate(-5), rate(49.9), rate(50), rate(260), rate(400)], [0, 0, 2, -1, 0])
  assert.equal(smoothed([{ long: 50, value: 3 }], 40)(-200), 3)
})

test('the windowed average of a rate is its value where it is steady, and weighs the middle most', () => {
  assert.ok(Math.abs(windowed(() => 4, 10, 80) - 4) < 1e-12)
  const ramp = s => s
  assert.ok(Math.abs(windowed(ramp, 0, 100) - 50) < 1e-9, 'a straight ramp averages to its middle')
  assert.ok(windowed(s => (s < 10 ? 1 : 0), 0, 100) < 0.01, 'the ends weigh little')
})

test('easing each joint over its own window keeps the total and holds each value between its windows', () => {
  const rate = eased(STEPS, [0, 20, 60, 40, 10])
  assert.ok(Math.abs(sum(rate, -100, 450) - (2 * 100 - 1 * 100)) < 1e-6, `${sum(rate, -100, 450)}`)
  assert.deepEqual([rate(39.9), rate(60.1), rate(119.9), rate(249.9)], [0, 2, 2, -1])
  assert.equal(rate(50), 1, 'half way where the stretches meet')
  assert.ok(rate(40.5) > 0 && rate(120.5) < 2, 'each change starts half its own window before its joint')
  assert.deepEqual([rate(-50), rate(500)], [0, 0], 'the end values carry on')
})

test('closed, the joint where the last stretch meets the first is eased too, and the rate wraps round', () => {
  const loop = [{ long: 100, value: 0 }, { long: 200, value: 1 }, { long: 100, value: 0 }, { long: 200, value: 1 }]
  const rate = eased(loop, [50, 50, 50, 50], true)
  const length = 600
  assert.ok(Math.abs(sum(rate, 0, length) - 400) < 1e-6, 'the total is kept')
  assert.ok(Math.abs(rate(0) - rate(length)) < 1e-12 && Math.abs(rate(0) - 0.5) < 1e-12, 'half way through the joint at the seam')
  const h = 0.01
  assert.ok(Math.abs((rate(h) - rate(0)) - (rate(length) - rate(length - h))) < 1e-9, 'its slope carries on across the seam')
  const lastIntoFirst = eased([{ long: 100, value: 2 }, { long: 100, value: 0 }], [40, 0], true)
  assert.ok(lastIntoFirst(10) > 0 && lastIntoFirst(10) < 2 && lastIntoFirst(190) > 0, 'a value eases out across the seam on both sides')
  assert.ok(Math.abs(sum(lastIntoFirst, 0, 200) - 200) < 1e-6)
})
