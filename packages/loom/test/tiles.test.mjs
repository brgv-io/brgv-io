import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three/webgpu'
import { BATCH_ROWS, FRAME_ROW, TILE_EFFECT, batchBounds, bend, bentNormal, flatPlate, makeTiles, packFrames, packedFrame, path, placeAt, ribbon, surfaceAlong, tileAt, tileBatches, tileCentre, tileGrid, tileShape, tileSize } from '../src/index.ts'

// A winding strip that leans into its bend, and a circle with a half twist (a Möbius strip), as in the other tests.
const R = 200 / Math.PI
const windingPath = path({ length: 200, closed: false, turn: s => (s > 50 && s < 150 ? 1 / R : 0) })
const lean = s => 0.35 * Math.sin((Math.PI * Math.min(Math.max(s, 0), 200)) / 200) ** 2
const winding = surfaceAlong(windingPath, lean)
const RADIUS = 60
const LOOP = 2 * Math.PI * RADIUS
const circle = path({ length: LOOP, closed: true, turn: () => 1 / RADIUS })
const mobius = surfaceAlong(circle, undefined, s => (Math.PI * s) / LOOP)
const oval = surfaceAlong(circle)
const SIZE = { width: 30, thickness: 0.2 }
// loom has no skins of its own, so the tests use segments like the tile: 10 m long, 1 m corners, a 0.1 m line.
const SKIN = { kind: 'segments', length: 10, lanes: 3, cornerRadius: 1, line: 0.1, swatch: 'top' }

const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const point = (shape, i) => ({ x: shape.positions[3 * i], y: shape.positions[3 * i + 1], z: shape.positions[3 * i + 2] })
const normalOf = (shape, i) => ({ x: shape.normals[3 * i], y: shape.normals[3 * i + 1], z: shape.normals[3 * i + 2] })
/** Every tile's every vertex, bent: [segment, lane, vertex, position]. */
function* bentTiles(packed, grid, shape, from = 0, to = grid.segments) {
  for (let segment = from; segment < to; segment++) {
    for (let lane = 0; lane < grid.lanes; lane++) {
      const centre = tileCentre(grid, segment, lane)
      for (let i = 0; i < shape.positions.length / 3; i++) {
        const p = point(shape, i)
        yield [segment, lane, i, bend(packed, centre.s + p.x, centre.across + p.y, p.z)]
      }
    }
  }
}

test('the packed frames round-trip: each is the surface\'s own at its distance, with its distance and both flags', () => {
  for (const surface of [winding, mobius, oval]) {
    const packed = packFrames(surface)
    assert.ok(packed.step <= 0.5 + 1e-12, 'at most half a metre apart')
    assert.equal(packed.count, Math.ceil(surface.length / 0.5) + 1, 'both ends included')
    for (let k = 0; k < packed.count; k += 7) {
      const s = Math.min(k * packed.step, surface.length)
      const want = surface.frameAt(s)
      const got = packedFrame(packed, k)
      for (const part of ['at', 'left', 'up', 'forward']) assert.ok(gap(got[part], want[part]) < 1e-4, `${part} at ${s} m`)
      assert.ok(Math.abs(got.s - s) < 1e-3)
      assert.equal(got.closed, surface.closed)
      assert.equal(got.swapped, surface.swaps)
    }
  }
})

test('a long surface is packed in blocks of rows, and its last frame is the surface at its full length', () => {
  const long = surfaceAlong(path({ length: 5000, closed: false, turn: s => Math.sin(s / 300) / 400 }))
  const packed = packFrames(long)
  assert.equal(packed.width, FRAME_ROW)
  assert.equal(packed.height, 3 * Math.ceil(packed.count / FRAME_ROW))
  assert.equal(packed.data.length, 4 * packed.width * packed.height)
  for (const k of [0, FRAME_ROW - 1, FRAME_ROW, 5 * FRAME_ROW + 3, packed.count - 1]) {
    assert.ok(gap(packedFrame(packed, k).at, long.frameAt(Math.min(k * packed.step, 5000)).at) < 1e-3, `frame ${k}`)
  }
  // On a Möbius strip the last frame is the first turned over.
  const m = packFrames(mobius)
  const [first, last] = [packedFrame(m, 0), packedFrame(m, m.count - 1)]
  assert.ok(gap(first.at, last.at) < 1e-4 && dot(first.left, last.left) < -0.9999 && dot(first.up, last.up) < -0.9999)
})

