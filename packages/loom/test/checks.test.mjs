import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CORNER, MAX_BEND_CHANGE, MAX_LEAN_CHANGE, path, problems, roughness, smoothed } from '../src/index.ts'

const SIZE = { width: 30 }

test('a good path has no problems', () => {
  const R = 200 / Math.PI
  assert.deepEqual(problems(path({ length: 200, closed: false, turn: s => (s > 50 && s < 150 ? 1 / R : 0) }), SIZE), [])
  assert.deepEqual(problems(path({ length: 2 * Math.PI * 40, closed: true, turn: () => 1 / 40 }), SIZE), [])
})

test('a path must be longer than 0 m', () => {
  assert.deepEqual(problems(path({ length: 0, closed: false }), SIZE), ['The path is 0 m long; it must be longer than 0 m.'])
})

test('a bend tighter than half the width is named where it is tightest', () => {
  assert.deepEqual(problems(path({ length: 100, closed: false, turn: s => (s >= 40 && s < 40 + 5 * Math.PI / 2 ? 1 / 5 : 0) }), SIZE), [
    'At 40 m the path bends with a 5 m radius; a 30 m wide surface needs at least 15 m.',
  ])
  const twice = problems(path({ length: 300, closed: false, turn: s => (s > 50 && s < 60 ? 1 / 12 : s > 200 && s < 210 ? -1 / 8 : 0) }), SIZE)
  assert.equal(twice.length, 2)
  assert.match(twice[0], /^At 50 m the path bends with a 12 m radius/)
  assert.match(twice[1], /^At 200 m the path bends with an 8 m radius/)
})

test('a closed path that does not close says how far off its end is', () => {
  const found = problems(path({ length: 200, closed: true, turn: () => 1 / 40 }), SIZE)
  assert.match(found[0], /^The path is closed, but its end is 48 m from its start\.$/)
  assert.match(found[1], /^The path is closed, but its end faces 74° away from its start\.$/)
  // A circle rolled a quarter turn on the way round closes in place but not in roll; half a turn is a twisted loop.
  const rolledBy = turns => {
    const length = 2 * Math.PI * 40
    const roll = s => (turns * Math.PI * s) / length
    return path({ length, closed: true, turn: s => Math.cos(roll(s)) / 40, climb: s => -Math.sin(roll(s)) / 40, twist: () => (turns * Math.PI) / length })
  }
  assert.deepEqual(problems(rolledBy(0.5), SIZE), ['The path is closed, but its end is rolled 90° from its start; it must be 0° or 180°.'])
  assert.deepEqual(problems(rolledBy(1), SIZE), [])
  assert.deepEqual(problems(rolledBy(2), SIZE), [])
})

test('a strip that crosses itself is named at both places', () => {
  // 100 m east, 270° left round a 32 m radius, then 100 m south across the first straight.
  const radius = 150 / (1.5 * Math.PI)
  const found = problems(path({ length: 350, closed: false, turn: s => (s > 100 && s < 250 ? 1 / radius : 0) }), SIZE)
  assert.equal(found.length, 1)
  assert.match(found[0], /^At (6[6-9]|70) m the path crosses itself at (28[0-9]) m; a 30 m wide surface needs 32 m between its parts\.$/)
})

test('two straights side by side, closer than the width plus 2 m, are named once', () => {
  // A hairpin of radius 15 m: its straights run 30 m apart, centre to centre.
  const found = problems(path({ length: 100 + 15 * Math.PI + 100, closed: false, turn: s => (s > 100 && s < 100 + 15 * Math.PI ? 1 / 15 : 0) }), SIZE)
  assert.equal(found.length, 1)
  assert.match(found[0], /the path comes within (29|30) m of itself at \d+ m; a 30 m wide surface needs 32 m between its parts\.$/)
  assert.deepEqual(problems(path({ length: 100 + 17 * Math.PI + 100, closed: false, turn: s => (s > 100 && s < 100 + 17 * Math.PI ? 1 / 17 : 0) }), SIZE), [], 'a 17 m hairpin leaves 34 m')
})

// 50 m straight, 100 m turning 90° left leaning 20° into it, 50 m straight; turns eased over 30 m, leans over 60 m.
const BENT = [{ long: 50, turn: 0 }, { long: 100, turn: Math.PI / 200 }, { long: 50, turn: 0 }]
const LEANT = [{ long: 50, lean: 0 }, { long: 100, lean: (20 * Math.PI) / 180 }, { long: 50, lean: 0 }]
/** The old easing: values averaged over `ease` metres round each point, a straight ramp between two. */
const boxed = (runs, key, ease) => s => {
  const total = x => {
    let [sum, at] = [0, 0]
    for (const run of runs) {
      sum += run[key] * Math.min(Math.max(x - at, 0), run.long)
      at += run.long
    }
    return sum
  }
  return (total(s + ease / 2) - total(s - ease / 2)) / ease
}
const held = (runs, key) => runs.map(run => ({ long: run.long, value: run[key] }))

