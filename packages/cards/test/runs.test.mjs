import { test } from 'node:test'
import assert from 'node:assert/strict'
import { eased, path, rideAt, roughness, segmentCount } from '@brgv/loom'
import { withValues } from '@brgv/thread'
import { MAX_BEND_CHANGE_RULE, MAX_LEAN_CHANGE_RULE, TEST_S, bankOf, build, cameraFor, leanFor, pathOf, turnOf, windowsOf } from '../src/index.ts'

const heading = f => Math.atan2(f.forward.y, f.forward.x)
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const degrees = r => (r * 180) / Math.PI
const card = (runs, more = {}) => ({ kind: 'runs', lanes: 3, runs, ...more })
const limits = { bend: MAX_BEND_CHANGE_RULE, lean: MAX_LEAN_CHANGE_RULE }

test('the path is as long as the runs together', () => {
  assert.equal(pathOf(TEST_S).length, 350)
  assert.equal(pathOf(card([{ long: 10, turn: 0 }, { long: 40, turn: 30 }])).length, 50)
})

test('the path ends heading the sum of its turns', () => {
  assert.ok(Math.abs(heading(pathOf(TEST_S).end)) < 1e-6, 'the test S ends facing as it started')
  const p = pathOf(card([{ long: 50, turn: 0 }, { long: 100, turn: 90 }, { long: 50, turn: -30 }, { long: 50, turn: 0 }]))
  assert.ok(Math.abs(heading(p.end) - Math.PI / 3) < 1e-6, `it ends heading 60° left: ${degrees(heading(p.end))}°`)
})

test('frames stay orthonormal and the strip flat', () => {
  const p = pathOf(TEST_S)
  for (let s = 0; s <= p.length; s += 0.7) {
    const f = p.frameAt(s)
    for (const v of [f.forward, f.left, f.up]) assert.ok(Math.abs(Math.hypot(v.x, v.y, v.z) - 1) < 1e-9)
    assert.ok(Math.abs(dot(f.forward, f.left)) < 1e-9 && Math.abs(dot(f.forward, f.up)) < 1e-9 && Math.abs(dot(f.left, f.up)) < 1e-9)
    assert.ok(Math.abs(f.at.z) < 1e-9)
  }
})

test('the test S eases each turn over a 50 m window worked out from the change, in a smooth S with no jump', () => {
  assert.deepEqual(windowsOf(TEST_S).map(w => Math.round(w * 1e6) / 1e6), [0, 50, 50, 50, 50])
  const p = pathOf(TEST_S)
  const steady = (Math.PI / 2) / 100
  let [largest, ramp] = [0, 0]
  for (let s = 0; s + 0.25 <= p.length; s += 0.25) {
    largest = Math.max(largest, Math.abs(heading(p.frameAt(s + 0.25)) - heading(p.frameAt(s))))
    ramp = Math.max(ramp, Math.abs(p.turnAt(s + 0.25) - p.turnAt(s)))
  }
  assert.ok(largest <= steady * 0.25 + 1e-9, `the heading changes at most ${largest} rad per 0.25 m`)
  assert.ok(ramp <= MAX_BEND_CHANGE_RULE * 0.25 + 1e-12, `the bend rate changes at most ${ramp} rad/m per 0.25 m`)
  const turn = turnOf(TEST_S)
  assert.equal(turn(25), 0, 'straight until the window begins, 25 m before the turn')
  assert.ok(Math.abs(turn(50) - steady / 2) < 1e-12, 'halfway up where the runs meet')
  assert.ok(Math.abs(turn(75) - steady) < 1e-12, 'steady once the window is past')
})

test('per-joint windows keep every turn whole: the test S turns exactly 90° left, then 90° right', () => {
  const only = keep => pathOf({ ...TEST_S, runs: TEST_S.runs.map((run, i) => (i === keep ? run : { ...run, turn: 0 })) })
  assert.ok(Math.abs(heading(only(1).end) - Math.PI / 2) < 1e-9, `the left turn alone ends facing ${degrees(heading(only(1).end))}°`)
  assert.ok(Math.abs(heading(only(3).end) + Math.PI / 2) < 1e-9, `the right turn alone ends facing ${degrees(heading(only(3).end))}°`)
  assert.ok(Math.abs(heading(pathOf(TEST_S).end)) < 1e-9, 'together they end facing as the S started')
})