test('the cell mapping: segments along from the start, lanes from the left, each tile\'s centre in its own cell', () => {
  const grid = tileGrid(winding, SIZE, SKIN)
  assert.deepEqual([grid.segments, grid.lanes, grid.long, grid.wide, grid.gap, grid.top], [20, 3, 10, 10, 0, 0])
  for (let segment = 0; segment < grid.segments; segment++) {
    for (let lane = 0; lane < grid.lanes; lane++) {
      assert.deepEqual(tileAt(winding, grid, { path: 'p', ...tileCentre(grid, segment, lane) }), { segment, lane, under: false })
    }
  }
  assert.deepEqual(tileAt(winding, grid, { path: 'p', s: 1, across: 14 }), { segment: 0, lane: 0, under: false }, 'lane 0 is on the left')
  assert.deepEqual(tileAt(winding, grid, { path: 'p', s: 199, across: -14 }), { segment: 19, lane: 2, under: false })
  assert.equal(tileAt(winding, grid, { path: 'p', s: 201, across: 0 }), null, 'off an open path\'s end')
  assert.equal(tileAt(winding, grid, { path: 'p', s: 5, across: 15.1 }), null, 'off the surface')
  const loop = tileGrid(oval, SIZE, SKIN)
  assert.deepEqual(tileAt(oval, loop, { path: 'p', s: LOOP + 5, across: 12 }), { segment: 0, lane: 0, under: false }, 'a loop wraps')
})

test('on a Möbius strip a cell\'s address runs on past the join: the second lap is the same tiles\' undersides, lanes mirrored', () => {
  const grid = tileGrid(mobius, SIZE, SKIN)
  assert.equal(grid.top, 0.1, 'the body is centred on the path, as the ribbon\'s')
  for (const [segment, lane] of [[0, 0], [3, 1], [grid.segments - 1, 2]]) {
    const { s, across } = tileCentre(grid, segment, lane)
    assert.deepEqual(tileAt(mobius, grid, { path: 'p', s: s + LOOP, across: -across }), { segment, lane, under: true })
    assert.deepEqual(tileAt(mobius, grid, { path: 'p', s: s + LOOP, across }), { segment, lane: grid.lanes - 1 - lane, under: true }, 'the lanes are mirrored')
    assert.deepEqual(tileAt(mobius, grid, { path: 'p', s: s + 2 * LOOP, across }), { segment, lane, under: false }, 'two laps bring the rider home')
    // The place is the same one: the second lap's address at the tile's centre is that tile's centre, from below.
    const top = placeAt(mobius, { path: 'p', s, across, above: grid.top - grid.thickness })
    const below = placeAt(mobius, { path: 'p', s: s + LOOP, across: -across, above: -(grid.top - grid.thickness) })
    assert.ok(gap(top.at, below.at) < 1e-6)
  }
})

test('every tile\'s corners land on the surface: bent on the CPU as on the GPU, they are where placeAt puts them', () => {
  for (const surface of [winding, mobius]) {
    const grid = tileGrid(surface, SIZE, SKIN)
    const packed = packFrames(surface)
    const shape = tileShape(grid, SKIN.cornerRadius)
    let worst = 0
    for (const [segment, lane, i, bent] of bentTiles(packed, grid, shape)) {
      if (shape.side[i]) continue
      const p = point(shape, i)
      const centre = tileCentre(grid, segment, lane)
      const want = placeAt(surface, { path: 'p', s: centre.s + p.x, across: centre.across + p.y, above: p.z }).at
      worst = Math.max(worst, gap(bent, want))
    }
    assert.ok(worst < 1e-3, `within a millimetre of the surface: ${(worst * 1000).toFixed(2)} mm`)
  }
})

test('normals are bent the same way: a tile\'s top faces as the strip\'s does, its sides lie square to it', () => {
  const made = ribbon(windingPath, { ...SIZE, bank: lean })
  const packed = packFrames(winding)
  const { faces } = made
  for (let i = 0; i < faces.positions.length / 6; i += 5) {
    const [s, v] = [faces.uvs[2 * i], faces.uvs[2 * i + 1]]
    const n = bentNormal(packed, s, v, 0, { x: 0, y: 0, z: 1 })
    assert.ok(dot(n, normalOf(faces, i)) > Math.cos((0.2 * Math.PI) / 180), `at ${s} m, ${v} m across`)
    const side = bentNormal(packed, s, v, 0, { x: 0, y: 1, z: 0 })
    assert.ok(Math.abs(dot(side, n)) < 1e-3, 'a side is square to the top')
  }
})

