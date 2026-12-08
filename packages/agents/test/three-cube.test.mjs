import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cubeSolid, H, pictureTall, pressCube, topOfHigh } from '../src/three-shapes/cube.ts'
import { girthOf, tailSprings } from '../src/three-shapes/tail.ts'
import { shapeFrame } from '../src/agent-shape.ts'
import { CAST } from '../src/cast.ts'
import { loopOf, nestOf } from '../src/play.ts'

const G = { cell: 96, gap: 16 }
const kino = CAST.find(c => c.id === 'kino').look

// The 3D cube is one closed surface, no point doubled where its faces meet, so its normals show no seam.
test('the 3D cube is one closed surface, every triangle facing out', () => {
  const s = cubeSolid()
  const seen = new Set()
  for (let i = 0; i < s.base.length; i += 3) {
    const key = [0, 1, 2].map(j => s.base[i + j].toFixed(5)).join()
    assert.ok(!seen.has(key), `point ${i / 3} is doubled`)
    seen.add(key)
  }
  const edges = new Map()
  for (let t = 0; t < s.index.length; t += 3) {
    for (let e = 0; e < 3; e++) {
      const key = `${s.index[t + e]}>${s.index[t + ((e + 1) % 3)]}`
      edges.set(key, (edges.get(key) ?? 0) + 1)
    }
  }
  for (const [key, n] of edges) {
    const [a, b] = key.split('>')
    assert.equal(n, 1, `edge ${key} is used ${n} times one way`)
    assert.equal(edges.get(`${b}>${a}`), 1, `edge ${key} has no twin`)
  }
  const most = Math.max(...s.base.map(Math.abs))
  assert.ok(Math.abs(most - H) < 1e-6, `it reaches ${most}, not the SVG's ${H}`)
})

// Seen through the SVG's camera, the 3D cube is the SVG's cube: as tall a picture at any turn.
test('the 3D cube is the SVG’s, seen as the SVG sees it', () => {
  const { base } = cubeSolid()
  for (const turn of [{ x: 0, y: 0, z: 0 }, { x: -10, y: 2, z: 0 }, { x: 20, y: 35, z: 10 }, { x: 0, y: 0, z: 45 }]) {
    const ys = shapeFrame('cube', { x: 0, y: 0, w: 2000, h: 2000 }, 1000, turn).outline.match(/-?\d*\.?\d+/g).map(Number).filter((_, i) => i % 2)
    const svg = (Math.max(...ys) - Math.min(...ys)) / 1000
    const made = pictureTall(base, turn.x, turn.y, turn.z)
    assert.ok(Math.abs(svg - made) < 0.002, `turned ${JSON.stringify(turn)}: the SVG's is ${svg} tall, the 3D one's ${made}`)
  }
})

// Its face is laid on its front only: the canvas across and up its front, as the SVG lays it.
test('the face is laid on the front of the cube only', () => {
  const { base, rest } = cubeSolid()
  for (let i = 0; i < base.length; i += 3) {
    const front = base[i + 2] > H - 0.11 + 1e-6
    assert.equal(rest[i + 2] > 0, front, `point ${i / 3} at z ${base[i + 2]}`)
    assert.equal(rest[i], base[i])
    assert.equal(rest[i + 1], base[i + 1])
  }
})

/** How `three.ts` reads a frame: how high the head stands over the floor, heads, and whether it dives. */
function momentOf(f, nest) {
  const R = f.frame.head.r
  const ys = f.frame.body.match(/-?\d*\.?\d+(?:e-?\d+)?/g).map(Number).filter((_, i) => i % 2)
  const top = (nest.y + nest.r - 1 - (Math.min(...ys) + f.shift.y)) / R
  const diving = f.cut?.by === 'circle'
  let high = top - 1
  if (!diving && top < 2) {
    let [lo, hi] = [0.02, 1]
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2
      if (topOfHigh(mid) < top) lo = mid
      else hi = mid
    }
    high = (lo + hi) / 2
  }
  return { moment: { frame: f.frame, m: f.m, high: diving ? 1 : Math.max(0.02, high), diving, cut: f.cut }, head: diving ? high : Math.max(0, high), top }
}

