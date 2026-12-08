import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hexagonalPrism, squashOf } from '../src/three-shapes/hexagonal-prism.ts'
import { shapeFrame } from '../src/agent-shape.ts'
import { CAST } from '../src/cast.ts'
import { loopOf, nestOf } from '../src/play.ts'

// Oru's prism in 3D is the SVG's prism (agent-shape.ts), made whole: one closed surface, the SVG's sizes, its face on
// its front, resting on the floor as the SVG settles it.

const solid = hexagonalPrism.build()
const points = n => Array.from({ length: solid.base.length / 3 }, (_, i) => ({ x: n[i * 3], y: n[i * 3 + 1], z: n[i * 3 + 2] }))
const at = points(solid.base)
const rest = points(solid.rest)

/** The SVG's prism core (agent-shape.ts): corners at 0°, 60° …, grown by RHO. */
const RHO = 0.11
const CORE = (0.88 * Math.cos(Math.PI / 6) - RHO) / Math.cos(Math.PI / 6)
const CORE_HALF = 0.72 - RHO
const hexagon = Array.from({ length: 6 }, (_, k) => ({ x: CORE * Math.cos((k * Math.PI) / 3), z: CORE * Math.sin((k * Math.PI) / 3) }))
/** How far a point is from the core: the prism its surface is grown from. */
function fromCore(p) {
  const inside = hexagon.every((a, k) => {
    const b = hexagon[(k + 1) % 6]
    return (b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x) >= -1e-9
  })
  let across = 0
  if (!inside) {
    across = Infinity
    hexagon.forEach((a, k) => {
      const b = hexagon[(k + 1) % 6]
      const [dx, dz] = [b.x - a.x, b.z - a.z]
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz)))
      across = Math.min(across, Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t))
    })
  }
  return Math.hypot(across, Math.max(0, Math.abs(p.y) - CORE_HALF))
}

test('the prism is one closed surface, turned outward, no point doubled', () => {
  const seen = new Set(at.map(p => `${p.x.toFixed(5)} ${p.y.toFixed(5)} ${p.z.toFixed(5)}`))
  assert.equal(seen.size, at.length, 'a point is doubled')
  // Every edge between two triangles, once each way: closed, and wound one way round.
  const edges = new Map()
  for (let t = 0; t < solid.index.length; t += 3) {
    const tri = solid.index.slice(t, t + 3)
    tri.forEach((a, i) => {
      const key = `${a}>${tri[(i + 1) % 3]}`
      assert.ok(!edges.has(key), `edge ${key} twice the same way`)
      edges.set(key, true)
    })
    // Outward: its normal points away from the middle (it is convex about it).
    const [a, b, c] = tri.map(i => at[i])
    const n = { x: (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y), y: (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z), z: (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) }
    const m = { x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, z: (a.z + b.z + c.z) / 3 }
    assert.ok(n.x * m.x + n.y * m.y + n.z * m.z > 0, `triangle ${t / 3} faces in`)
  }
  for (const key of edges.keys()) {
    const [a, b] = key.split('>')
    assert.ok(edges.has(`${b}>${a}`), `edge ${key} is open`)
  }
})

test('every point is on the SVG’s rounded prism: its core grown by RHO, its sizes the SVG’s', () => {
  for (const p of at) assert.ok(Math.abs(fromCore(p) - RHO) < 1e-6, `${JSON.stringify(p)} is ${fromCore(p)} from its core`)
  const ys = at.map(p => p.y)
  assert.ok(Math.abs(Math.max(...ys) - 0.72) < 1e-6 && Math.abs(Math.min(...ys) + 0.72) < 1e-6)
  // A flat side to you: its front is its apothem out.
  assert.ok(Math.abs(Math.max(...at.map(p => p.z)) - 0.88 * Math.cos(Math.PI / 6)) < 1e-6)
})

/** The SVG's turn (Y, then X, then Z) and its camera for the prism (agent-shape.ts, VIEWS). */
const turner = t => {
  const [ax, ay, az] = [t.x, t.y, t.z].map(d => (d * Math.PI) / 180)
  return p => {
    const a = { x: p.x * Math.cos(ay) + p.z * Math.sin(ay), y: p.y, z: -p.x * Math.sin(ay) + p.z * Math.cos(ay) }
    const b = { x: a.x, y: a.y * Math.cos(ax) - a.z * Math.sin(ax), z: a.y * Math.sin(ax) + a.z * Math.cos(ax) }
    return { x: b.x * Math.cos(az) - b.y * Math.sin(az), y: b.x * Math.sin(az) + b.y * Math.cos(az), z: b.z }
  }
}
const VIEW = { x: 1.1, y: 1.6, d: 5 }
const look = p => {
  const k = VIEW.d / Math.max(0.2, VIEW.d - p.z)
  return { x: VIEW.x + (p.x - VIEW.x) * k, y: VIEW.y + (p.y - VIEW.y) * k }
}
const numbers = d => (d.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number)

test('seen through the SVG’s camera, the prism is the SVG’s picture of it, turned or not', () => {
  const oru = CAST.find(m => m.id === 'oru').look.body
  for (const turn of [{ x: 0, y: 0, z: 0 }, { x: oru['rotate-x'], y: oru['rotate-y'], z: oru['rotate-z'] }, { x: 35, y: -50, z: 20 }]) {
    const K = 1000
    const svg = numbers(shapeFrame('hexagonal-prism', { x: 0, y: 0, w: 2 * K, h: 2 * K }, K, turn).outline)
    const [sx, sy] = [svg.filter((_, i) => i % 2 === 0).map(n => n / K), svg.filter((_, i) => i % 2 === 1).map(n => n / K)]
    const seen = at.map(turner(turn)).map(look)
    const [mx, my] = [seen.map(p => p.x), seen.map(p => p.y)]
    const span = a => Math.max(...a) - Math.min(...a)
    assert.ok(Math.abs(span(mx) - span(sx)) < 0.003, `turned ${JSON.stringify(turn)}: ${span(mx)} wide, the SVG ${span(sx)}`)
    assert.ok(Math.abs(span(my) - span(sy)) < 0.003, `turned ${JSON.stringify(turn)}: ${span(my)} tall, the SVG ${span(sy)}`)
  }
})

