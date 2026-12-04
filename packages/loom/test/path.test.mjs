import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FLAT, STEP, networkProblems, path, placeAt, swapsAtEnd } from '../src/index.ts'

const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const near = (a, b, within, what) => assert.ok(gap(a, b) < within, `${what}: ${JSON.stringify(a)} is ${gap(a, b)} m from ${JSON.stringify(b)}`)
const heading = f => Math.atan2(f.forward.y, f.forward.x)
const orthonormal = (f, what) => {
  for (const [name, v] of Object.entries({ forward: f.forward, left: f.left, up: f.up })) assert.ok(Math.abs(Math.hypot(v.x, v.y, v.z) - 1) < 1e-9, `${what}: ${name} is a unit vector`)
  assert.ok(Math.abs(dot(f.forward, f.left)) < 1e-9 && Math.abs(dot(f.forward, f.up)) < 1e-9 && Math.abs(dot(f.left, f.up)) < 1e-9, `${what}: at right angles`)
  const c = { x: f.forward.y * f.left.z - f.forward.z * f.left.y, y: f.forward.z * f.left.x - f.forward.x * f.left.z, z: f.forward.x * f.left.y - f.forward.y * f.left.x }
  near(c, f.up, 1e-9, `${what}: forward × left = up`)
}

// A flat winding strip: 50 m straight, 100 m turning 90° left, 50 m straight.
const R = 200 / Math.PI
const winding = path({ length: 200, closed: false, turn: s => (s > 50 && s < 150 ? 1 / R : 0) })

test('a straight path runs along x from the origin, flat', () => {
  const p = path({ length: 30, closed: false })
  near(p.frameAt(12.3).at, { x: 12.3, y: 0, z: 0 }, 1e-12, 'along x')
  assert.deepEqual(p.frameAt(12.3).up, FLAT.up)
  near(p.frameAt(99).at, { x: 30, y: 0, z: 0 }, 1e-12, 'an open path stops at its end')
  near(p.frameAt(-5).at, { x: 0, y: 0, z: 0 }, 1e-12, 'and at its start')
})

test('a flat winding strip: turning left 90° along an arc, staying flat, frames orthonormal everywhere', () => {
  for (let s = 0; s <= 200; s += 0.37) {
    const f = winding.frameAt(s)
    orthonormal(f, `at ${s} m`)
    assert.ok(Math.abs(f.at.z) < 1e-9 && Math.abs(f.up.z - 1) < 1e-9, 'the strip stays flat')
  }
  assert.ok(Math.abs(heading(winding.end) - Math.PI / 2) < 1e-9, 'it ends heading 90° left')
  near(winding.end.at, { x: 50 + R, y: R + 50, z: 0 }, 1e-6, 'the end is where the arc puts it')
  near(winding.frameAt(100).at, { x: 50 + R * Math.sin(Math.PI / 4), y: R - R * Math.cos(Math.PI / 4), z: 0 }, 1e-6, 'halfway round the arc')
  near(winding.frameAt(200).at, winding.end.at, 1e-9, 'frameAt at the length is the end')
})

test('a closed loop: a circle with a constant turn, 2πR long, ends where it starts, facing the same way', () => {
  const radius = 40
  const circle = path({ length: 2 * Math.PI * radius, closed: true, turn: () => 1 / radius })
  near(circle.end.at, circle.frameAt(0).at, 1e-6, 'it closes')
  assert.ok(dot(circle.end.forward, FLAT.forward) > 1 - 1e-12 && dot(circle.end.left, FLAT.left) > 1 - 1e-12, 'facing the same way')
  assert.ok(!swapsAtEnd(circle))
  near(circle.frameAt(Math.PI * radius).at, { x: 0, y: 2 * radius, z: 0 }, 1e-6, 'halfway, it is across the circle')
  near(circle.frameAt(circle.length + 10).at, circle.frameAt(10).at, 1e-9, 's wraps round')
  near(circle.frameAt(-10).at, circle.frameAt(circle.length - 10).at, 1e-9, 'backwards too')
  assert.equal(circle.turnAt(circle.length + 3), 1 / radius)
})