/** The cube pressed for a moment: its lowest and highest points over the floor, heads. */
function pressed(solid, f, nest) {
  const { moment, head, top } = momentOf(f, nest)
  const out = new Float32Array(solid.base.length)
  pressCube(out, solid, moment)
  let [lo, hi] = [Infinity, -Infinity]
  for (let i = 1; i < out.length; i += 3) {
    lo = Math.min(lo, out[i])
    hi = Math.max(hi, out[i])
  }
  return { low: head + lo, high: head + hi, top, diving: moment.diving }
}

// Kino rests on the tile as the SVG rests it in its nest, leaves it as high as the SVG's leaps, and goes down through
// its opening as the SVG's dives, never jumping from one moment to the next.
test('Kino’s cube rests, jumps and dives as the SVG’s does', () => {
  const solid = cubeSolid()
  const nest = nestOf(G, 0)
  const still = loopOf(kino, 'still', G, 0)
  for (let t = 0; t < 5000; t += 500) {
    const p = pressed(solid, still.at(t), nest)
    assert.ok(Math.abs(p.low) < 1e-3, `resting at ${t}ms its lowest point is ${p.low} over the tile`)
    assert.ok(p.high > 1 && p.high < 1.3, `resting at ${t}ms it stands ${p.high} tall`)
  }
  for (const doing of ['jump', 'dive']) {
    const loop = loopOf(kino, doing, G, 0)
    let was = null
    let highest = 0
    let lowest = 0
    for (let t = 0; t < loop.round; t += 8) {
      const p = pressed(solid, loop.at(t), nest)
      if (!p.diving) assert.ok(p.low > -1e-3, `${doing} at ${t}ms it is ${p.low} through the tile`)
      if (was && !loop.at(t).hidden && !loop.at(t - 8).hidden) assert.ok(Math.abs(p.low - was.low) < 0.4, `${doing} at ${t}ms it jumps from ${was.low} to ${p.low}`)
      highest = Math.max(highest, p.low)
      lowest = Math.min(lowest, p.low)
      was = p
    }
    assert.ok(highest > 0.8, `${doing}: it never leaves the tile (${highest})`)
    if (doing === 'dive') assert.ok(lowest < -1.5, `diving it never goes under the tile (${lowest})`)
  }
})

// The tail is the SVG's: joined to the head by a disc half its width, a little under the head's out of it, thinning to
// its taper.
test('the tail is as thick as the SVG’s', () => {
  assert.equal(girthOf(0, 0), 0.5)
  assert.ok(Math.abs(girthOf(1 / 12, 0) - 0.8 * (1 - (1 / 144) * (3 - 2 / 12))) < 1e-9)
  assert.equal(girthOf(1, 0), 0)
  assert.ok(Math.abs(girthOf(1, 0.3) - 0.3) < 1e-12)
  assert.equal(girthOf(0.3, 0, 0.4), 0.4)
})

// Its springs keep each piece its length, lie a limp tail on the tile behind the head, and trail it behind a head that
// moves.
test('the tail lies behind a still head and trails behind a moving one', () => {
  const m = { ...loopOf(CAST.find(c => c.id === 'bali').look, 'still', G, 0).at(0).m, stiffness: 0, swing: 0, stretch: 0, length: 0.8 }
  const springs = tailSprings()
  const floor = () => 0.1
  const root = { x: 0, y: 0.6, z: 0 }
  springs.step(10, root, m, floor)
  const piece = (0.8 * 2) / 12
  springs.p.slice(1).forEach((p, i) => {
    const a = springs.p[i]
    assert.ok(Math.abs(Math.hypot(p.x - a.x, p.y - a.y, p.z - a.z) - piece) < 1e-6, `piece ${i + 1} is not its length`)
    assert.ok(p.y >= 0.1 - 1e-9, `piece ${i + 1} is through the tile`)
    assert.ok(p.z < 1e-9, `piece ${i + 1} is in front of the head`)
  })
  assert.ok(springs.p[12].y < 0.11, 'a limp tail does not lie on the tile')
  // Moving right fast, it trails to the left of the head.
  for (let k = 1; k <= 30; k++) springs.step(10 + k / 60, { x: k * 0.15, y: 0.6 + k * 0.05, z: 0 }, m, floor)
  const head = springs.p[0]
  assert.ok(springs.p[12].x < head.x - 0.5, `the tail's tip is at ${springs.p[12].x}, the head at ${head.x}`)
})
