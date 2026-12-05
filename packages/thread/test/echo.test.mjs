import { test } from 'node:test'
import assert from 'node:assert/strict'
import { easing, follow, strength, trail } from '../src/lib/echo.ts'

// The echoes' motion (`src/lib/echo.ts`): they trail the shape while it travels and close up into it, with nothing
// overshooting and nothing left over, whatever the journey.
const EASE = 'cubic-bezier(.22,1,.36,1)'
const STEP = 7
const journeys = [
  { distance: 24, time: 420, ease: EASE },
  { distance: 80, time: 420, ease: EASE },
  { distance: 1280, time: 420, ease: EASE },
  { distance: 80, time: 420, ease: 'linear' },
]
const feels = [
  { count: 3, rope: STEP * 1.6, settle: 900 },
  { count: 5, rope: STEP, settle: 900 },
  { count: 2, rope: STEP * 2.4, settle: 1400 },
]

test('an easing follows its curve from 0 to 1 and never passes the end', () => {
  const ease = easing(EASE)
  assert.equal(ease(0), 0)
  assert.equal(ease(1), 1)
  assert.ok(Math.abs(easing('cubic-bezier(.65,0,.35,1)')(0.5) - 0.5) < 1e-6)
  for (let u = 0; u < 1; u += 0.01) assert.ok(ease(u) <= ease(u + 0.01) && ease(u + 0.01) <= 1)
})

test('each echo keeps behind the one before it, no further than its rope', () => {
  for (const journey of journeys) {
    for (const feel of feels) {
      const { gaps } = trail(journey, feel)
      assert.equal(gaps.length, feel.count)
      gaps.forEach((echo, i) => {
        echo.forEach((gap, k) => {
          const apart = gap - (gaps[i - 1]?.[k] ?? 0)
          assert.ok(apart >= -1e-9 && apart <= feel.rope + 1e-9, `echo ${i} is ${apart}px behind at sample ${k}`)
        })
      })
    }
  }
})

test('the echoes trail most of the rope while the shape travels, and have merged when the motion ends', () => {
  for (const journey of journeys.slice(1)) {
    for (const feel of feels) {
      const { gaps, away, every } = trail(journey, feel)
      const last = gaps[feel.count - 1]
      assert.ok(Math.max(...last) > feel.rope * feel.count * 0.85)
      assert.equal(away.length, last.length)
      assert.ok(Math.abs((last.length - 1) * every - feel.settle) < every)
      assert.equal(away.at(-1), 0)
      assert.equal(last.at(-1), 0)
      // It closes up over the whole settling time, not all at once at the end and not long before it.
      assert.ok(last.at(-2) < 0.5)
      assert.ok(last[Math.round((feel.settle * 0.6) / every)] > 1)
    }
  }
})

test('once the shape has stopped the echoes only close up', () => {
  const { gaps, every } = trail(journeys[1], feels[0])
  for (const echo of gaps) {
    for (let k = Math.ceil(420 / every) + 1; k < echo.length; k++) assert.ok(echo[k] <= echo[k - 1] + 1e-9)
  }
})

test('echoes show at the brand\'s strengths, however many there are', () => {
  assert.deepEqual([0, 1, 2].map(i => strength(i, 3)), [0.62, 0.36, 0.18])
  assert.equal(strength(0, 5), 0.62)
  assert.equal(strength(4, 5), 0.18)
  assert.equal(strength(0, 1), 0.62)
})

// A shape moved by hand (`follow`): a scroll bar's thumb dragged one way, then the other, then let go.
const FRAME = 1000 / 60
const run = (follower, places) => places.map(lead => follower.step(lead, FRAME))

test('echoes that follow a shape by hand trail on the side it comes from, a rope apart at most', () => {
  for (const feel of feels) {
    const follower = follow(feel)
    const down = run(follower, Array.from({ length: 30 }, (_, k) => k * 20))
    const gaps = down.at(-1)
    assert.equal(gaps.length, feel.count)
    gaps.forEach((gap, i) => {
      const apart = gap - (gaps[i - 1] ?? 0)
      assert.ok(apart > 0 && apart <= feel.rope + 1e-9, `echo ${i} is ${apart}px behind going down`)
    })
    const up = run(follower, Array.from({ length: 30 }, (_, k) => 580 - k * 20)).at(-1)
    assert.ok(up.every(gap => gap < 0), 'going back, they trail on the other side')
    // Moving, they are well apart, most of a rope each.
    assert.ok(gaps.at(-1) > feel.rope * feel.count * 0.6, `${gaps.at(-1)}px behind going down`)
  }
})

test('echoes that follow a shape by hand have merged by the settling time once it stops', () => {
  for (const feel of feels) {
    const follower = follow(feel)
    run(follower, Array.from({ length: 30 }, (_, k) => k * 40))
    const still = Array.from({ length: Math.ceil(feel.settle / FRAME) }, () => 1160)
    const after = run(follower, still)
    assert.ok(Math.abs(after.at(-1).at(-1)) <= 0.25, `${after.at(-1).at(-1)}px left after ${feel.settle} ms`)
    // Not all at once at the start: a fifth of the way through they are still apart.
    assert.ok(Math.abs(after[Math.floor(after.length * 0.2)].at(-1)) > 1)
    // Once it has stopped they only close up until they have merged, and never pass it by more than that.
    for (let k = 1; k < after.length; k++) {
      const [gap, before] = [after[k].at(-1), after[k - 1].at(-1)]
      assert.ok((before <= 0.25 || gap <= before + 1e-9) && gap > -0.25, `${before} then ${gap}px`)
    }
  }
})
