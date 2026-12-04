import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three/webgpu'
import { AROUND_SCROLL, LOOP_ELEVATION, orbitAt, orbitOf, overview, overviewOf, path, ribbon, surfaceAlong, verticalFov } from '../src/index.ts'

const deg = d => (d * Math.PI) / 180
const ASPECTS = [16 / 9, 1200 / 860, 1, 9 / 16]

// A Möbius ring like the cards' example: a 380 m circle 30 m wide, leaning 21° into its turn, with a half twist.
const L = 380
const ring = path({ length: L, closed: true, turn: () => (2 * Math.PI) / L })
const bank = () => deg(21)
const twist = s => (Math.PI * s) / L
const surface = surfaceAlong(ring, bank, twist)
const { positions } = ribbon(ring, { width: 30, thickness: 0.2, bank, twist }).faces
const R = L / (2 * Math.PI)
const CENTRE = { x: 0, y: R, z: 0 }

/** The points as a camera at `shot` sees them on a canvas `aspect` wide, from −1 to 1 across and up. */
function seen(shot, aspect) {
  const camera = new THREE.PerspectiveCamera(verticalFov(aspect), aspect, 0.1, 4000)
  camera.up.set(0, 0, 1)
  camera.position.set(shot.from.x, shot.from.y, shot.from.z)
  camera.lookAt(shot.at.x, shot.at.y, shot.at.z)
  camera.updateMatrixWorld()
  let [xs, ys] = [[Infinity, -Infinity], [Infinity, -Infinity]]
  const v = new THREE.Vector3()
  for (let i = 0; i < positions.length; i += 3) {
    v.set(positions[i], positions[i + 1], positions[i + 2]).project(camera)
    xs = [Math.min(xs[0], v.x), Math.max(xs[1], v.x)]
    ys = [Math.min(ys[0], v.y), Math.max(ys[1], v.y)]
  }
  return { xs, ys, across: (xs[1] - xs[0]) / 2, down: (ys[1] - ys[0]) / 2 }
}

const above = shot => Math.atan2(shot.from.z - shot.at.z, Math.hypot(shot.from.x - shot.at.x, shot.from.y - shot.at.y)) / deg(1)

test('a loop is seen from low down, 30° above its plane, from the side where the strip stands on its edge', () => {
  assert.equal(LOOP_ELEVATION, 30)
  for (const aspect of ASPECTS) {
    const shot = overviewOf(surface, positions, aspect)
    const seenFromCentre = Math.atan2(shot.from.z, Math.hypot(shot.from.x - CENTRE.x, shot.from.y - CENTRE.y)) / deg(1)
    assert.ok(Math.abs(seenFromCentre - 30) < 1e-9, `at ${aspect.toFixed(2)} it stands ${seenFromCentre}° above the ring's plane, seen from its centre`)
    assert.ok(Math.hypot(shot.at.x - CENTRE.x, shot.at.y - CENTRE.y) < 1e-6, 'it looks toward the ring\'s centre')
    assert.ok(above(shot) >= 30 && above(shot) < 42, `and a little further down, ${above(shot).toFixed(1)}°, to centre the ring`)
  }
  const shot = overviewOf(surface, positions, 16 / 9)
  // The roll is 21° + 180° × s / L, so the strip stands on its edge at s = 69/180 of the loop.
  const edge = surface.frameAt((69 / 180) * L)
  assert.ok(Math.abs(edge.up.z) < 1e-3, 'there it stands on its edge')
  const [toEdge, toCamera] = [Math.atan2(edge.at.y - R, edge.at.x), Math.atan2(shot.from.y - R, shot.from.x)]
  assert.ok(Math.abs(toEdge - toCamera) < deg(1), `the camera stands on that side: ${(toCamera / deg(1)).toFixed(1)}°, the edge at ${(toEdge / deg(1)).toFixed(1)}°`)
})

test('the ring fills the frame: on the canvas, most of the way across, centred up and down and near the middle across', () => {
  for (const aspect of ASPECTS) {
    const { xs, ys, across, down } = seen(overviewOf(surface, positions, aspect), aspect)
    assert.ok([...xs, ...ys].every(n => Math.abs(n) <= 1), `at ${aspect.toFixed(2)} every point is on the canvas: ${xs}, ${ys}`)
    assert.ok(Math.max(across, down) > 0.75, `at ${aspect.toFixed(2)} it fills ${(across * 100).toFixed(0)}% across, ${(down * 100).toFixed(0)}% down`)
    assert.ok(Math.abs(ys[0] + ys[1]) < 1e-3, `centred up and down: ${ys}`)
    // It turns about the ring's centre, so the side standing on its edge puts it a little off the middle across.
    assert.ok(Math.abs(xs[0] + xs[1]) < 0.15, `near the middle across: ${xs}`)
  }
  // On a wide canvas, a ring seen 30° above its plane fills most of the height too.
  const wide = seen(overviewOf(surface, positions, 16 / 9), 16 / 9)
  assert.ok(wide.across > 0.7 && wide.down > 0.7, `on 16:9 it fills ${(wide.across * 100).toFixed(0)}% across, ${(wide.down * 100).toFixed(0)}% down`)
})

test('an open path keeps its overview from above', () => {
  const p = path({ length: 200, closed: false, turn: s => (s > 50 && s < 150 ? Math.PI / 200 : 0) })
  const open = ribbon(p, { width: 30, thickness: 0.2 }).faces.positions
  assert.deepEqual(overviewOf(surfaceAlong(p), open, 16 / 9), overview(open, 16 / 9))
})

test('around, the camera circles the centre once over the range, at the overview\'s height and distance', () => {
  for (const aspect of [16 / 9, 9 / 16]) {
    const orbit = orbitOf(surface, positions, aspect)
    assert.deepEqual(orbitAt(orbit, 0), overviewOf(surface, positions, aspect), 'it starts at the overview')
    const start = orbitAt(orbit, 0)
    const out = shot => Math.hypot(shot.from.x - CENTRE.x, shot.from.y - CENTRE.y)
    const bearing = shot => Math.atan2(shot.from.y - CENTRE.y, shot.from.x - CENTRE.x)
    for (let turn = 0; turn <= 1; turn += 1 / 16) {
      const shot = orbitAt(orbit, turn)
      assert.ok(Math.abs(out(shot) - out(start)) < 1e-9 && Math.abs(shot.from.z - start.from.z) < 1e-9, `at ${turn} turns: the same distance and height`)
      assert.ok(Math.hypot(shot.at.x - CENTRE.x, shot.at.y - CENTRE.y, shot.at.z - start.at.z) < 1e-9, `at ${turn} turns: looking at the centre`)
      const turned = (((bearing(shot) - bearing(start)) / (2 * Math.PI)) % 1 + 1) % 1
      assert.ok(Math.min(Math.abs(turned - turn), Math.abs(turned - turn + 1), Math.abs(turned - turn - 1)) < 1e-9, `at ${turn} turns it has turned ${turned}, anticlockwise`)
      const { xs, ys } = seen(shot, aspect)
      assert.ok([...xs, ...ys].every(n => Math.abs(n) <= 1), `at ${turn} turns the whole ring is on the canvas`)
    }
    for (const k of ['from', 'at']) assert.ok(Math.hypot(orbitAt(orbit, 1)[k].x - start[k].x, orbitAt(orbit, 1)[k].y - start[k].y, orbitAt(orbit, 1)[k].z - start[k].z) < 1e-9, `one turn brings it home: ${k}`)
  }
  assert.equal(AROUND_SCROLL * 360, 3600, 'one turn is 3600 px of scrolling')
})
