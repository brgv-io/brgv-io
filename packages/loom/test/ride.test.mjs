import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three/webgpu'
import { RIDE, SETTLE, glideTo, smoothed, overview, path, rideAt, ribbon, surfaceAlong, verticalFov } from '../src/index.ts'

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const near = (a, b, what, within = 1e-6) => assert.ok(gap(a, b) < within, `${what}: ${JSON.stringify(a)} is ${gap(a, b)} from ${JSON.stringify(b)}`)
const same = (a, b, what) => ['from', 'at', 'up'].forEach(k => near(a[k], b[k], `${what}: ${k}`, 1e-4))
const deg = d => (d * Math.PI) / 180
const CAMERA = { behind: 30, height: 12, ahead: 40, lean: 0.6, glide: 0.2 }
const straight = surfaceAlong(path({ length: 200, closed: false }))
const circle = path({ length: 2 * Math.PI * 40, closed: true, turn: () => 1 / 40 })

test('the defaults are the provisional ones', () => {
  assert.deepEqual(RIDE, CAMERA)
})

test('on a straight the camera is behind and above the surface by the right amounts, looking ahead', () => {
  const shot = rideAt(straight, 100, CAMERA)
  near(shot.from, { x: 70, y: 0, z: 12 }, 'behind 30 m, 12 m up')
  near(shot.at, { x: 140, y: 0, z: 0 }, 'looking at the surface 40 m ahead')
  near(shot.up, { x: 0, y: 0, z: 1 }, 'upright')
})

test('on an open path the camera stops at the ends, carrying straight on past them', () => {
  same(rideAt(straight, -50, CAMERA), rideAt(straight, 0, CAMERA), 'before the start')
  same(rideAt(straight, 260, CAMERA), rideAt(straight, 200, CAMERA), 'after the end')
  near(rideAt(straight, 0, CAMERA).from, { x: -30, y: 0, z: 12 }, 'at the start it is behind it')
  near(rideAt(straight, 200, CAMERA).at, { x: 240, y: 0, z: 0 }, 'at the end it looks on past it')
})

test('on a closed path s wraps', () => {
  const loop = surfaceAlong(circle, () => deg(20))
  for (const s of [0, 17, 200]) same(rideAt(loop, s + circle.length, CAMERA), rideAt(loop, s, CAMERA), `at ${s} m and once round`)
  same(rideAt(loop, -10, CAMERA), rideAt(loop, circle.length - 10, CAMERA), 'before the start')
})

test('lean 0 keeps up as world up on a flat path, lean 1 leans with the surface', () => {
  const loop = surfaceAlong(circle, () => deg(25))
  const s = 100
  near(rideAt(loop, s, { ...CAMERA, lean: 0 }).up, { x: 0, y: 0, z: 1 }, 'lean 0')
  near(rideAt(loop, s, { ...CAMERA, lean: 1 }).up, loop.frameAt(s - CAMERA.behind).up, 'lean 1')
  const half = rideAt(loop, s, { ...CAMERA, lean: 0.6 }).up
  assert.ok(Math.abs(Math.acos(half.z) - deg(15)) < 1e-6, 'lean 0.6 tips it by 0.6 of the bank')
  near(rideAt(loop, s, CAMERA).from, (f => ({ x: f.at.x, y: f.at.y, z: f.at.z + 12 }))(loop.frameAt(s - 30)), 'and it sits straight above the path, not along the leaning surface\'s up')
})