test('the bend and the lean are continuous, and so are their slopes: the test S has no corners', () => {
  // Halving the step halves the most a rate moves if it is continuous, and quarters the most its slope changes if
  // that is continuous too; at a corner it would only halve.
  const most = (rate, h, kink) => {
    let largest = 0
    for (let s = -50; s <= 400; s += h) largest = Math.max(largest, Math.abs(kink ? rate(s + h) - 2 * rate(s) + rate(s - h) : rate(s + h) - rate(s)))
    return largest
  }
  for (const [name, rate] of [['bend', turnOf(TEST_S)], ['lean', bankOf(TEST_S)]]) {
    const [moves, kinks] = [most(rate, 0.5) / most(rate, 0.25), most(rate, 0.5, true) / most(rate, 0.25, true)]
    assert.ok(Math.abs(moves - 2) < 0.05, `the ${name} is continuous: ${moves.toFixed(2)}`)
    assert.ok(Math.abs(kinks - 4) < 0.1, `and so is its slope: ${kinks.toFixed(2)}`)
  }
  assert.deepEqual(roughness(pathOf(TEST_S), bankOf(TEST_S), limits), [])
})

test('easing each run as a box average over 30 m fails the smoothness rule where each turn and lean starts and stops', () => {
  /** Each run's value averaged over `ease` metres round each point. */
  const boxed = (values, ease) => s => {
    const total = x => {
      let [sum, at] = [0, 0]
      TEST_S.runs.forEach((run, i) => {
        sum += values[i] * Math.min(Math.max(x - at, 0), run.long)
        at += run.long
      })
      return sum
    }
    return (total(s + ease / 2) - total(s - ease / 2)) / ease
  }
  const rates = TEST_S.runs.map(run => (Math.PI * run.turn) / 180 / run.long)
  const found = roughness(path({ length: 350, closed: false, turn: boxed(rates, 30) }), boxed(rates.map(leanFor), 30), limits)
  assert.equal(found.length, 16, found.join('\n'))
  assert.ok(found.includes('At 35 m the lean starts too suddenly: within 0.25 m its change goes from 0° to 0.67° per metre; it may differ by at most 0.05° per metre.'))
  assert.ok(found.includes('At 65 m the bend stops too suddenly: within 0.25 m its change goes from 0.03°/m to 0°/m per metre; it may differ by at most 0.0018°/m per metre.'))
})

test('the worked-out window is the narrowest that passes: 10% narrower, the bend changes too fast', () => {
  const rates = TEST_S.runs.map(run => (Math.PI * run.turn) / 180 / run.long)
  const held = TEST_S.runs.map((run, i) => ({ long: run.long, value: rates[i] }))
  const turn = eased(held, windowsOf(TEST_S).map(w => w * 0.9))
  assert.deepEqual(roughness(path({ length: 350, closed: false, turn }), undefined, limits)[0], 'At 50 m the bend changes too fast: by 0.04°/m per metre; at most 0.036°/m per metre.')
  assert.deepEqual(roughness(path({ length: 350, closed: false, turn: turnOf(TEST_S) }), undefined, limits), [])
})

test('building the test S gives a ribbon 30 m wide, the segments skin with its lanes, and no problems', () => {
  const built = build(TEST_S)
  assert.deepEqual(built.problems, [])
  assert.equal(built.skin.lanes, 3)
  assert.equal(built.skin.swatch, 'tile-black')
  const { uvs } = built.ribbon.faces
  const [us, vs] = [uvs.filter((_, i) => i % 2 === 0), uvs.filter((_, i) => i % 2 === 1)]
  assert.deepEqual([Math.min(...us), Math.max(...us), Math.min(...vs), Math.max(...vs)], [0, 350, -15, 15])
  assert.equal(segmentCount(built.ribbon, built.skin), 35)
})

test('moving a control changes the path, and the lanes change its width', () => {
  const moved = build(withValues(TEST_S, { 'runs.1.turn': 45, lanes: 2 }))
  assert.deepEqual(moved.problems, [])
  assert.ok(Math.abs(heading(moved.path.end) + Math.PI / 4) < 1e-6)
  assert.equal(moved.ribbon.width, 20)
})

test('a card says only where the path goes: the old settings, now rules, are refused', () => {
  assert.deepEqual(build({ ...TEST_S, width: 60, ease: 18 }).problems, ["A card cannot say width or ease: only where the path goes; the world's rules decide the rest."])
  assert.deepEqual(build({ ...TEST_S, ride: { behind: 12 } }).problems, ["A card cannot say ride: only where the path goes; the world's rules decide the rest."])
  assert.deepEqual(build(withValues(TEST_S, { 'runs.1.bank': 20 })).problems, ["A card cannot say runs.1.bank: only where the path goes; the world's rules decide the rest."])
  assert.deepEqual(build({ ...TEST_S, lanes: 0 }).problems, ['The card\'s lanes is not right: Too small: expected number to be >=1.'])
})