test('its face is laid on its front, straight on, as the SVG lays it', () => {
  const front = at.reduce((b, p, i) => (Math.hypot(p.x, p.y, p.z - 0.762) < Math.hypot(at[b].x, at[b].y, at[b].z - 0.762) ? i : b), 0)
  assert.ok(Math.abs(rest[front].x) < 0.05 && Math.abs(rest[front].y) < 0.05 && rest[front].z > 0.99)
  at.forEach((p, i) => {
    assert.ok(Math.abs(rest[i].x - p.x) < 1e-6 && Math.abs(rest[i].y - p.y) < 1e-6, 'laid straight on its front’s plane')
    if (p.z < -0.05) assert.ok(rest[i].z <= 0, 'no face on its back')
    if (Math.abs(p.y) > 0.72 - 1e-6) assert.ok(rest[i].z <= 0, 'no face on its ends')
  })
})

// As three.ts reads a frame: how tall the outline stands over the floor, and from it how high the head's centre is.
const G = { cell: 96, gap: 16 }
const nest = nestOf(G, 0)
function swollen(high) {
  if (high >= 1) return 1
  const kept = r => (4 / 3) * r ** 3 - ((r - high) ** 2 * (3 * r - (r - high))) / 3
  let [lo, hi] = [1, 3]
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2
    if (kept(mid) < 4 / 3) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
function highOf(top) {
  if (top >= 2) return top - 1
  let [lo, hi] = [0.02, 1]
  if (lo + swollen(lo) >= top) return lo
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2
    if (mid + swollen(mid) < top) lo = mid
    else hi = mid
  }
  return (lo + hi) / 2
}
function momentOf(f) {
  const R = f.frame.head.r
  const ys = numbers(f.frame.body).filter((_, i) => i % 2 === 1)
  const top = (nest.y + nest.r - 1 - (Math.min(...ys) + (f.shift?.y ?? 0))) / R
  const diving = f.cut?.by === 'circle'
  const high = diving ? top - 1 : highOf(top)
  return { frame: f.frame, m: f.m, high: diving ? 1 : Math.max(0.02, high), diving, cut: f.cut ?? null, top }
}
const pressed = moment => {
  const out = new Float32Array(solid.base.length)
  hexagonalPrism.press(out, solid, moment)
  return points(out)
}
const oruLook = CAST.find(m => m.id === 'oru').look

test('sitting, it rests on the floor, squashed no more than the SVG’s, its top where it was, sagged where it hangs', () => {
  const still = loopOf(oruLook, 'still', G, 0)
  for (const t of [0, 1000, 2000]) {
    const moment = momentOf(still.at(t))
    const p = pressed(moment)
    const low = Math.min(...p.map(q => q.y))
    assert.ok(Math.abs(low + moment.high) < 1e-4, `at ${t} ms its lowest point is ${low + moment.high} off the floor`)
    // Its height against the turned prism's: a breath squashes it a little, never much.
    const turned = at.map(turner({ x: moment.m.rotateX, y: moment.m.rotateY, z: moment.m.rotateZ }))
    const tall = Math.max(...turned.map(q => q.y)) - Math.min(...turned.map(q => q.y))
    const now = Math.max(...p.map(q => q.y)) - low
    assert.ok(now <= tall + 1e-6 && now > tall * 0.9, `at ${t} ms it stands ${now}, unpressed ${tall}`)
    // Across, its middle is the SVG's, about where its head is placed: within a fifth of a head.
    const xs = p.map(q => q.x)
    assert.ok(Math.abs((Math.max(...xs) + Math.min(...xs)) / 2) < 0.2)
  }
  // Tilted back, its base meets the floor in a patch, not along an edge alone.
  const sitting = momentOf(still.at(0))
  const onFloor = pressed(sitting).filter(q => q.y + sitting.high < 0.01).length
  assert.ok(onFloor > 40, `${onFloor} points on the floor`)
})

test('it is squashed as it crouches and lands, lifted clear as it jumps, and whole as it dives', () => {
  const jump = loopOf(oruLook, 'jump', G, 0)
  const air = momentOf(jump.at(300))
  assert.ok(air.high > 1)
  const up = pressed(air)
  assert.ok(Math.min(...up.map(q => q.y)) + air.high > 1, 'clear of the floor at the top of its jump')
  const dive = loopOf(oruLook, 'dive', G, 0)
  let dived = false
  for (let t = 0; t < dive.round; t += 50) {
    const moment = momentOf(dive.at(t))
    const p = pressed(moment)
    for (const q of p) assert.ok(Number.isFinite(q.x) && Number.isFinite(q.y) && Number.isFinite(q.z))
    if (!moment.diving) assert.ok(Math.min(...p.map(q => q.y)) + moment.high > -1e-4, `at ${t} ms it passes the floor`)
    else dived = true
  }
  assert.ok(dived)
  assert.deepEqual(squashOf(1.5, 1.6).gap, 0)
  assert.ok(squashOf(1.5, 1.6).squash < 1)
  assert.equal(squashOf(2, 1.6).squash, 1)
})