test('the camera leans with the bank it sees, averaged smoothly, so its roll never follows one point', () => {
  // A straight with a 20° lean held only from 60 m to 70 m, easing in and out over 10 m: 4° per metre at its quickest.
  const bump = surfaceAlong(path({ length: 200, closed: false }), smoothed([{ long: 60, value: 0 }, { long: 10, value: deg(20) }, { long: 130, value: 0 }], 10))
  const roll = s => Math.atan2(rideAt(bump, s, CAMERA).up.y, rideAt(bump, s, CAMERA).up.z)
  let [most, steepest, jump] = [0, 0, 0]
  for (let s = 0; s + 0.5 <= 200; s += 0.25) {
    const [a, b, c] = [roll(s), roll(s + 0.25), roll(s + 0.5)]
    most = Math.max(most, Math.abs(a))
    steepest = Math.max(steepest, Math.abs(b - a) / 0.25)
    jump = Math.max(jump, Math.abs(c - 2 * b + a))
  }
  assert.ok(most < deg(4), `it leans at most ${(most * 180 / Math.PI).toFixed(2)}°, not the 12° one point's bank would give`)
  assert.ok(steepest < deg(0.25), `its roll changes by at most ${(steepest * 180 / Math.PI).toFixed(3)}° per metre`)
  assert.ok(jump < deg(0.01), 'and that change has no jumps')
  const from = rideAt(bump, 95, CAMERA).from
  assert.ok(Math.abs(from.y) < 1e-9 && Math.abs(from.z - 12) < 1e-9, 'it never swings sideways as the lean changes')
})

test('the glide reaches its target and settles, without overshooting', () => {
  let [s, t] = [0, 0]
  const seen = []
  while (s !== 100 && t < 2) {
    s = glideTo(s, 100, 1 / 60, 0.2, false)
    t += 1 / 60
    seen.push(s)
  }
  assert.equal(s, 100, 'it lands exactly on the target')
  assert.ok(t < 1, `in ${t.toFixed(2)} s`)
  assert.ok(seen[Math.round(0.2 * 60) - 1] > 94, 'most of the way in the glide time')
  assert.ok(seen.every((v, i) => v <= 100 && (i === 0 || v > seen[i - 1])), 'always moving on, never past it')
  assert.equal(glideTo(100 - SETTLE / 2, 100, 1 / 60, 0.2, false), 100, 'close enough is there')
  assert.equal(glideTo(50, 20, 1 / 60, 0.2, false) < 50, true, 'it glides back too')
})

test('with reduced motion, or no glide, the camera jumps', () => {
  assert.equal(glideTo(0, 350, 1 / 60, 0.2, true), 350)
  assert.equal(glideTo(0, 350, 1 / 60, 0, false), 350)
})

test('the overview fits the ribbon\'s points to the canvas, filling it across one side', () => {
  const p = path({ length: 200, closed: false, turn: s => (s > 50 && s < 150 ? Math.PI / 200 : 0) })
  const { positions } = ribbon(p, { width: 30, thickness: 0.2 }).faces
  for (const aspect of [16 / 9, 1, 9 / 16]) {
    const view = overview(positions, aspect)
    const camera = new THREE.PerspectiveCamera(verticalFov(aspect), aspect, 0.1, 4000)
    camera.up.set(0, 0, 1)
    camera.position.set(view.from.x, view.from.y, view.from.z)
    camera.lookAt(view.at.x, view.at.y, view.at.z)
    camera.updateMatrixWorld()
    let [xs, ys] = [[Infinity, -Infinity], [Infinity, -Infinity]]
    const v = new THREE.Vector3()
    for (let i = 0; i < positions.length; i += 3) {
      v.set(positions[i], positions[i + 1], positions[i + 2]).project(camera)
      xs = [Math.min(xs[0], v.x), Math.max(xs[1], v.x)]
      ys = [Math.min(ys[0], v.y), Math.max(ys[1], v.y)]
    }
    assert.ok([...xs, ...ys].every(n => Math.abs(n) <= 1), `at ${aspect.toFixed(2)} every point is on the canvas: ${xs}, ${ys}`)
    const fill = Math.max(xs[1] - xs[0], ys[1] - ys[0]) / 2
    assert.ok(fill > 0.94, `and it fills ${(fill * 100).toFixed(0)}% across one side`)
    assert.ok(Math.abs(xs[0] + xs[1]) < 1e-3 && Math.abs(ys[0] + ys[1]) < 1e-3, 'centred')
  }
})
