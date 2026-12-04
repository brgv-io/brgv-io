import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cellAt, rideAt, rideLength, roughness, segmentCount, segmentLength } from '@brgv/loom'
import { EXAMPLES, MAX_BEND_CHANGE_RULE, MAX_LEAN_CHANGE_RULE, RULES, TWIST_PLACE, TWIST_PLACES, bankOf, build, pathOf, twistOf } from '../src/index.ts'

const DEGREE = Math.PI / 180
const LIMITS = { bend: MAX_BEND_CHANGE_RULE, lean: MAX_LEAN_CHANGE_RULE }
const MOBIUS = ['mobiusRing', 'smallMobiusRing', 'mobiusCircle', 'mobiusOval', 'fullTwist']
/** The Möbius examples that are one circle, so have no straight runs. */
const RINGS = ['mobiusRing', 'smallMobiusRing', 'mobiusCircle']
const slope = (rate, s, h = 0.05) => (rate(s + h) - rate(s - h)) / (2 * h)
const point = (mesh, i) => ({ x: mesh.positions[3 * i], y: mesh.positions[3 * i + 1], z: mesh.positions[3 * i + 2] })
const normal = (mesh, i) => ({ x: mesh.normals[3 * i], y: mesh.normals[3 * i + 1], z: mesh.normals[3 * i + 2] })
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z

test('where the twist happens is one rule, even until Bhargav chooses', () => {
  assert.equal(TWIST_PLACE, 'even')
  assert.deepEqual(TWIST_PLACES, ['even', 'straights'])
  assert.equal(RULES.twist.says, 'A twist spreads evenly along the whole path.')
  assert.deepEqual(RULES.twist.uses, ['Smoothness'])
  assert.deepEqual(build(EXAMPLES.mobiusOval).surface.twistAt(300), build(EXAMPLES.mobiusOval, 'even').surface.twistAt(300), 'a card is built by the rule')
  assert.equal(twistOf(EXAMPLES.oval), undefined, 'no twist, no roll')
})

test('even: the twist turns at one steady rate along the whole loop', () => {
  const twist = twistOf(EXAMPLES.mobiusOval, 'even')
  for (const s of [0, 150, 400, 500, 999, 1200]) assert.ok(Math.abs(twist(s) - (Math.PI * s) / 1200) < 1e-12, `${s} m`)
  assert.ok(Math.abs(slope(twist, 500) / DEGREE - 0.15) < 1e-9, 'a half twist in 1200 m: 0.15° per metre')
  assert.ok(Math.abs(twistOf(EXAMPLES.fullTwist, 'even')(1200) - 2 * Math.PI) < 1e-12, 'two half twists make a whole turn')
})

test('straights: the twist turns only on the straight runs, shared by length, eased in and out, steady through the bends', () => {
  // Straights of 300 m and 500 m, so their shares differ: 3/8 and 5/8 of the half twist.
  const card = { kind: 'runs', lanes: 3, closed: true, twists: 1, runs: [{ long: 300, turn: 0 }, { long: 200, turn: 180 }, { long: 500, turn: 0 }, { long: 200, turn: 180 }] }
  const twist = twistOf(card, 'straights')
  const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} is not ${b}`)
  near(twist(0), 0, 'it starts unturned')
  near(twist(300), (3 / 8) * Math.PI, 'the first straight turns 3/8 of it')
  for (const s of [300, 350, 400, 499.9]) near(twist(s), (3 / 8) * Math.PI, `steady in the bend at ${s} m`)
  near(twist(1000), Math.PI, 'the second straight turns the other 5/8')
  for (const s of [1000, 1100, 1200]) near(twist(s), Math.PI, `steady in the last bend at ${s} m`)
  for (const s of [0, 300, 500, 1000]) assert.ok(Math.abs(slope(twist, s)) < 1e-6, `at ${s} m, where a straight begins or ends, it is still`)
  const peak = (2 * Math.PI) / 800
  near(slope(twist, 150, 1e-4), peak, 'quickest in the middle of a straight, twice its average')
  near(slope(twist, 750, 1e-4), peak, 'and as quick on the other, whatever its length')
})

test('the twist counts toward the smoothness rule with the lean, across the join too, for both places', () => {
  for (const key of MOBIUS) {
    for (const place of TWIST_PLACES) {
      const card = EXAMPLES[key]
      const built = build(card, place)
      if (RINGS.includes(key) && place === 'straights') {
        assert.deepEqual(built.problems, ['A twist happens only on straight runs, and this loop has none.'])
        continue
      }
      assert.deepEqual(built.problems, [], `${key}, ${place}`)
      const p = pathOf(card)
      assert.deepEqual(roughness(p, bankOf(card), LIMITS, twistOf(card, place)), [], `${key}, ${place}: smooth`)
      const roll = built.surface.rollAt
      let quickest = 0
      for (let s = -50; s < p.length + 50; s += 0.25) quickest = Math.max(quickest, Math.abs(slope(roll, s)))
      assert.ok(quickest <= MAX_LEAN_CHANGE_RULE, `${key}, ${place}: rolls at most ${quickest / DEGREE}° per metre`)
      // Where the loop closes, the roll's rate is the same on both sides and changes no more than at the twin joint
      // half way round.
      const change = at => Math.abs(slope(roll, at + 0.3) - slope(roll, at - 0.3))
      assert.ok(Math.abs(slope(roll, -0.01) - slope(roll, 0.01)) < 1e-3 * MAX_LEAN_CHANGE_RULE, `${key}, ${place}: no step in the roll's rate where the loop closes`)
      assert.ok(change(0) <= change(p.length / 2) + 1e-9, `${key}, ${place}: no corner where the loop closes`)
    }
  }
  const brief = { ...EXAMPLES.oval, twists: 2 }
  assert.deepEqual(build(brief).problems, ['At 99 m the roll changes too fast: by 1.006° per metre; at most 1° per metre.', 'At 399 m the roll changes too fast: by 1.006° per metre; at most 1° per metre.'], 'the 600 m oval cannot hold a full twist with its lean')
})

