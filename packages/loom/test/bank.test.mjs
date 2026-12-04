import { test } from 'node:test'
import assert from 'node:assert/strict'
import { MAX_LEAN, MAX_ROW_ROLL, path, placeAt, problems, ribbon, smoothed, surfaceAlong } from '../src/index.ts'

const SIZE = { width: 30, thickness: 0.2 }
const deg = d => (d * Math.PI) / 180
const R = 200 / Math.PI
// 50 m straight, 100 m turning 90° left, 50 m straight; the bank ramps over 20 m at each end of the turn.
const ramp = (s, from, to) => Math.min(1, Math.max(0, (s - from) / (to - from)))
const leanIn = (s, lean) => lean * (ramp(s, 40, 60) - ramp(s, 140, 160))
const winding = (sign = 1) => path({ length: 200, closed: false, turn: s => (s > 50 && s < 150 ? sign / R : 0) })

const vertex = (mesh, i) => ({ x: mesh.positions[3 * i], y: mesh.positions[3 * i + 1], z: mesh.positions[3 * i + 2] })
const normal = (mesh, i) => ({ x: mesh.normals[3 * i], y: mesh.normals[3 * i + 1], z: mesh.normals[3 * i + 2] })
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
/** The top's vertices on the row nearest `s`: its left edge, centre and right edge. */
const edges = (made, s) => {
  const row = made.rows.reduce((best, r, i) => (Math.abs(r - s) < Math.abs(made.rows[best] - s) ? i : best), 0)
  const at = j => vertex(made.faces, row * made.columns + j)
  const [right, left] = [at(0), at(made.columns - 1)]
  return { right, left, centre: { x: (right.x + left.x) / 2, y: (right.y + left.y) / 2, z: (right.z + left.z) / 2 }, s: made.rows[row] }
}

test('a positive bank lowers the left side: on a left turn the surface leans into it, the centre stays on the path', () => {
  const p = winding(1)
  const made = ribbon(p, { ...SIZE, bank: s => leanIn(s, deg(20)) })
  const { left, centre, right, s } = edges(made, 100)
  assert.ok(left.z < -4 && right.z > 4, `the left edge is lower: ${left.z.toFixed(2)} m against ${right.z.toFixed(2)} m`)
  assert.ok(Math.abs(left.z + 15 * Math.sin(deg(20))) < 1e-3, 'by half the width × sin(lean)')
  assert.ok(gap(centre, p.frameAt(s).at) < 1e-4, 'the centre line stays on the path')
})

test('on a right turn a negative bank leans into it: the right side is lower', () => {
  const made = ribbon(winding(-1), { ...SIZE, bank: s => leanIn(s, -deg(20)) })
  const { left, right } = edges(made, 100)
  assert.ok(right.z < -4 && left.z > 4, `the right edge is lower: ${right.z.toFixed(2)} m against ${left.z.toFixed(2)} m`)
})

test('the lean is 0 on the straights and eases in and out', () => {
  const made = ribbon(winding(1), { ...SIZE, bank: s => leanIn(s, deg(20)) })
  for (const s of [0, 20, 38, 162, 180, 200]) {
    const { left, right } = edges(made, s)
    assert.ok(Math.abs(left.z) < 1e-6 && Math.abs(right.z) < 1e-6, `flat at ${s} m`)
  }
  const tilt = s => (({ left, right }) => Math.atan2(right.z - left.z, Math.hypot(right.x - left.x, right.y - left.y)))(edges(made, s))
  const easing = [40, 44, 48, 52, 56, 60].map(tilt)
  assert.ok(easing.every((t, i) => i === 0 || t > easing[i - 1]), `it grows over the ease: ${easing.map(t => (t * 180 / Math.PI).toFixed(1)).join(', ')}°`)
  assert.ok(Math.abs(tilt(100) - deg(20)) < 1e-3, 'and holds through the turn')
})