test('each run leans into its own turn: the left turn lowers the left side, the right turn the right', () => {
  const built = build(TEST_S)
  const edge = (s, side) => built.ribbon.faces.positions[3 * (built.ribbon.rows.findIndex(r => r >= s) * built.ribbon.columns + (side > 0 ? built.ribbon.columns - 1 : 0)) + 2]
  assert.ok(edge(100, 1) < -4 && edge(100, -1) > 4, `on the left turn the left edge is lower: ${edge(100, 1).toFixed(2)} m`)
  assert.ok(edge(250, -1) < -4 && edge(250, 1) > 4, `on the right turn the right edge is lower: ${edge(250, -1).toFixed(2)} m`)
  const bank = bankOf(TEST_S)
  assert.ok(Math.abs(degrees(bank(100)) - 20.1) < 0.1 && Math.abs(degrees(bank(250)) + 20.1) < 0.1, `a 64 m radius leans about 20° in the middle of each turn, + to the left: ${degrees(bank(100)).toFixed(2)}°`)
  assert.equal(degrees(bankOf(card([{ long: 50, turn: 0 }, { long: 50, turn: 0 }]))(25)), 0, 'a straight path stays flat')
})

test('the lean leads: it begins before the turn does and ends after it, over twice the bend window', () => {
  const [bank, turn] = [bankOf(TEST_S), turnOf(TEST_S)]
  const first = rate => Array.from({ length: 700 }, (_, i) => i / 2).find(s => Math.abs(rate(s)) > 1e-9)
  assert.ok(first(bank) < first(turn), `the lean begins at ${first(bank)} m, the turn at ${first(turn)} m`)
  assert.ok(bank(20) > 0 && turn(20) === 0, 'on the straight before the turn it is already leaning')
  assert.ok(turn(330) === 0 && bank(330) < 0, 'and after the last turn has ended it is still fading')
  assert.equal(bank(0), 0, 'the first straight is long enough to start flat')
  const rise = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(s => degrees(bank(s)))
  assert.ok(rise.every((d, i) => i === 0 || d >= rise[i - 1]), `rising gradually: ${rise.map(d => d.toFixed(1)).join(', ')}°`)
})

test('on the test S the lean rolls smoothly from one side to the other through 0 between the turns', () => {
  const bank = bankOf(TEST_S)
  assert.ok(Math.abs(bank(175)) < 1e-12, `0 half way along the straight: ${bank(175)}`)
  const roll = Array.from({ length: 101 }, (_, i) => bank(125 + i))
  assert.ok(roll.every((b, i) => i === 0 || b < roll[i - 1]), 'always rolling the same way from 125 m to 225 m, never holding flat')
  const slopes = roll.slice(1).map((b, i) => b - roll[i])
  assert.ok(slopes.every(d => Math.abs(d) <= MAX_LEAN_CHANGE_RULE), `at most ${degrees(Math.max(...slopes.map(Math.abs))).toFixed(2)}° per metre`)
})

test('the camera\'s roll changes by at most a quarter of a degree per metre along the test S, with no jumps', () => {
  const { surface, ride } = build(TEST_S)
  assert.deepEqual(ride, cameraFor(30))
  const roll = s => {
    const shot = rideAt(surface, s, ride)
    const v = { x: shot.at.x - shot.from.x, y: shot.at.y - shot.from.y, z: shot.at.z - shot.from.z }
    const right = { x: v.y, y: -v.x, z: 0 }
    const across = dot(shot.up, right) / Math.hypot(right.x, right.y)
    return Math.atan2(across, shot.up.z)
  }
  const h = 0.25
  const rolls = Array.from({ length: 350 / h + 1 }, (_, i) => roll(i * h))
  const rates = rolls.slice(1).map((r, i) => (r - rolls[i]) / h)
  const [most, fastest] = [Math.max(...rolls.map(Math.abs)), Math.max(...rates.map(Math.abs))]
  assert.ok(most > (5 * Math.PI) / 180, `it does lean: up to ${degrees(most).toFixed(1)}°`)
  assert.ok(fastest < (0.25 * Math.PI) / 180, `its roll changes by at most ${degrees(fastest).toFixed(3)}° per metre`)
  assert.ok(rates.every((r, i) => i === 0 || Math.abs(r - rates[i - 1]) < (0.002 * Math.PI) / 180), 'and that change has no jumps')
})

test('the surface\'s frames lean with the bank', () => {
  const built = build(TEST_S)
  assert.ok(Math.abs(Math.acos(built.surface.frameAt(100).up.z) - bankOf(TEST_S)(100)) < 1e-6)
  assert.ok(Math.abs(built.surface.frameAt(0).up.z - 1) < 1e-12)
})