test('the tile is the approved slab: as long and wide as its cell, the skin\'s corners, the thickness, cut at least every half metre', () => {
  const grid = tileGrid(winding, SIZE, SKIN)
  const shape = tileShape(grid, SKIN.cornerRadius)
  const xs = [...new Set(Array.from({ length: shape.positions.length / 3 }, (_, i) => point(shape, i)).filter((_, i) => !shape.side[i]).map(p => +p.x.toFixed(9)))].sort((a, b) => a - b)
  assert.deepEqual([xs[0], xs[xs.length - 1]], [-5, 5])
  assert.ok(xs.every((x, i) => i === 0 || x - xs[i - 1] <= 0.5 + 1e-9), 'cut at most half a metre apart')
  const all = Array.from({ length: shape.positions.length / 3 }, (_, i) => point(shape, i))
  assert.deepEqual([Math.min(...all.map(p => p.y)), Math.max(...all.map(p => p.y)), Math.min(...all.map(p => p.z)), Math.max(...all.map(p => p.z))].map(n => +n.toFixed(6)), [-5, 5, -0.2, 0])
  // A rounded corner: near the corner's tip there is nothing.
  assert.ok(!all.some(p => Math.abs(p.x) > 4.8 && Math.abs(p.y) > 4.8))
  // Each triangle faces the way its normals do (counter-clockwise from outside).
  for (let t = 0; t < shape.indices.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map(k => point(shape, shape.indices[t + k]))
    const cross = { x: (b.y - a.y) * (c.z - a.z) - (b.z - a.z) * (c.y - a.y), y: (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z), z: (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) }
    if (Math.hypot(cross.x, cross.y, cross.z) < 1e-12) continue
    assert.ok(dot(cross, normalOf(shape, shape.indices[t])) > 0, `triangle ${t / 3}`)
  }
})

test('at gap 0 neighbouring tiles meet with no overlap: their edges are the same line, bent; with a gap they stand apart by it', () => {
  for (const surface of [winding, mobius]) {
    const grid = tileGrid(surface, SIZE, SKIN)
    const packed = packFrames(surface)
    const size = tileSize(grid)
    assert.deepEqual([size.long, size.wide], [grid.long, grid.wide])
    // Along: tile n's front edge is tile n + 1's back edge, at every point across.
    for (let segment = 0; segment + 1 < grid.segments; segment++) {
      const front = tileCentre(grid, segment, 1).s + size.long / 2
      const back = tileCentre(grid, segment + 1, 1).s - size.long / 2
      assert.ok(Math.abs(front - back) < 1e-9, `segments ${segment} and ${segment + 1} touch`)
    }
    // Across: lane k's right edge is lane k + 1's left edge.
    for (let lane = 0; lane + 1 < grid.lanes; lane++) {
      const right = tileCentre(grid, 0, lane).across - size.wide / 2
      const left = tileCentre(grid, 0, lane + 1).across + size.wide / 2
      assert.ok(Math.abs(right - left) < 1e-9, `lanes ${lane} and ${lane + 1} touch`)
    }
    // No two tiles' footprints overlap: each address of the surface is on one tile at most.
    for (let s = 0.25; s < surface.length; s += 1.7) {
      for (let across = -14.9; across < 15; across += 1.3) {
        const on = []
        for (let segment = 0; segment < grid.segments; segment++) for (let lane = 0; lane < grid.lanes; lane++) {
          const c = tileCentre(grid, segment, lane)
          if (Math.abs(s - c.s) < size.long / 2 && Math.abs(across - c.across) < size.wide / 2) on.push([segment, lane])
        }
        assert.equal(on.length, 1, `${s} m, ${across} m across`)
      }
    }
  }
  // Round a Möbius strip's join, the last row's front edge is the first row's back edge, upside down and mirrored.
  const grid = tileGrid(mobius, SIZE, SKIN)
  const packed = packFrames(mobius)
  for (const across of [-14, -5, 0, 7, 14]) {
    const end = bend(packed, LOOP, across, grid.top)
    const start = bend(packed, 0, -across, grid.top - grid.thickness)
    assert.ok(gap(end, start) < 1e-3, `${across} m across`)
  }
  // With a gap, tiles stand that far apart along and across.
  const apart = tileGrid(winding, SIZE, { ...SKIN, gap: 0.25 })
  const small = tileSize(apart)
  assert.ok(Math.abs(tileCentre(apart, 1, 0).s - small.long / 2 - (tileCentre(apart, 0, 0).s + small.long / 2) - 0.25) < 1e-9)
  assert.ok(Math.abs(tileCentre(apart, 0, 0).across - small.wide / 2 - (tileCentre(apart, 0, 1).across + small.wide / 2) - 0.25) < 1e-9)
  assert.equal(tileAt(winding, apart, { path: 'p', s: 10, across: 0 }), null, 'an address in a gap is on no tile')
})

