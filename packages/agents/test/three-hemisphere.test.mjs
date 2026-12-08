import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hemisphere, pressOf, top0, topOf } from '../src/three-shapes/hemisphere.ts'
import { shapeFrame } from '../src/agent-shape.ts'
import { loopOf } from '../src/play.ts'
import looks from '../src/looks.json' with { type: 'json' }

const solid = hemisphere.build()
const count = solid.base.length / 3
const point = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]
const numbers = (d) => (d.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number)
const extent = (pts, k) => Math.max(...pts.map((p) => p[k])) - Math.min(...pts.map((p) => p[k]))
const volume = (a) => {
  let v = 0
  for (let t = 0; t < solid.index.length; t += 3) {
    const [p, q, r] = [0, 1, 2].map((k) => point(a, solid.index[t + k]))
    v += p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])
  }
  return v / 6
}
const lola = { body: 'slime', rotateX: 0, rotateY: 0, rotateZ: 0 }
const pressed = (high, m = lola) => {
  const out = new Float32Array(solid.base.length)
  hemisphere.press(out, solid, { frame: {}, m, high, diving: false, cut: null })
  return Array.from({ length: count }, (_, i) => point(out, i))
}

// One surface, closed, with no point doubled where it closes: so its normals, worked out from it, show no seam.
test('the hemisphere is one closed surface with no point doubled', () => {
  const seen = new Set()
  for (let i = 0; i < count; i++) {
    const key = point(solid.base, i).map((n) => n.toFixed(5)).join(' ')
    assert.ok(!seen.has(key), `point ${i} doubled at ${key}`)
    seen.add(key)
  }
  const edges = new Map()
  for (let t = 0; t < solid.index.length; t += 3) {
    for (let k = 0; k < 3; k++) {
      const [a, b] = [solid.index[t + k], solid.index[t + ((k + 1) % 3)]]
      const key = `${a} ${b}`
      assert.ok(!edges.has(key), `edge ${key} twice the same way`)
      edges.set(key, true)
    }
  }
  for (const key of edges.keys()) {
    const [a, b] = key.split(' ')
    assert.ok(edges.has(`${b} ${a}`), `edge ${key} open`)
  }
  // Wound outward, as the sphere's: its volume is positive, a little under the whole dome's for its rounded rim.
  const v = volume(solid.base)
  assert.ok(v > 0.95 * (2 / 3) * Math.PI * 1.24 ** 3 && v < (2 / 3) * Math.PI * 1.24 ** 3, `volume ${v}`)
})

// Seen through the SVG's camera, the 3D solid is the SVG's picture: as wide and as tall, its face where the SVG's is.
test('the hemisphere is the SVG’s solid, seen as the SVG sees it', () => {
  const view = { x: 0, y: 1.5, d: 5 }
  const seen = Array.from({ length: count }, (_, i) => {
    const [x, y, z] = point(solid.base, i)
    const k = view.d / (view.d - z)
    return [view.x + (x - view.x) * k, view.y + (y - view.y) * k]
  })
  const unit = 1000
  const svg = shapeFrame('hemisphere', { x: 0, y: 0, w: 2 * unit, h: 2 * unit }, unit)
  const n = numbers(svg.outline)
  const xs = n.filter((_, i) => i % 2 === 0)
  const ys = n.filter((_, i) => i % 2 === 1)
  const [w, h] = [(Math.max(...xs) - Math.min(...xs)) / unit, (Math.max(...ys) - Math.min(...ys)) / unit]
  assert.ok(Math.abs(extent(seen, 0) - w) < 0.01, `as wide: ${extent(seen, 0)} against ${w}`)
  assert.ok(Math.abs(extent(seen, 1) - h) < 0.01, `as tall: ${extent(seen, 1)} against ${h}`)
  assert.ok(Math.abs(top0({ x: 0, y: 0, z: 0 }) - h) < 1e-9)
  // Its face's patch: the SVG's front, as wide across as the SVG lays it there.
  const front = (() => {
    let best = 0
    for (let i = 0; i < count; i++) if (solid.rest[i * 3 + 2] > 0 && Math.hypot(solid.rest[i * 3], solid.rest[i * 3 + 1]) < Math.hypot(solid.rest[best * 3], solid.rest[best * 3 + 1])) best = i
    return best
  })()
  const [fx, fy, fz] = point(solid.base, front)
  const k = view.d / (view.d - fz)
  assert.ok(Math.abs(k - svg.face.a) < 0.02, `face across ${k} against ${svg.face.a}`)
  assert.ok(Math.abs(fx) < 1e-6 && fy > -0.2 && fy < 0 && solid.rest[front * 3 + 2] > 0.99)
  // Its face is on its front alone: as far out as a face reaches (the SVG's `reach`, 0.77 of a head, and its brows
  // over it), what of the canvas is laid where it faces the patch's way is on its front, over its base.
  for (let i = 0; i < count; i++) {
    const [, y, z] = point(solid.base, i)
    const [u, v, w] = point(solid.rest, i)
    if (w > 0 && Math.hypot(u, v) < 0.9) assert.ok(z > 0 && y > -0.62, `face off its front at ${i}`)
  }
})

