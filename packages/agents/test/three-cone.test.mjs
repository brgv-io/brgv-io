import { test } from 'node:test'
import assert from 'node:assert/strict'
import looks from '../src/looks.json' with { type: 'json' }
import { loopOf, nestOf } from '../src/play.ts'
import { cone, freeOf, pictureOf, spanOf, volumeOf } from '../src/three-shapes/cone.ts'

const g = { cell: 96, gap: 16 }
const nest = nestOf(g, 0)
const solid = cone.build()
const points = n => Array.from({ length: n.length / 3 }, (_, i) => [n[3 * i], n[3 * i + 1], n[3 * i + 2]])

// `three.ts`'s reading of a frame (paint): how high the head's centre stands, and whether it dives.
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
  const top = (nest.y + nest.r - 1 - (spanOf(f.frame.body).y - spanOf(f.frame.body).h + f.shift.y)) / R
  const diving = f.cut?.by === 'circle'
  const raw = diving ? top - 1 : highOf(top)
  return { moment: { frame: f.frame, m: f.m, high: diving ? 1 : Math.max(0.02, raw), diving, cut: f.cut ?? null }, head: diving ? raw : Math.max(0, raw), top }
}
const pressed = moment => {
  const out = new Float32Array(solid.base.length)
  cone.press(out, solid, moment)
  return out
}
const extent = (out, k) => {
  let [lo, hi] = [Infinity, -Infinity]
  for (let i = k; i < out.length; i += 3) [lo, hi] = [Math.min(lo, out[i]), Math.max(hi, out[i])]
  return { lo, hi }
}

test('the cone is one closed solid, its points never doubled, facing out', () => {
  const seen = new Set(points(solid.base).map(p => p.map(n => n.toFixed(5)).join(' ')))
  assert.equal(seen.size, solid.base.length / 3, 'a point is doubled')
  const edges = new Map()
  for (let t = 0; t < solid.index.length; t += 3) {
    const tri = solid.index.slice(t, t + 3)
    for (let i = 0; i < 3; i++) {
      const [a, b] = [tri[i], tri[(i + 1) % 3]]
      const key = `${a} ${b}`
      assert.ok(!edges.has(key), `edge ${key} is used twice the same way`)
      edges.set(key, true)
    }
  }
  for (const key of edges.keys()) assert.ok(edges.has(key.split(' ').reverse().join(' ')), `edge ${key} is open`)
  // A little under its outer cone's, π r² (2h) / 3, which its rounding pares.
  const v = volumeOf(solid.base, solid.index)
  assert.ok(v > 2.6 && v < (Math.PI * 1.14 ** 2 * 2.1) / 3, `its volume is ${v}`)
})

test('the cone is the SVG’s: its sizes, and its picture through the SVG’s camera', () => {
  const ys = extent(solid.base, 1)
  assert.ok(Math.abs(ys.lo + 1.05) < 1e-6, `its base is at ${ys.lo}`)
  const wide = Math.max(...points(solid.base).map(([x, , z]) => Math.hypot(x, z)))
  // Its rim, the core's base grown by its ball.
  assert.ok(Math.abs(wide - 1.065) < 0.002, `it is ${wide} across`)
  // Seen as the SVG sees a cone (its camera 1.5 up and 5 in front), turned as Zaza is, its picture is as tall and as
  // wide as the SVG's free one.
  const turn = { x: looks.zaza.body['rotate-x'], y: 0, z: 0 }
  const a = (turn.x * Math.PI) / 180
  const seen = points(solid.base).map(([x, y, z]) => {
    const [ty, tz] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)]
    const k = 5 / (5 - tz)
    return [x * k, 1.5 + (ty - 1.5) * k]
  })
  const tall = Math.max(...seen.map(p => p[1])) - Math.min(...seen.map(p => p[1]))
  assert.ok(Math.abs(tall / freeOf(turn) - 1) < 0.01, `its picture is ${tall} tall, the SVG’s ${freeOf(turn)}`)
})

