import { test } from 'node:test'
import assert from 'node:assert/strict'
import looks from '../src/looks.json' with { type: 'json' }
import { resolveCharacter } from '../src/agent-body.ts'
import { loopOf, nestOf } from '../src/play.ts'
import { shapeFrame } from '../src/agent-shape.ts'
import { H_OUT, RHO, R_OUT, cylinder, settleOf } from '../src/three-shapes/cylinder.ts'

const solid = cylinder.build()
const count = solid.base.length / 3
const point = (a, i) => [a[i * 3], a[i * 3 + 1], a[i * 3 + 2]]
const numbers = (d) => (d.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number)
const boundsOf = (pts) => ({
  x0: Math.min(...pts.map((p) => p[0])),
  x1: Math.max(...pts.map((p) => p[0])),
  y0: Math.min(...pts.map((p) => p[1])),
  y1: Math.max(...pts.map((p) => p[1])),
})
const volume = (a) => {
  let v = 0
  for (let t = 0; t < solid.index.length; t += 3) {
    const [p, q, r] = [0, 1, 2].map((k) => point(a, solid.index[t + k]))
    v += p[0] * (q[1] * r[2] - q[2] * r[1]) + p[1] * (q[2] * r[0] - q[0] * r[2]) + p[2] * (q[0] * r[1] - q[1] * r[0])
  }
  return v / 6
}

// `three.ts` reads how high the head stands from how tall the SVG's outline stands, as the sphere's would (its `highOf`).
function swollen(high) {
  if (high >= 1) return 1
  const kept = (r) => (4 / 3) * r ** 3 - ((r - high) ** 2 * (3 * r - (r - high))) / 3
  let [lo, hi] = [1, 3]
  for (let i = 0; i < 30; i++) [lo, hi] = kept((lo + hi) / 2) < 4 / 3 ? [(lo + hi) / 2, hi] : [lo, (lo + hi) / 2]
  return (lo + hi) / 2
}
function highOf(top) {
  if (top >= 2) return top - 1
  let [lo, hi] = [0.02, 1]
  if (lo + swollen(lo) >= top) return lo
  for (let i = 0; i < 30; i++) [lo, hi] = (lo + hi) / 2 + swollen((lo + hi) / 2) < top ? [(lo + hi) / 2, hi] : [lo, (lo + hi) / 2]
  return (lo + hi) / 2
}
const g = { cell: 96, gap: 16 }
const nest = nestOf(g, 0)
/** Mira (her look changed by `body`) doing `doing`, `t` ms in, as `three.ts` hands the moment to the shape. */
function momentOf(t, doing = 'still', body = {}) {
  const raw = structuredClone(looks.mira)
  Object.assign(raw.body, body)
  const f = loopOf(resolveCharacter(raw), doing, g, 0).at(t)
  const R = f.frame.head.r
  const ys = numbers(f.frame.body).filter((_, i) => i % 2 === 1)
  const top = (nest.y + nest.r - 1 - (Math.min(...ys) + f.shift.y)) / R
  const diving = f.cut?.by === 'circle'
  const high = diving ? top - 1 : highOf(top)
  return { frame: f.frame, m: f.m, high: diving ? 1 : Math.max(0.02, high), diving, cut: f.cut ?? null }
}
const pressed = (moment) => {
  const out = new Float32Array(solid.base.length)
  cylinder.press(out, solid, moment)
  return Array.from({ length: count }, (_, i) => point(out, i))
}

test('Mira is a cylinder in her look, and nothing else of hers is drawn in 3D', () => {
  assert.equal(looks.mira.body.shape, 'cylinder')
  assert.equal(looks.mira.body.tail, false)
})

