import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_ROW_ROLL, path, problems, rideAt, rideLength, ribbon, roughness, surfaceAlong } from '../src/index.ts'

// A flat circle whose surface, not its path, is twisted: the centre line stays level and only the ribbon rolls.
const RADIUS = 80
const LENGTH = 2 * Math.PI * RADIUS
const circle = path({ length: LENGTH, closed: true, turn: () => 1 / RADIUS })
const halfTwist = s => (Math.PI * s) / LENGTH
const fullTwist = s => (2 * Math.PI * s) / LENGTH
const SIZE = { width: 30, thickness: 0.2 }
const CAMERA = { behind: 30, height: 12, ahead: 40, lean: 0.6, glide: 0.2 }

const deg = d => (d * Math.PI) / 180
const point = (mesh, i) => ({ x: mesh.positions[3 * i], y: mesh.positions[3 * i + 1], z: mesh.positions[3 * i + 2] })
const normal = (mesh, i) => ({ x: mesh.normals[3 * i], y: mesh.normals[3 * i + 1], z: mesh.normals[3 * i + 2] })
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z

test('the twist rolls the surface, not the path: the centre line stays flat and the surface turns over by the twist', () => {
  const along = surfaceAlong(circle, undefined, halfTwist)
  assert.equal(along.swaps, true)
  for (const s of [0, LENGTH / 4, LENGTH / 2, (3 * LENGTH) / 4]) {
    assert.ok(Math.abs(circle.frameAt(s).at.z) < 1e-9, `the path is level at ${s} m`)
    const f = along.frameAt(s)
    assert.ok(Math.abs(Math.acos(Math.max(-1, Math.min(1, f.up.z))) - halfTwist(s)) < 1e-9, `rolled ${halfTwist(s)} at ${s} m`)
  }
  assert.ok(Math.abs(along.frameAt(LENGTH / 2).up.z) < 1e-9, 'standing on its edge half way round')
})

test('a surface twisted half a turn on a closed path meets itself with no seam: the top runs on into the underside, lanes mirrored', () => {
  const made = ribbon(circle, { ...SIZE, twist: halfTwist })
  const { columns, faces, sides } = made
  const rows = made.rows.length
  const last = rows - 1
  assert.ok(made.swapped)
  assert.equal(made.top, 0.1, 'the body is centred on the path, so the top meets the underside')
  for (let j = 0; j < columns; j++) {
    const mirrored = columns - 1 - j
    assert.ok(gap(point(faces, last * columns + j), point(faces, rows * columns + mirrored)) < 1e-6, `column ${j}: the top's end is the underside's start`)
    assert.ok(gap(point(faces, rows * columns + last * columns + j), point(faces, mirrored)) < 1e-6, `column ${j}: the underside's end is the top's start`)
    assert.ok(dot(normal(faces, last * columns + j), normal(faces, rows * columns + mirrored)) > 1 - 1e-6, `column ${j}: and faces the same way`)
    assert.equal(faces.uvs[2 * (last * columns + j)], Math.fround(LENGTH), 'the top ends at the full length')
    assert.equal(faces.uvs[2 * (rows * columns + mirrored)], 0, 'the underside starts at 0')
    assert.ok(Math.abs(faces.uvs[2 * (last * columns + j) + 1] + faces.uvs[2 * (rows * columns + mirrored) + 1]) < 1e-6, 'across is mirrored, so the lanes line up')
  }
  // Each side is a strip of 2 vertices a row; the left side's end is the right side's start, upside down.
  const side = (k, i, lower) => point(sides, k * 2 * rows + 2 * i + lower)
  for (const lower of [0, 1]) assert.ok(gap(side(0, last, lower), side(1, 0, 1 - lower)) < 1e-6, 'the left edge runs on into the right edge')
})