test('the face is laid on the SVG’s front patch, and only what faces the front wears it', () => {
  const rest = points(solid.rest)
  const base = points(solid.base)
  // The point of its side nearest the patch's middle is where the face's middle is.
  let best = 0
  base.forEach((p, i) => {
    if (Math.hypot(rest[i][0], rest[i][1]) < Math.hypot(rest[best][0], rest[best][1]) && rest[i][2] > 0) best = i
  })
  const [x, y, z] = base[best]
  assert.ok(Math.abs(x) < 0.05 && Math.abs(y - (-1.05 + 2.1 * 0.36)) < 0.05 && z > 0.65, `the face's middle is at ${base[best]}`)
  // Up the patch is up the face; its back and its base do not wear it.
  const top = base.findIndex(p => p[1] > 0.5 && p[2] > 0.1 && Math.abs(p[0]) < 0.02)
  assert.ok(rest[top][1] > 0.5, 'up its side is up its face')
  // What would land on the face's canvas from behind it, or from its base, is not laid with it.
  for (let i = 0; i < base.length; i++) {
    const onCanvas = Math.abs(rest[i][0]) < 1 && Math.abs(rest[i][1]) < 1
    if (onCanvas && (base[i][2] < -0.2 || base[i][1] < -1.049)) assert.ok(rest[i][2] < 0, `${base[i]} wears the face`)
  }
})

test('pressed as Zaza rests, breathes, jumps and dives, it keeps its volume and stands where the SVG’s picture does', () => {
  const look = looks.zaza
  const whole = volumeOf(solid.base, solid.index)
  // Its height turned as Zaza is, before it is squashed.
  const a = (look.body['rotate-x'] * Math.PI) / 180
  const turnedY = points(solid.base).map(([, y, z]) => y * Math.cos(a) - z * Math.sin(a))
  const tall = Math.max(...turnedY) - Math.min(...turnedY)
  for (const doing of ['still', 'jump', 'dive']) {
    const loop = loopOf(look, doing, g, 0)
    const round = loop.round || 4000
    for (let t = 0; t <= round; t += round / 60) {
      const f = loop.at(t)
      const { moment, head } = momentOf(f)
      const out = pressed(moment)
      const v = volumeOf(out, solid.index)
      assert.ok(Math.abs(v / whole - 1) < 0.005, `${doing} ${t}: volume ${v} of ${whole}`)
      const ys = extent(out, 1)
      const pic = pictureOf(moment)
      if (moment.diving) {
        // Down through the opening: its base where the picture's bottom is.
        assert.ok(Math.abs(ys.lo - pic.bottom) < 1e-4, `${doing} ${t}: its base is at ${ys.lo}, the picture's at ${pic.bottom}`)
        continue
      }
      // Its base on the floor while the picture rests, clear of it as far as the picture is.
      const clear = Math.max(0, pic.bottom - pic.floor)
      assert.ok(Math.abs(head + ys.lo - clear) < 1e-4, `${doing} ${t}: its base stands ${head + ys.lo} over the floor, the picture ${clear}`)
      // As tall as the SVG squashes it.
      assert.ok(Math.abs((ys.hi - ys.lo) / tall - pic.squash) < 0.005, `${doing} ${t}: ${ys.hi - ys.lo} tall, squashed ${pic.squash}`)
    }
  }
})

test('settled, it is squashed and wider; turned onto its rim, its base is laid on the floor', () => {
  const look = structuredClone(looks.zaza)
  const f = loopOf(look, 'still', g, 0).at(0)
  const { moment } = momentOf(f)
  const out = pressed(moment)
  const wide = o => Math.max(...points(o).map(([x, , z]) => Math.hypot(x, z)))
  assert.ok(pictureOf(moment).squash < 0.95, 'it is squashed resting')
  assert.ok(wide(out) > wide(solid.base) * 1.03, 'and wider for it')
  // Its base, turned 3° as Zaza's is, lies flat: every point of it on the floor or within a hair of it.
  const ys = extent(out, 1)
  const base = points(out).filter((_, i) => solid.base[3 * i + 1] < -1.049 && Math.hypot(solid.base[3 * i], solid.base[3 * i + 2]) < 0.8)
  for (const [, y] of base) assert.ok(y - ys.lo < 0.01, `a point of its base stands ${y - ys.lo} off the floor`)
})