// One surface, closed, no point doubled where it closes: so its normals, worked out from it, show no seam.
test('the cylinder is one closed surface, wound outward, with no point doubled', () => {
  const seen = new Set()
  for (let i = 0; i < count; i++) {
    const key = point(solid.base, i).map((n) => n.toFixed(5)).join(' ')
    assert.ok(!seen.has(key), `point ${i} doubled`)
    seen.add(key)
  }
  // Every edge is shared by exactly two triangles, going opposite ways: closed, and wound one way.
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
  // Wound outward (as three.js faces front), and as big as the SVG's: a cylinder with its rims rounded.
  const v = volume(solid.base)
  const whole = Math.PI * R_OUT ** 2 * 2 * H_OUT
  assert.ok(v > whole * 0.95 && v < whole, `volume ${v} of ${whole}`)
})

// Sized and viewed as the SVG does: seen from the SVG's camera for the cylinder, its picture is the SVG's.
test('seen from where the SVG sees it, the solid is as wide and as tall as the SVG draws it', () => {
  const R = 100
  const view = { x: 0, y: 1.5, d: 5 }
  const seen = Array.from({ length: count }, (_, i) => {
    const [x, y, z] = point(solid.base, i)
    const k = view.d / (view.d - z)
    return [view.x + (x - view.x) * k, view.y + (y - view.y) * k]
  })
  const mine = boundsOf(seen)
  const ys = numbers(shapeFrame('cylinder', { x: 0, y: 0, w: 2 * R, h: 2 * R }, R).outline)
  const svg = boundsOf(ys.reduce((a, n, i) => (i % 2 ? (a[a.length - 1].push(n), a) : [...a, [n]]), []))
  const near = (a, b, what) => assert.ok(Math.abs(a / b - 1) < 0.01, `${what}: ${a.toFixed(3)} 3D, ${b.toFixed(3)} SVG`)
  near(mine.x1 - mine.x0, (svg.x1 - svg.x0) / R, 'width')
  near(mine.y1 - mine.y0, (svg.y1 - svg.y0) / R, 'height')
})

// Its face goes where the SVG's goes: drawn flat over the picture about the middle of its front, a head's radius a
// unit there, on what the SVG's camera sees: so straight on over its front, up over its top, never on its base or back.
test('the face is laid where the SVG draws it: its front straight on, its top above it, never its base or back', () => {
  const R = 100
  const svg = shapeFrame('cylinder', { x: 0, y: 0, w: 2 * R, h: 2 * R }, R)
  // The SVG magnifies its face at the front patch as its camera magnifies the front: as this lays it.
  assert.ok(Math.abs(svg.face.a - 5 / (5 - R_OUT)) < 1e-3, `face.a ${svg.face.a}`)
  let top = -Infinity
  for (let i = 0; i < count; i++) {
    const [x, y, z] = point(solid.base, i)
    const [u, v, shown] = point(solid.rest, i)
    if (z > 0.6 && Math.abs(x) < 0.3 && Math.abs(y) < 0.6) {
      assert.ok(Math.abs(u - x) < 0.03 && Math.abs(v - y) < 0.03, `front point ${i} at ${[x, y, z]} laid at ${[u, v]}`)
      assert.ok(shown > 0, `front point ${i} bare`)
    }
    // Its base, and its side round its back.
    if (y <= -H_OUT + 1e-6 || (z < -0.2 && Math.abs(y) < H_OUT - RHO)) assert.ok(shown < 0, `point ${i} at ${[x, y, z]} wears the face`)
    if (y >= H_OUT - 1e-6) {
      assert.ok(shown > 0, `top point ${i} bare`)
      top = Math.max(top, v)
    }
    // Everything it is laid on is on the face's canvas, which spans a head each way.
    if (shown > 0) assert.ok(Math.abs(u) <= 1 && Math.abs(v) <= 1, `point ${i} laid off the canvas at ${[u, v]}`)
  }
  // Its top reaches as far up the face as the SVG's outline reaches over its front patch.
  const ys = numbers(svg.outline).filter((_, i) => i % 2 === 1)
  const over = (svg.front.y - Math.min(...ys)) / R / svg.face.a
  assert.ok(Math.abs(top - over) < 0.02, `top ${top}, the SVG's ${over}`)
})

