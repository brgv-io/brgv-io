import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three/webgpu'
import { MAX_ROW_TURN, cellAt, cellDistance, lookOf, makeRibbon, onLine, path, problems, ribbon, rowsOf, segmentCount, segmentLength } from '../src/index.ts'

const R = 200 / Math.PI
const winding = path({ length: 200, closed: false, turn: s => (s > 50 && s < 150 ? 1 / R : 0) })
const circle = path({ length: 2 * Math.PI * 40, closed: true, turn: () => 1 / 40 })
const mobiusLength = 2 * Math.PI * 40
const roll = s => (Math.PI * s) / mobiusLength
const mobius = path({ length: mobiusLength, closed: true, turn: s => Math.cos(roll(s)) / 40, climb: s => -Math.sin(roll(s)) / 40, twist: () => Math.PI / mobiusLength })
const SIZE = { width: 30, thickness: 0.2 }
// loom has no skins of its own, so the tests use segments like the tile: 10 m long, 1 m corners, a 0.1 m line.
const SKIN = { kind: 'segments', length: 10, lanes: 3, cornerRadius: 1, line: 0.1, swatch: 'top' }

const vertex = (mesh, i) => ({ x: mesh.positions[3 * i], y: mesh.positions[3 * i + 1], z: mesh.positions[3 * i + 2] })
const normal = (mesh, i) => ({ x: mesh.normals[3 * i], y: mesh.normals[3 * i + 1], z: mesh.normals[3 * i + 2] })
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const range = (values, step, offset) => {
  let [min, max] = [Infinity, -Infinity]
  for (let i = offset; i < values.length; i += step) [min, max] = [Math.min(min, values[i]), Math.max(max, values[i])]
  return [min, max].map(v => +v.toFixed(4))
}

test('every vertex\'s uv is its address: u runs from 0 to the length, v from −width/2 to +width/2', () => {
  const made = ribbon(winding, SIZE)
  for (const mesh of [made.faces, made.sides]) {
    assert.deepEqual(range(mesh.uvs, 2, 0), [0, 200])
    assert.deepEqual(range(mesh.uvs, 2, 1), [-15, 15])
  }
  for (let i = 0; i < made.rows.length * made.columns; i += 7) {
    const [u, v] = [made.faces.uvs[2 * i], made.faces.uvs[2 * i + 1]]
    const f = winding.frameAt(u)
    const expected = { x: f.at.x + v * f.left.x, y: f.at.y + v * f.left.y, z: 0 }
    assert.ok(gap(vertex(made.faces, i), expected) < 1e-4, `vertex ${i} lies at its address`)
  }
})

test('the top lies on the path and the underside the thickness below it, flat', () => {
  const made = ribbon(winding, SIZE)
  const top = made.rows.length * made.columns
  assert.deepEqual(range(made.faces.positions.subarray(0, 3 * top), 3, 2), [0, 0])
  assert.deepEqual(range(made.faces.positions.subarray(3 * top), 3, 2), [-0.2, -0.2])
  assert.deepEqual([made.bounds.min.z, made.bounds.max.z].map(v => +v.toFixed(4)), [-0.2, 0])
  assert.equal(made.top, 0)
})

test('rows come closer where the path bends', () => {
  const rows = rowsOf(winding)
  assert.deepEqual([rows[0], rows.at(-1)], [0, 200])
  const gaps = rows.slice(1).map((s, i) => [rows[i], s - rows[i]])
  const straight = Math.max(...gaps.filter(([s]) => s < 48).map(([, g]) => g))
  const bend = Math.max(...gaps.filter(([s]) => s > 52 && s < 148).map(([, g]) => g))
  assert.ok(bend < straight, `${bend} m apart on the bend, ${straight} m on the straight`)
  assert.ok(bend / R <= MAX_ROW_TURN + 0.25 / R, 'at most a degree between rows on the bend')
})

test('every triangle faces the way its normals point', () => {
  for (const [name, p] of [['winding', winding], ['circle', circle], ['mobius', mobius]]) {
    const made = ribbon(p, SIZE)
    for (const [part, mesh] of [['faces', made.faces], ['sides', made.sides]]) {
      for (let t = 0; t < mesh.indices.length; t += 3) {
        const [a, b, c] = [0, 1, 2].map(k => vertex(mesh, mesh.indices[t + k]))
        const n = { x: (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y), y: (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z), z: (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) }
        const m = normal(mesh, mesh.indices[t])
        if (Math.hypot(n.x, n.y, n.z) < 1e-9) continue
        assert.ok(n.x * m.x + n.y * m.y + n.z * m.z > 0, `${name} ${part}: triangle ${t / 3} faces away from its normal`)
      }
    }
  }
})

test('a closed ribbon has no seam: its last row lies on its first', () => {
  const made = ribbon(circle, SIZE)
  const { columns } = made
  const last = made.rows.length - 1
  assert.ok(!made.swapped)
  for (const side of [0, 1]) {
    const base = side * made.rows.length * columns
    for (let j = 0; j < columns; j++) assert.equal(gap(vertex(made.faces, base + last * columns + j), vertex(made.faces, base + j)), 0)
  }
})