test('a full twist closes with no swap: the top\'s end is its own start', () => {
  const made = ribbon(circle, { ...SIZE, twist: fullTwist })
  const { columns, faces } = made
  const last = made.rows.length - 1
  assert.equal(made.swapped, false)
  assert.equal(made.top, 0)
  assert.equal(surfaceAlong(circle, undefined, fullTwist).swaps, false)
  for (let j = 0; j < columns; j++) {
    assert.ok(gap(point(faces, last * columns + j), point(faces, j)) < 1e-6, `column ${j} meets itself`)
    assert.ok(dot(normal(faces, last * columns + j), normal(faces, j)) > 1 - 1e-6)
    assert.equal(faces.uvs[2 * (last * columns + j) + 1], faces.uvs[2 * j + 1], 'the lanes are not mirrored')
  }
})

test('rows come close enough that a twist never shows as facets', () => {
  const quick = s => (4 * Math.PI * s) / LENGTH
  const along = surfaceAlong(circle, undefined, quick)
  const rows = ribbon(circle, { ...SIZE, twist: quick }).rows
  for (let i = 0; i + 1 < rows.length; i++) assert.ok(Math.abs(along.rollAt(rows[i + 1]) - along.rollAt(rows[i])) <= MAX_ROW_ROLL + 1e-9, `rows ${i} and ${i + 1}`)
})

test('the twist counts toward the roll\'s smoothness, with the lean, across the join too', () => {
  assert.deepEqual(roughness(circle, () => deg(10), {}, halfTwist), [], 'a steady half twist on a steady lean is smooth, even where it closes')
  const quick = s => (3 * Math.PI * s) / 400
  const short = path({ length: 400, closed: true, turn: () => (2 * Math.PI) / 400 })
  const found = roughness(short, undefined, {}, quick)
  assert.equal(found.length, 1)
  assert.match(found[0], /^At \d+ m the roll changes too fast: by 1\.4° per metre; at most 1° per metre\.$/, 'three half twists in 400 m turn 1.35° per metre')
  assert.deepEqual(roughness(short, undefined, { lean: deg(1.4) }, quick), [], 'and is fine within a looser limit')
})

test('a closed path\'s twist must turn whole half turns in a lap', () => {
  const found = problems(circle, { width: 30, twist: s => (0.7 * Math.PI * s) / LENGTH })
  assert.deepEqual(found, ['The path is closed, but its twist turns the surface 126° in a lap; it must be a whole number of half turns, 180° each.'])
  assert.deepEqual(problems(circle, { width: 30, twist: halfTwist }), [])
})

test('the fold check uses the half-width seen from above: a surface rolled towards its edge cannot fold', () => {
  // A bend of 12 m radius under a 30 m wide surface: flat, its inside edge folds over itself.
  const arc = path({ length: 30, closed: false, turn: () => 1 / 12 })
  const at = roll => problems(arc, { width: 30, twist: () => deg(roll) })
  assert.match(at(0)[0], /a 30 m wide surface needs at least 15 m\.$/)
  assert.match(at(30)[0], /a 30 m wide surface leaning 30° needs at least 13 m\.$/)
  assert.deepEqual(at(60), [], 'rolled 60°, it reaches 7.5 m across')
  assert.deepEqual(at(90), [], 'on its edge it reaches nothing across')
  assert.match(at(150)[0], /leaning 30° needs at least 13 m\.$/, 'past 90° it reaches as far as at 30°')
  assert.match(at(-150)[0], /leaning 30°/)
  // The lean and the twist add: 20° of lean and 40° of twist tip it 60°.
  assert.deepEqual(problems(arc, { width: 30, bank: () => deg(20), twist: () => deg(40) }), [])
})

test('the twist is not a lean: only the lean is held to the steepest lean', () => {
  const arc = path({ length: 200, closed: false, turn: () => 1 / 100 })
  assert.deepEqual(problems(arc, { width: 30, twist: s => (Math.PI * s) / 200 }), [], 'rolling right over is no steep lean')
  assert.match(problems(arc, { width: 30, bank: () => deg(80) })[0], /the surface leans 80°/)
})