test('resting, it stands on the floor as tall as the SVG’s room, and breathes', () => {
  const heights = []
  for (const t of [0, 500, 1000, 1500, 2000]) {
    const moment = momentOf(t)
    const pts = pressed(moment)
    const b = boundsOf(pts)
    assert.ok(Math.abs(b.y0 + moment.high) < 1e-3, `at ${t} its base is ${b.y0 + moment.high} over the floor`)
    heights.push(b.y1 - b.y0)
  }
  // Unsquashed at the top of a breath (tipped as her look tips it, a degree); a breath settles it a little and back.
  const tip = (looks.mira.body['rotate-x'] * Math.PI) / 180
  const upright = 2 * H_OUT * Math.cos(tip) + 2 * R_OUT * Math.abs(Math.sin(tip))
  assert.ok(Math.abs(heights[0] / upright - 1) < 0.01, `height ${heights[0]} of ${upright}`)
  assert.ok(heights[4] < heights[0] - 0.01 && heights[4] > heights[0] * 0.95, `breath ${heights.join(' ')}`)
})

test('its Weight settles it: lower and wider on the floor, as the SVG spreads it', () => {
  const light = boundsOf(pressed(momentOf(0)))
  const heavy = boundsOf(pressed(momentOf(0, 'still', { spread: 0.6 })))
  assert.ok(heavy.y1 - heavy.y0 < light.y1 - light.y0 - 0.05, 'not lower')
  assert.ok(heavy.x1 - heavy.x0 > light.x1 - light.x0, 'not wider')
  const jelly = settleOf(momentOf(0, 'still', { spread: 0.6, body: 'jelly' }))
  assert.ok(jelly.sy < 0.9 && jelly.sx > 1.15, `jelly ${JSON.stringify(jelly)}`)
})

test('jumping, it leaves the floor whole and comes back down onto it', () => {
  const up = momentOf(362, 'jump')
  const s = settleOf(up)
  assert.ok(s.base + up.high > 2.5, `its base ${s.base + up.high} over the floor at the top of its jump`)
  assert.ok(Math.abs(s.sy - 1) < 0.01 && Math.abs(s.sx - 1) < 0.01, `in flight ${JSON.stringify(s)}`)
  const back = momentOf(1100, 'jump')
  assert.ok(Math.abs(boundsOf(pressed(back)).y0 + back.high) < 1e-3, 'not back on the floor')
})

test('diving, it goes down whole, its base where the SVG’s outline is, under the floor', () => {
  const moments = [570, 620, 666].map((t) => momentOf(t, 'dive')).filter((m) => m.diving)
  assert.ok(moments.length > 0, 'no dive')
  for (const moment of moments) {
    const s = settleOf(moment)
    assert.ok(Math.abs(s.sy - 1) < 0.02, `squashed diving: ${s.sy}`)
    // The head is where `three.ts` puts it diving (its outline's top less a head): its base under the floor as it goes.
    assert.ok(s.base < 0, `base ${s.base}`)
  }
})

test('turned, its centre stays where the SVG puts the agent, and it still stands on the floor', () => {
  const turned = momentOf(0, 'still', { 'rotate-y': 40, 'rotate-x': -12 })
  assert.equal(turned.m.rotateY, 40)
  const pts = pressed(turned)
  const b = boundsOf(pts)
  assert.ok(Math.abs(b.y0 + turned.high) < 1e-3, 'off the floor')
  // Its face is turned to its right, so its centre is drawn left of where its face is.
  assert.ok(settleOf(turned).dx > 0.3, `dx ${settleOf(turned).dx}`)
  // Turned side on, its face's patch is edge on: how wide it is is read from its outline instead.
  const side = settleOf(momentOf(0, 'still', { 'rotate-y': 90 }))
  assert.ok(Math.abs(side.sx - settleOf(momentOf(0)).sx) < 0.01, `side on ${JSON.stringify(side)}`)
})