test('a twisted closed ribbon meets itself with left and right swapped: the top runs on into the underside', () => {
  const made = ribbon(mobius, SIZE)
  const { columns } = made
  const rows = made.rows.length
  const last = rows - 1
  assert.ok(made.swapped)
  assert.equal(made.top, 0.1, 'the body is centred on the path')
  for (let j = 0; j < columns; j++) {
    const topEnd = vertex(made.faces, last * columns + j)
    const underStart = vertex(made.faces, rows * columns + (columns - 1 - j))
    assert.ok(gap(topEnd, underStart) < 1e-5, `column ${j}: the top's end meets the underside's start`)
    assert.ok(gap(vertex(made.faces, rows * columns + last * columns + j), vertex(made.faces, columns - 1 - j)) < 1e-5, `column ${j}: the underside's end meets the top's start`)
    assert.equal(made.faces.uvs[2 * (last * columns + j) + 1], -made.faces.uvs[2 * (rows * columns + columns - 1 - j) + 1], 'across is mirrored, so the lanes line up')
  }
  const n = normal(made.faces, last * columns)
  const m = normal(made.faces, rows * columns + columns - 1)
  assert.ok(n.x * m.x + n.y * m.y + n.z * m.z > 0.999, 'and faces the same way there')
  assert.deepEqual(problems(mobius, SIZE), [])
})

test('the segment count is a whole number, as near 10 m segments as fits', () => {
  assert.equal(segmentCount({ length: 300 }, SKIN), 30)
  assert.equal(segmentCount({ length: 304.9 }, SKIN), 30)
  assert.equal(segmentCount({ length: 305.1 }, SKIN), 31)
  assert.equal(segmentCount({ length: 3 }, SKIN), 1)
  for (const length of [17, 251.3, 1000.01]) {
    const n = segmentCount({ length }, SKIN)
    assert.ok(Number.isInteger(n) && n >= 1)
    assert.ok(Math.abs(segmentLength({ length }, SKIN) * n - length) < 1e-9)
  }
})

test('cellAt names the segment along and the lane across, lane 0 on the left', () => {
  const p = { length: 300, closed: false }
  assert.deepEqual(cellAt(p, 30, SKIN, { path: 'main', s: 0, across: 14 }), { segment: 0, lane: 0 })
  assert.deepEqual(cellAt(p, 30, SKIN, { path: 'main', s: 125, across: 0 }), { segment: 12, lane: 1 })
  assert.deepEqual(cellAt(p, 30, SKIN, { path: 'main', s: 300, across: -15 }), { segment: 29, lane: 2 })
  assert.equal(cellAt(p, 30, SKIN, { path: 'main', s: 10, across: 15.1 }), null)
  assert.equal(cellAt(p, 30, SKIN, { path: 'main', s: 301, across: 0 }), null)
  assert.deepEqual(cellAt({ length: 300, closed: true }, 30, SKIN, { path: 'main', s: 305, across: 0 }), { segment: 0, lane: 1 }, 'a closed path wraps')
})

test('a cell\'s line runs just inside its rounded rectangle, 0.1 m wide, round 1 m corners', () => {
  const d = (along, across) => cellDistance(along, across, 10, 10, 1)
  assert.equal(+d(5, 0).toFixed(9), 0)
  assert.ok(onLine(d(4.95, 0), SKIN) && onLine(d(0, -4.92), SKIN))
  assert.ok(!onLine(d(4.85, 0), SKIN) && !onLine(d(0, 0), SKIN))
  assert.ok(+d(5, 5).toFixed(6) === +(Math.SQRT2 - 1).toFixed(6), 'the corner itself is outside: a small diamond where four cells meet')
  const arc = (k, from) => [4 + (1 - from) * Math.SQRT1_2, 4 + (1 - from) * Math.SQRT1_2].map(v => v * k)
  assert.ok(onLine(d(...arc(1, 0.05)), SKIN) && !onLine(d(...arc(1, 0.2)), SKIN))
})

test('makeRibbon draws the faces with the skin and the sides in the edge finish, and disposes cleanly', () => {
  const scene = new THREE.Scene()
  const colours = { top: '#0a0a0a' }
  const drawn = makeRibbon({ three: THREE, scene }, ribbon(winding, SIZE), SKIN, role => colours[role])
  const [faces, sides] = drawn.object.children
  assert.deepEqual(drawn.object.children.map(m => m.name), ['ribbon faces', 'ribbon sides'])
  assert.ok(faces.material.isMeshStandardNodeMaterial && faces.material.colorNode, 'the skin is a node material')
  assert.equal(`#${sides.material.color.getHexString()}`, lookOf(colours.top).edge.colour)
  assert.equal(sides.material.roughness, lookOf(colours.top).edge.roughness)
  assert.ok(faces.geometry.getAttribute('stretch') && faces.geometry.getAttribute('uv'))
  scene.add(drawn.object)
  drawn.dispose()
  assert.equal(drawn.object.parent, null)
})