test('every vertex lies at its address on the leaning surface, and its uv is unchanged', () => {
  const p = winding(1)
  const bank = s => leanIn(s, deg(30))
  const made = ribbon(p, { ...SIZE, bank })
  const surface = surfaceAlong(p, bank)
  for (let i = 0; i < made.rows.length * made.columns; i += 5) {
    const [u, v] = [made.faces.uvs[2 * i], made.faces.uvs[2 * i + 1]]
    assert.ok(gap(vertex(made.faces, i), placeAt(surface, { path: 'main', s: u, across: v }).at) < 1e-4, `vertex ${i} lies at its address`)
    assert.ok(Math.abs(dot(normal(made.faces, i), surface.frameAt(u).left)) < 1e-6, `vertex ${i}'s normal is square to the surface's across`)
  }
  const flat = ribbon(p, SIZE)
  assert.deepEqual([...made.faces.uvs.slice(0, 12)], [...flat.faces.uvs.slice(0, 12)])
})

test('every triangle of a banked ribbon faces the way its normals point', () => {
  const made = ribbon(winding(1), { ...SIZE, bank: s => leanIn(s, deg(45)) })
  for (const mesh of [made.faces, made.sides]) {
    for (let t = 0; t < mesh.indices.length; t += 3) {
      const [a, b, c] = [0, 1, 2].map(k => vertex(mesh, mesh.indices[t + k]))
      const n = { x: (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y), y: (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z), z: (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) }
      if (Math.hypot(n.x, n.y, n.z) < 1e-9) continue
      assert.ok(dot(n, normal(mesh, mesh.indices[t])) > 0, `triangle ${t / 3} faces away from its normal`)
    }
  }
})

test('a banked closed loop still closes with no seam', () => {
  const circle = path({ length: 2 * Math.PI * 40, closed: true, turn: () => 1 / 40 })
  const made = ribbon(circle, { ...SIZE, bank: () => deg(20) })
  const { columns } = made
  const last = made.rows.length - 1
  for (const side of [0, 1]) {
    const base = side * made.rows.length * columns
    for (let j = 0; j < columns; j++) {
      assert.equal(gap(vertex(made.faces, base + last * columns + j), vertex(made.faces, base + j)), 0)
      assert.ok(gap(normal(made.faces, base + last * columns + j), normal(made.faces, base + j)) < 1e-6)
    }
  }
  const { left, right } = edges(made, 100)
  assert.ok(left.z < right.z, 'and leans into its left turn all the way round')
  assert.deepEqual(problems(circle, { width: 30, bank: () => deg(20) }), [])
})

test('the fold check measures the half-width as seen from above: (width / 2) × cos(lean)', () => {
  // A 14 m radius: too tight for a flat 30 m surface (15 m), and for one leaning 20° (14.1 m), not for 30° (13 m).
  const tight = path({ length: 100, closed: false, turn: s => (s >= 40 && s < 40 + 7 * Math.PI ? 1 / 14 : 0) })
  assert.deepEqual(problems(tight, { width: 30 }), ['At 40 m the path bends with a 14 m radius; a 30 m wide surface needs at least 15 m.'])
  assert.deepEqual(problems(tight, { width: 30, bank: () => deg(20) }), ['At 40 m the path bends with a 14 m radius; a 30 m wide surface leaning 20° needs at least 14 m.'])
  assert.deepEqual(problems(tight, { width: 30, bank: () => deg(30) }), [])
})

test('a lean above 75° is named where it leans most', () => {
  assert.equal(Math.round((MAX_LEAN * 180) / Math.PI), 75)
  const p = winding(1)
  assert.deepEqual(problems(p, { width: 30, bank: s => leanIn(s, deg(70)) }), [])
  assert.deepEqual(problems(p, { width: 30, bank: s => leanIn(s, -deg(80)) }), ['At 60 m the surface leans 80°; it may lean at most 75°.'])
})

test('rows come close enough where the lean changes that no row rolls more than half a degree from the last', () => {
  const bank = smoothed([{ long: 50, value: 0 }, { long: 100, value: deg(20) }, { long: 50, value: 0 }], 40)
  const made = ribbon(winding(1), { ...SIZE, bank })
  const most = Math.max(...made.rows.slice(1).map((s, i) => Math.abs(bank(s) - bank(made.rows[i]))))
  assert.ok(most <= MAX_ROW_ROLL + 1e-9, `at most ${(most * 180 / Math.PI).toFixed(3)}° between rows`)
  assert.equal(Math.round((MAX_ROW_ROLL * 180) / Math.PI * 10) / 10, 0.5)
})