test('unpressed, it is the solid, its base where the SVG’s picture stands lowest', () => {
  for (const high of [1, 1.5, 3]) {
    const pts = pressed(high)
    const base = Array.from({ length: count }, (_, i) => point(solid.base, i))
    const lift = topOf(high) - top0({ x: 0, y: 0, z: 0 })
    assert.ok(Math.abs(Math.min(...pts.map((p) => p[1])) - (-high + lift)) < 1e-5)
    pts.forEach((p, i) => {
      assert.ok(Math.abs(p[0] - base[i][0]) < 1e-5 && Math.abs(p[2] - base[i][2]) < 1e-5)
      assert.ok(Math.abs(p[1] - base[i][1] - (-high + lift + 0.62)) < 1e-5)
    })
  }
})

test('resting, its weight presses it onto the floor: flatter and wider, slime pooling most, its volume kept', () => {
  const whole = volume(solid.base)
  let was = { tall: 1.24, wide: 2.48 }
  // Lola settles to about 0.5 (her Weight), and breathes between it and 0.58; over about 0.9 it is lifted.
  for (const high of [0.85, 0.75, 0.58, 0.5, 0.3]) {
    const pts = pressed(high)
    assert.ok(Math.abs(Math.min(...pts.map((p) => p[1])) + high) < 1e-5, `on the floor at ${high}`)
    const flat = new Float32Array(pts.flat())
    assert.ok(Math.abs(volume(flat) / whole - 1) < 0.005, `volume at ${high}: ${volume(flat) / whole}`)
    const [tall, wide] = [extent(pts, 1), extent(pts, 0)]
    assert.ok(tall < was.tall && wide > was.wide, `at ${high}: ${tall} tall, ${wide} wide`)
    assert.ok(Math.abs(tall / 1.24 - pressOf(high, { x: 0, y: 0, z: 0 }).squash) < 1e-3)
    was = { tall, wide }
  }
  // Pressed as far, slime pools more than a ball: it spreads wider low down, and its shoulders sink lower.
  const shape = (m) => {
    const pts = pressed(0.5, m)
    const wide = Math.max(...pts.map((p) => Math.hypot(p[0], p[2])))
    return { wide, shoulder: Math.max(...pts.filter((p) => Math.hypot(p[0], p[2]) > wide / 2).map((p) => p[1])) }
  }
  const [slime, ball] = [shape(lola), shape({ ...lola, body: 'ball' })]
  assert.ok(slime.wide > ball.wide && slime.shoulder < ball.shoulder, JSON.stringify({ slime, ball }))
})

test('turned, it still rests on the floor, its volume kept', () => {
  const whole = volume(solid.base)
  for (const m of [{ ...lola, rotateX: 30 }, { ...lola, rotateY: 45, rotateZ: -20 }]) {
    const pts = pressed(0.5, m)
    assert.ok(Math.abs(Math.min(...pts.map((p) => p[1])) + 0.5) < 1e-5)
    assert.ok(Math.abs(volume(new Float32Array(pts.flat())) / whole - 1) < 0.005)
  }
})

// `three.ts` stands it where its face's patch is; turned, that is off its middle, and its body still stands where the
// SVG's does: its middle under the SVG outline's.
test('turned, its body stands where the SVG’s does, not where its face is', () => {
  for (const [x, y, z] of [[0, 0, 0], [0, 45, 0], [0, -70, 0], [0, 0, 30]]) {
    const look = structuredClone(looks.lola)
    Object.assign(look.body, { 'rotate-x': x, 'rotate-y': y, 'rotate-z': z })
    const { frame, m } = loopOf(look, 'still', { cell: 96, gap: 16 }, 0).at(0)
    const out = new Float32Array(solid.base.length)
    hemisphere.press(out, solid, { frame, m, high: 0.55, diving: false, cut: null })
    const pts = Array.from({ length: count }, (_, i) => point(out, i))
    const middle = (Math.max(...pts.map((p) => p[0])) + Math.min(...pts.map((p) => p[0]))) / 2
    const xs = numbers(frame.body).filter((_, i) => i % 2 === 0)
    const svg = ((Math.max(...xs) + Math.min(...xs)) / 2 - frame.head.x) / frame.head.r
    assert.ok(Math.abs(middle - svg) < 1e-3, `turned ${[x, y, z]}: ${middle} against ${svg}`)
    if (y === 45) assert.ok(svg < -0.5, 'a turn moves its face off its middle')
  }
})