test('a loop too short for its twist is refused in a sentence, for each place', () => {
  assert.deepEqual(build(EXAMPLES.twistTooShort).problems, ['A half twist needs at least 180 m of loop to turn at most 1° per metre; this loop is 150 m.'])
  assert.equal(build(EXAMPLES.twistTooShort).ribbon, null)
  assert.deepEqual(build(EXAMPLES.twistTooShort, 'straights').problems, ['A twist happens only on straight runs, and this loop has none.'])
  assert.deepEqual(build({ ...EXAMPLES.mobiusCircle, twists: 3 }).problems, ['3 half twists need at least 540 m of loop to turn at most 1° per metre; this loop is 500 m.'])
  assert.deepEqual(build({ ...EXAMPLES.oval, twists: 1 }, 'straights').problems, ['A half twist needs at least 360 m of straight runs to turn at most 1° per metre; this loop has 200 m.'])
  assert.deepEqual(build({ ...EXAMPLES.oval, twists: 1 }).problems, [], 'spread evenly, the 600 m oval holds a half twist')
  assert.deepEqual(build({ ...EXAMPLES.testS, twists: 1 }).problems, [], 'an open path may twist too')
  assert.deepEqual(build({ ...EXAMPLES.testS, twists: 2 }).problems, ['2 half twists need at least 360 m of path to turn at most 1° per metre; this path is 350 m.'])
  assert.match(build({ ...EXAMPLES.oval, twists: 1.5 }).problems[0], /^The card's twists is not right/)
})

test('the Möbius oval joins with no seam: positions, normals, and its skin\'s cells, the lanes mirrored', () => {
  for (const place of TWIST_PLACES) {
    const { ribbon, skin, surface } = build(EXAMPLES.mobiusOval, place)
    const { columns, faces } = ribbon
    const rows = ribbon.rows.length
    const last = rows - 1
    assert.ok(ribbon.swapped && surface.swaps, place)
    for (let j = 0; j < columns; j++) {
      const [end, start] = [last * columns + j, rows * columns + columns - 1 - j]
      assert.ok(gap(point(faces, end), point(faces, start)) < 1e-5, `${place}, column ${j}: the top's end is the underside's start`)
      assert.ok(dot(normal(faces, end), normal(faces, start)) > 1 - 1e-6, `${place}, column ${j}: facing the same way`)
      const [u, v, u0, v0] = [faces.uvs[2 * end], faces.uvs[2 * end + 1], faces.uvs[2 * start], faces.uvs[2 * start + 1]]
      assert.ok(Math.abs(u - 1200) < 1e-3 && u0 === 0 && Math.abs(v + v0) < 1e-6, `${place}, column ${j}: u runs from 1200 m on to 0 m, across mirrored`)
    }
    // The segments divide the loop whole, so a cell boundary lies on the join; lane k from the left comes back as lane k
    // from the right.
    const count = segmentCount(ribbon, skin)
    assert.equal(count, 120)
    assert.ok(Math.abs(segmentLength(ribbon, skin) * count - ribbon.length) < 1e-9)
    for (const across of [-14, -6, 0, 6, 14]) {
      const before = cellAt(ribbon, ribbon.width, skin, { path: 'main', s: ribbon.length - 0.01, across })
      const after = cellAt(ribbon, ribbon.width, skin, { path: 'main', s: 0.01, across: -across })
      assert.equal(before.segment, count - 1)
      assert.equal(after.segment, 0)
      assert.equal(after.lane, skin.lanes - 1 - before.lane, `across ${across} m`)
    }
  }
})

test('the full twist closes with no swap: its top runs on into its top', () => {
  for (const place of TWIST_PLACES) {
    const { ribbon, surface } = build(EXAMPLES.fullTwist, place)
    const { columns, faces } = ribbon
    const last = ribbon.rows.length - 1
    assert.ok(!ribbon.swapped && !surface.swaps, place)
    for (let j = 0; j < columns; j++) {
      assert.ok(gap(point(faces, last * columns + j), point(faces, j)) < 1e-5, `${place}, column ${j}`)
      assert.ok(dot(normal(faces, last * columns + j), normal(faces, j)) > 1 - 1e-6)
    }
    const [start, end] = [surface.frameAt(0), surface.frameAt(ribbon.length)]
    assert.ok(dot(start.up, end.up) > 1 - 1e-9, 'the surface comes back face up')
    assert.equal(rideLength(surface), 1200, 'one lap brings the rider home')
  }
})

test('the ride covers two laps of a Möbius strip, on the face it started on, and wraps', () => {
  for (const key of ['mobiusRing', 'smallMobiusRing', 'mobiusOval', 'mobiusCircle']) {
    const { surface, ride } = build(EXAMPLES[key])
    const L = surface.length
    assert.equal(rideLength(surface), 2 * L, key)
    const start = rideAt(surface, 0, ride)
    const home = rideAt(surface, 2 * L, ride)
    for (const k of ['from', 'at', 'up']) assert.ok(gap(start[k], home[k]) < 1e-6, `${key}: two laps on, the camera is home: ${k}`)
    assert.ok(dot(rideAt(surface, L, ride).up, start.up) < -0.9, `${key}: one lap on, it is upside down, on the other face`)
    for (let s = 0; s <= 2 * L; s += 5) {
      const shot = rideAt(surface, s, ride)
      const face = surface.frameAt(s - ride.behind)
      const above = dot({ x: shot.from.x - face.at.x, y: shot.from.y - face.at.y, z: shot.from.z - face.at.z }, face.up)
      // It sits above the path, not the leaning surface, so the lean brings it a little closer to the face.
      assert.ok(above > 0.999 * ride.height * Math.cos(surface.bankAt(s - ride.behind)), `${key} at ${s} m: ${above} m above the face it rides`)
    }
  }
})

test('the Möbius rings pass every rule: a 380 m circle three lanes wide, and one lane round the shortest circle that holds a half twist', () => {
  const rings = [
    { key: 'mobiusRing', lanes: 3, long: 380, radius: [60, 61], lean: [21, 21.1] },
    { key: 'smallMobiusRing', lanes: 1, long: 190, radius: [30, 30.5], lean: [37.5, 37.7] },
  ]
  for (const { key, lanes, long, radius, lean } of rings) {
    const card = EXAMPLES[key]
    assert.deepEqual(card, { kind: 'runs', lanes, closed: true, twists: 1, runs: [{ long, turn: 360 }] }, key)
    const built = build(card)
    assert.deepEqual(built.problems, [], key)
    assert.ok(built.ribbon && built.surface.swaps, `${key}: drawn, and a Möbius strip`)
    const r = long / (2 * Math.PI)
    assert.ok(r >= radius[0] && r < radius[1] && r >= 2 * built.ribbon.width, `${key}: a ${r.toFixed(2)} m radius, no tighter than twice its width`)
    // A circle's bend never changes, so it is not eased and leans the same all round.
    for (const s of [0, long / 3, long / 2, long - 1]) {
      const leans = bankOf(card)(s) / DEGREE
      assert.ok(leans > lean[0] && leans < lean[1], `${key} leans ${leans.toFixed(2)}° at ${s} m`)
    }
    let quickest = 0
    for (let s = 0; s < long; s += 0.25) quickest = Math.max(quickest, Math.abs(slope(built.surface.rollAt, s)))
    assert.ok(Math.abs(quickest / DEGREE - 180 / long) < 1e-6, `${key}: the twist rolls a steady ${(quickest / DEGREE).toFixed(3)}° per metre`)
  }
  // One tile less is refused: the three-lane ring bends too tight; the one-lane ring at 180 m turns its half twist at
  // exactly 1° a metre, which the smoothness check measures as just over; at 170 m it is too short.
  assert.deepEqual(build({ ...EXAMPLES.mobiusRing, runs: [{ long: 370, turn: 360 }] }).problems, ['Run 1 turns 360° in 370 m, a 58.9 m radius; a 30 m wide path bends no tighter than a 60 m radius, so this turn needs at least 380 m.'])
  assert.match(build({ ...EXAMPLES.smallMobiusRing, runs: [{ long: 180, turn: 360 }] }).problems[0], /^At 0.4 m the roll changes too fast: by 1° per metre; at most 1° per metre.$/)
  assert.deepEqual(build({ ...EXAMPLES.smallMobiusRing, runs: [{ long: 170, turn: 360 }] }).problems, ['A half twist needs at least 180 m of loop to turn at most 1° per metre; this loop is 170 m.'])
})