test('a ramp between floors climbs the height its bends give, and ends level', () => {
  const [arc, flat, rise] = [20, 40, 0.2]
  const p = path({ length: 2 * arc + flat, closed: false, climb: s => (s < arc ? rise / arc : s > arc + flat ? -rise / arc : 0) })
  const height = 2 * (arc / rise) * (1 - Math.cos(rise)) + flat * Math.sin(rise)
  assert.ok(Math.abs(p.end.at.z - height) < 1e-6, `climbs ${p.end.at.z} m, expected ${height} m`)
  near(p.end.forward, FLAT.forward, 1e-9, 'ends facing level, along x')
  assert.ok(Math.abs(p.end.at.y) < 1e-12, 'never turns sideways')
  for (let s = 0; s <= p.length; s += 1.3) orthonormal(p.frameAt(s), `at ${s} m`)
})

test('a twisted loop like a Möbius strip: a circle rolled half a turn closes with left and up swapped', () => {
  const radius = 40
  const length = 2 * Math.PI * radius
  const roll = s => (Math.PI * s) / length
  // Rolled by roll(s), the circle's bend splits between turning (in the strip's plane) and climbing (across it).
  const mobius = path({ length, closed: true, turn: s => Math.cos(roll(s)) / radius, climb: s => -Math.sin(roll(s)) / radius, twist: () => Math.PI / length })
  const start = mobius.frameAt(0)
  near(mobius.end.at, start.at, 1e-3, 'the centre line closes, to the millimetre')
  assert.ok(dot(mobius.end.forward, start.forward) > 1 - 1e-9, 'facing the same way')
  assert.ok(dot(mobius.end.left, start.left) < -1 + 1e-9 && dot(mobius.end.up, start.up) < -1 + 1e-9, 'left and up are swapped')
  assert.ok(swapsAtEnd(mobius))
  for (let s = 0; s <= length; s += 2.9) {
    const f = mobius.frameAt(s)
    orthonormal(f, `at ${s} m`)
    assert.ok(Math.abs(Math.hypot(f.at.x, f.at.y - radius) - radius) < 1e-3 && Math.abs(f.at.z) < 1e-3, 'the centre line stays on the circle')
  }
  const quarter = mobius.frameAt(length / 2)
  assert.ok(Math.abs(quarter.up.z) < 1e-6, 'halfway round the strip stands on its edge')
})

test('frames between samples carry on smoothly: no jump in heading anywhere', () => {
  let largest = 0
  for (let s = 0; s + STEP / 5 <= 200; s += STEP / 5) largest = Math.max(largest, Math.abs(heading(winding.frameAt(s + STEP / 5)) - heading(winding.frameAt(s))))
  assert.ok(largest <= (STEP / 5) / R + 1e-9, `the heading changes at most ${largest} rad per ${STEP / 5} m`)
})

test('an address is placed across, along and above its path', () => {
  const f = placeAt(winding, { path: 'main', s: 200, across: 5, above: 2 })
  near(f.at, { x: 50 + R - 5, y: R + 50, z: 2 }, 1e-6, 'left of the end, heading y, is minus x')
  assert.deepEqual(f.forward, winding.end.forward)
  near(placeAt(winding, { path: 'main', s: 20, across: -3 }).at, { x: 20, y: -3, z: 0 }, 1e-12, 'across − is to the right, above defaults to 0')
})

test('a network\'s junctions must meet in space', () => {
  const a = path({ length: 50, closed: false })
  const b = path({ length: 30, closed: false, start: { ...FLAT, at: { x: 50, y: 0, z: 0 } } })
  const c = path({ length: 30, closed: false, start: { ...FLAT, at: { x: 52, y: 0, z: 0 } } })
  assert.deepEqual(networkProblems({ paths: { a, b }, junctions: [{ id: 'fork', ends: [{ path: 'a', at: 'end' }, { path: 'b', at: 'start' }] }] }), [])
  assert.deepEqual(networkProblems({ paths: { a, c }, junctions: [{ id: 'fork', ends: [{ path: 'a', at: 'end' }, { path: 'c', at: 'start' }, { path: 'd', at: 'end' }] }] }), [
    'Junction "fork" names the path "d", which the network does not have.',
    'At junction "fork" the start of "c" is 2 m from the end of "a"; they must meet.',
  ])
})