test('rates eased by a straight ramp have corners: the lean and the bend start and stop all at once', () => {
  const p = path({ length: 200, closed: false, turn: boxed(BENT, 'turn', 30) })
  assert.deepEqual(roughness(p, boxed(LEANT, 'lean', 60)), [
    'At 20 m the lean starts too suddenly: within 0.25 m its change goes from 0° to 0.33° per metre; it may differ by at most 0.05° per metre.',
    'At 35 m the bend starts too suddenly: within 0.25 m its change goes from 0°/m to 0.03°/m per metre; it may differ by at most 0.005°/m per metre.',
    'At 65 m the bend stops too suddenly: within 0.25 m its change goes from 0.03°/m to 0°/m per metre; it may differ by at most 0.005°/m per metre.',
    'At 80 m the lean stops too suddenly: within 0.25 m its change goes from 0.33° to 0° per metre; it may differ by at most 0.05° per metre.',
    'At 120 m the lean starts too suddenly: within 0.25 m its change goes from 0° to 0.33° per metre; it may differ by at most 0.05° per metre.',
    'At 135 m the bend starts too suddenly: within 0.25 m its change goes from 0°/m to 0.03°/m per metre; it may differ by at most 0.005°/m per metre.',
    'At 165 m the bend stops too suddenly: within 0.25 m its change goes from 0.03°/m to 0°/m per metre; it may differ by at most 0.005°/m per metre.',
    'At 180 m the lean stops too suddenly: within 0.25 m its change goes from 0.33° to 0° per metre; it may differ by at most 0.05° per metre.',
  ])
})

test('the same rates eased by a raised-cosine window are smooth', () => {
  const p = path({ length: 200, closed: false, turn: smoothed(held(BENT, 'turn'), 30) })
  assert.deepEqual(roughness(p, smoothed(held(LEANT, 'lean'), 60)), [])
  assert.deepEqual(roughness(path({ length: 2 * Math.PI * 40, closed: true, turn: () => 1 / 40 }), () => 0.3), [], 'a steady loop is smooth')
})

test('a rate that steps, or changes faster than its limit, is named where it changes fastest', () => {
  const stepped = path({ length: 200, closed: false, turn: smoothed(held(BENT, 'turn'), 0) })
  assert.deepEqual(roughness(stepped), [
    'At 50 m the bend changes too fast: by 3.6°/m per metre; at most 0.1°/m per metre.',
    'At 150 m the bend changes too fast: by 3.6°/m per metre; at most 0.1°/m per metre.',
  ])
  const quick = roughness(path({ length: 200, closed: false }), smoothed(held(LEANT, 'lean'), 20))
  assert.deepEqual(quick, [
    'At 50 m the lean changes too fast: by 2° per metre; at most 1° per metre.',
    'At 150 m the lean changes too fast: by 2° per metre; at most 1° per metre.',
  ])
  assert.equal(Math.round((MAX_LEAN_CHANGE * 180) / Math.PI * 100) / 100, 1)
  assert.equal(Math.round((MAX_BEND_CHANGE * 180) / Math.PI * 100) / 100, 0.1)
  assert.equal(CORNER, 0.05)
})

test('the twist and the climb are checked too', () => {
  const twisted = path({ length: 100, closed: false, twist: s => (s > 50 ? 0.01 : 0), climb: s => (s > 20 ? 0.01 : 0) })
  const found = roughness(twisted)
  assert.equal(found.length, 2)
  assert.match(found[0], /^At 20 m the climb changes too fast/)
  assert.match(found[1], /^At 50 m the twist changes too fast/)
})

test('a world may set its own limits in place of loom\'s: the bend and lean changes, the steepest lean, the clearance', () => {
  const turn = smoothed([{ long: 100, value: 0 }, { long: 100, value: Math.PI / 200 }], 30)
  const p = path({ length: 200, closed: false, turn })
  assert.deepEqual(roughness(p), [])
  assert.match(roughness(p, undefined, { bend: (0.01 * Math.PI) / 180 })[0], /^At \d+ m the bend changes too fast: by 0\.06°\/m per metre; at most 0\.01°\/m per metre\.$/)
  const leant = () => (50 * Math.PI) / 180
  assert.deepEqual(problems(p, { width: 10, bank: leant }), [])
  assert.deepEqual(problems(p, { width: 10, bank: leant, maxLean: (45 * Math.PI) / 180 }), ['At 0 m the surface leans 50°; it may lean at most 45°.'])
  const u = path({ length: 300, closed: false, turn: smoothed([{ long: 100, value: 0 }, { long: 100, value: Math.PI / 100 }, { long: 100, value: 0 }], 30) })
  assert.equal(problems(u, { width: 10 }).length, 0)
  assert.match(problems(u, { width: 10, clearance: 60 })[0], /a 10 m wide surface needs 70 m between its parts\.$/)
})