test('batches of ten rows, each with bounds that hold every point of its tiles, lifted or sunk by an effect', () => {
  for (const surface of [winding, mobius]) {
    const grid = tileGrid(surface, SIZE, SKIN)
    const packed = packFrames(surface)
    const shape = tileShape(grid, SKIN.cornerRadius)
    const batches = tileBatches(grid)
    assert.equal(batches.length, Math.ceil(grid.segments / BATCH_ROWS))
    assert.deepEqual([batches[0].from, batches[batches.length - 1].to], [0, grid.segments])
    for (const { from, to } of batches) {
      const [low, high] = [grid.top - grid.thickness - TILE_EFFECT.build.depth, grid.top + TILE_EFFECT.lift.height]
      const bounds = batchBounds(packed, grid, from, to, low, high)
      for (const [, , , p] of bentTiles(packed, grid, shape, from, to)) assert.ok(gap(p, bounds.centre) <= bounds.radius, `rows ${from} to ${to}`)
      for (const s of [from * grid.long, to * grid.long - 1e-6]) {
        for (const above of [low, high]) assert.ok(gap(bend(packed, s, 15, above), bounds.centre) <= bounds.radius, 'and the reach of the effects')
      }
      assert.ok(bounds.radius < ((to - from) * grid.long + SIZE.width) * 0.75, 'and no more than its rows need')
    }
  }
})

test('makeTiles draws one shape many times, batched with their bounds; an effect runs on uniforms and settles', () => {
  const scene = new THREE.Scene()
  const colours = { top: '#0a0a0a', 'world-ground': '#0a0a0a' }
  const drawn = makeTiles({ three: THREE, scene }, winding, { ...SIZE, skin: SKIN, ground: 'world-ground' }, role => colours[role])
  assert.equal(drawn.count, 60)
  assert.equal(drawn.batches, 2)
  assert.equal(drawn.object.children.length, 2)
  const [first] = drawn.object.children
  assert.equal(first.geometry.instanceCount, 30)
  assert.ok(first.geometry.boundingSphere.radius > 0, 'each batch has its bounds, for culling')
  for (const [name, size] of [['cell', 4], ['raise', 3]]) assert.ok(first.geometry.getAttribute(name).isInstancedBufferAttribute && first.geometry.getAttribute(name).itemSize === size, `${name} is per tile`)
  assert.ok(Object.keys(first.geometry.attributes).length <= 8, 'a draw reads at most 8 buffers, as WebGPU allows')
  assert.equal(first.geometry.getAttribute('position'), drawn.object.children[1].geometry.getAttribute('position'), 'the shape is shared')
  assert.ok(first.material.positionNode && first.material.normalNode && first.material.outputNode)
  drawn.play('build')
  assert.equal(drawn.step(10), true, 'the build moves')
  assert.equal(drawn.step(10.5), true)
  assert.equal(drawn.step(12), false, 'and settles within 2 s')
  assert.equal(drawn.step(12.1), false)
  drawn.play('build', { reduced: true })
  assert.equal(drawn.step(1), false, 'under reduced motion it shows its end at once')
  for (const effect of ['none', 'lift', 'fade']) {
    drawn.play(effect)
    assert.equal(drawn.step(1), false, `${effect} needs no clock`)
  }
  scene.add(drawn.object)
  drawn.dispose()
  assert.equal(drawn.object.parent, null)
})

test('a flat tile is a plate on the chord between its ends: unbent, leaning with the surface, its middle a sagitta in from the arc', () => {
  const banked = surfaceAlong(circle, () => 0.2)
  const grid = tileGrid(banked, SIZE, { ...SKIN, gap: 0.5 })
  const half = tileSize(grid).long / 2
  for (const segment of [0, 7, grid.segments - 1]) {
    const plate = flatPlate(banked, grid, segment, 1)
    const centre = tileCentre(grid, segment, 1)
    const [a, b] = [banked.frameAt(centre.s - half), banked.frameAt(centre.s + half)]
    // Both ends' middles lie on the plate: in its plane, along its forward.
    for (const end of [a, b]) {
      const to = { x: end.at.x - plate.at.x, y: end.at.y - plate.at.y, z: end.at.z - plate.at.z }
      assert.ok(Math.abs(dot(to, plate.up)) < 1e-6, 'the plate passes through both ends')
    }
    assert.ok(Math.abs(dot(plate.forward, plate.up)) < 1e-9 && Math.abs(dot(plate.left, plate.up)) < 1e-9, 'its axes are square')
    const middle = banked.frameAt(centre.s)
    assert.ok(dot(plate.up, middle.up) > Math.cos(0.01), 'it leans as the surface does there')
    const sagitta = RADIUS - RADIUS * Math.cos(half / RADIUS)
    assert.ok(Math.abs(gap(plate.at, middle.at) - sagitta) < 0.02, `its middle is ${sagitta.toFixed(3)} m in from the arc`)
  }
})