test('the ride follows the twist fully and comes back to its start on the same face after two laps', () => {
  const along = surfaceAlong(circle, () => deg(15), halfTwist)
  assert.equal(rideLength(along), 2 * LENGTH)
  assert.equal(rideLength(surfaceAlong(circle, () => deg(15), fullTwist)), LENGTH)
  assert.equal(rideLength(surfaceAlong(circle)), LENGTH)
  const near = (a, b, what, within = 1e-6) => ['from', 'at', 'up'].forEach(k => assert.ok(gap(a[k], b[k]) < within, `${what}: ${k} is ${gap(a[k], b[k])} off`))
  for (const s of [0, 100, 321]) {
    const here = rideAt(along, s, CAMERA)
    near(rideAt(along, s + 2 * LENGTH, CAMERA), here, `${s} m and two laps on`)
    near(rideAt(along, s - 2 * LENGTH, CAMERA), here, `${s} m and two laps back`)
    const other = rideAt(along, s + LENGTH, CAMERA)
    assert.ok(dot(other.up, here.up) < -0.99, `one lap on, at ${s} m, the camera is on the other face, upside down`)
    const centre = circle.frameAt(s - CAMERA.behind).at
    assert.ok(gap({ x: (other.from.x + here.from.x) / 2, y: (other.from.y + here.from.y) / 2, z: (other.from.z + here.from.z) / 2 }, centre) < 1e-6, 'mirrored through the path')
  }
  // No jump anywhere, the join included: a centimetre of ride moves the camera about a centimetre.
  for (const s of [LENGTH - 0.005, 2 * LENGTH - 0.005, 2 * LENGTH + 37]) {
    const [a, b] = [rideAt(along, s, CAMERA), rideAt(along, s + 0.01, CAMERA)]
    assert.ok(gap(a.from, b.from) < 0.02 && gap(a.up, b.up) < 1e-3, `smooth at ${s} m`)
  }
})

test('the camera stays upright on the face it rides, leaning only by its share of the lean', () => {
  const along = surfaceAlong(circle, () => deg(20), halfTwist)
  for (let s = 0; s < 2 * LENGTH; s += 37) {
    const shot = rideAt(along, s, CAMERA)
    const face = along.frameAt(s - CAMERA.behind)
    const above = dot({ x: shot.from.x - face.at.x, y: shot.from.y - face.at.y, z: shot.from.z - face.at.z }, face.up)
    assert.ok(above > 10, `at ${s} m it is ${above} m above the face it rides`)
    const tilt = Math.acos(Math.min(1, dot(shot.up, face.up)))
    assert.ok(Math.abs(tilt - deg(20) * 0.4) < 1e-6, `at ${s} m its up is off the face's by 0.4 of the lean: ${(tilt * 180) / Math.PI}°`)
  }
})

test('a surface that turns over is lit from below too: a share of the light, bounced back from opposite the sun', async () => {
  const THREE = await import('three/webgpu')
  const { LIGHT, light } = await import('../src/index.ts')
  const scene = new THREE.Scene()
  const remove = light({ three: THREE, scene }, 1, LIGHT.bounce)
  const [sky, sun, bounce] = scene.children
  assert.equal(scene.children.length, 3)
  assert.equal(sky.groundColor.r, LIGHT.bounce, 'the sky lights faces turned to the ground by the same share')
  assert.ok(Math.abs(bounce.intensity - sun.intensity * LIGHT.bounce) < 1e-9)
  assert.deepEqual(bounce.position.toArray(), sun.position.toArray().map(v => -v))
  remove()
  assert.equal(scene.children.length, 0)
  light({ three: THREE, scene })
  assert.equal(scene.children.length, 2, 'by default nothing comes from below')
  assert.equal(scene.children[0].groundColor.r, 0)
})
