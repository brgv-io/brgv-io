import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three/webgpu'
import { FIELD_OF_VIEW, LIGHT, LOOP_ELEVATION, MAX_SAG, MIN_RING, SPHERE_SIDE, capReach, flatTile, makeSphere, onFlat, onSphere, sphereBatches, sphereCap, sphereCell, sphereFrame, sphereGrid, sphereNormal, sphereOverview, sphereRide, sphereRoll, sphereTileAt, sphereTileDistance, sphereTileShape, turned, UNTURNED } from '../src/index.ts'

// loom has no skins of its own, so the tests use segments like the tile: 10 m long, 1 m corners, a 0.1 m line.
const SKIN = { kind: 'segments', length: 10, lanes: 1, cornerRadius: 1, line: 0.1, face: 'top', edge: 'edge' }
const THICK = 0.2
const DEGREE = Math.PI / 180
/** A sphere `around` tiles round its equator. */
const radiusOf = around => (around * SKIN.length) / (2 * Math.PI)
const sphere = (around, skin = SKIN) => sphereGrid(radiusOf(around), THICK, skin)
const FORTY = sphere(40)

const size = a => Math.hypot(a.x, a.y, a.z)
const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const cross = (a, b) => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x })
const add = (a, b, k = 1) => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k })
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
/** Radians round the equator from the top, forward, and toward the left pole. */
const lonLat = p => ({ lon: Math.atan2(p.x, p.z), lat: Math.asin(p.y / size(p)) })
const vertexOf = (shape, i) => ({ u: shape.positions[3 * i], v: shape.positions[3 * i + 1], depth: shape.positions[3 * i + 2], ox: shape.rounds[2 * i], oy: shape.rounds[2 * i + 1], n: { x: shape.normals[3 * i], y: shape.normals[3 * i + 1], z: shape.normals[3 * i + 2] }, side: shape.side[i] })
const bent = (grid, cell, w) => onSphere(grid, cell, w.u, w.v, w.ox, w.oy, w.depth)
/** Every tile of a grid with its cell and its shape. */
function* tilesOf(grid) {
  for (const batch of sphereBatches(grid)) {
    const shape = sphereTileShape(batch.along, grid.across)
    for (const ring of batch.rings) for (let tile = 0; tile < grid.rings[ring].tiles; tile++) yield { ring, tile, cell: sphereCell(grid, ring, tile), shape }
  }
}

test('a sphere is rings of whole tiles from pole to pole, each ring a tile wide, with a cap at each pole', () => {
  assert.equal(FORTY.rings.length, 19, 'twenty tiles from pole to pole: nineteen rings and half a tile for each cap')
  assert.ok(Math.abs(FORTY.pitch * FORTY.radius - 10) < 1e-9, 'each ring is 10 m wide')
  assert.ok(Math.abs(capReach(FORTY) * FORTY.radius - 5) < 1e-9, 'a cap is 10 m across')
  assert.deepEqual(FORTY.rings.map(r => r.tiles), [6, 12, 18, 24, 28, 32, 36, 38, 40, 40, 40, 38, 36, 32, 28, 24, 18, 12, 6])
  assert.equal(FORTY.tiles, 508)
  assert.equal(FORTY.rings[9].low, -FORTY.rings[9].high, 'forty round: the equator runs down the middle of a ring')
  let first = 0
  FORTY.rings.forEach((ring, i) => {
    assert.ok(Math.abs(ring.high - ring.low - FORTY.pitch) < 1e-12)
    if (i) assert.ok(Math.abs(ring.high - FORTY.rings[i - 1].low) < 1e-12, 'each ring starts where the last ends')
    assert.equal(ring.first, first)
    first += ring.tiles
    const long = FORTY.radius * Math.cos((ring.low + ring.high) / 2) * ring.span
    assert.ok(Math.abs(long - 10) < 0.6, `ring ${i}'s tiles are ${long} m long round its middle`)
    assert.ok(Math.abs(ring.span * ring.tiles - 2 * Math.PI) < 1e-12, 'a whole number of tiles goes round')
    assert.equal(ring.corner, 1)
  })
  assert.ok(Math.abs(FORTY.rings[0].high - (Math.PI / 2 - FORTY.pitch / 2)) < 1e-12 && Math.abs(FORTY.rings.at(-1).low + FORTY.rings[0].high) < 1e-12, 'the rings end where the caps begin')
})

test('any size is shared evenly: the rings stretch so a whole number fit, an even count puts a seam on the equator', () => {
  for (const around of [8, 13, 17, 38, 41, 75, 120]) {
    const grid = sphere(around)
    assert.equal(grid.rings.length, Math.max(1, Math.round(around / 2) - 1), `${around} round`)
    assert.ok(Math.abs((grid.rings.length + 1) * grid.pitch - Math.PI) < 1e-12)
    assert.ok(grid.rings.every(r => r.tiles >= MIN_RING && Number.isInteger(r.tiles)))
    assert.ok(grid.rings.every((r, i) => r.tiles === grid.rings[grid.rings.length - 1 - i].tiles), 'the two halves mirror each other')
  }
  const even = sphere(38)
  assert.equal(even.rings.length, 18)
  assert.ok(Math.abs(even.rings[8].low) < 1e-12 && Math.abs(even.rings[9].high) < 1e-12)
  assert.equal(sphere(8).rings.map(r => r.tiles).join(), '6,8,6')
})

test('the frame at an address: forward round the axis, left toward the left pole, up out from the centre', () => {
  const R = FORTY.radius
  const top = sphereFrame(R, { s: 0, across: 0 })
  assert.deepEqual(top, { at: { x: 0, y: 0, z: R }, forward: { x: 1, y: 0, z: -0 }, left: { x: -0, y: 1, z: -0 }, up: { x: 0, y: 0, z: 1 } })
  const quarter = sphereFrame(R, { s: (Math.PI * R) / 2, across: 0, above: 3 })
  assert.ok(gap(quarter.at, { x: R + 3, y: 0, z: 0 }) < 1e-9, 'a quarter of the way round is straight ahead of the centre')
  assert.ok(gap(sphereFrame(R, { s: 123, across: (Math.PI * R) / 2 }).at, { x: 0, y: R, z: 0 }) < 1e-9, 'the left pole is on +y')
  for (const address of [{ s: 31, across: 17 }, { s: -80, across: -60 }, { s: 200, across: 95 }]) {
    const f = sphereFrame(R, address)
    assert.ok(gap(cross(f.forward, f.left), f.up) < 1e-12, 'forward × left = up')
    for (const d of [f.forward, f.left, f.up]) assert.ok(Math.abs(size(d) - 1) < 1e-12)
    assert.ok(Math.abs(size(f.at) - R) < 1e-9)
    const h = 1e-4
    const ahead = sphereFrame(R, { ...address, s: address.s + h })
    const aside = sphereFrame(R, { ...address, across: address.across + h })
    assert.ok(gap(sub(aside.at, f.at), { x: f.left.x * h, y: f.left.y * h, z: f.left.z * h }) < 1e-8, 'a metre across is a metre toward the left pole')
    assert.ok(dot(sub(ahead.at, f.at), f.forward) > 0 && Math.abs(dot(sub(ahead.at, f.at), f.left)) < 1e-9, 's runs forward')
  }
})

test('a tile\'s shape: an inner rectangle, a strip to each edge, a fan round each corner, and a wall round the outline', () => {
  const [along, across, corner] = [7, 5, 8]
  const shape = sphereTileShape(along, across, corner)
  const count = shape.positions.length / 3
  const top = (along + 1) * (across + 1) + 2 * (along + 1) + 2 * (across + 1) + 4 * (corner + 1)
  const outline = 2 * (along + 1) + 2 * (across + 1) + 4 * (corner - 1)
  assert.equal(count, top + 2 * outline)
  assert.equal(shape.indices.length / 3, 2 * along * across + 4 * (along + across) + 4 * corner + 2 * outline)
  assert.ok(shape.indices instanceof Uint16Array)
  for (let i = 0; i < count; i++) {
    const w = vertexOf(shape, i)
    assert.ok(Math.abs(w.u) <= 0.5 && Math.abs(w.v) <= 0.5 && Math.hypot(w.ox, w.oy) <= 1 + 1e-6)
    if (w.side) {
      assert.ok(Math.abs(Math.hypot(w.ox, w.oy) - 1) < 1e-6, 'a wall stands on the outline')
      assert.deepEqual([w.n.x, w.n.y, w.n.z], [w.ox, w.oy, 0], 'and faces out from it')
    } else {
      assert.deepEqual([w.n.x, w.n.y, w.n.z, w.depth], [0, 0, 1, 0])
      if (w.ox) assert.equal(Math.abs(w.u), 0.5, 'only the inner rectangle\'s edge is moved out')
      if (w.oy) assert.equal(Math.abs(w.v), 0.5)
    }
  }
  assert.equal(shape.side.reduce((sum, s) => sum + s, 0), 2 * outline)
})

test('bent onto the sphere, every tile is on it, inside its cell, with its sides on meridians and its other edges on parallels', () => {
  for (const grid of [FORTY, sphere(13), sphere(96)]) {
    const R = grid.radius
    for (const { ring, tile, cell, shape } of tilesOf(grid)) {
      if (tile > 2 && tile < grid.rings[ring].tiles - 1) continue
      for (let i = 0; i < shape.positions.length / 3; i++) {
        const w = vertexOf(shape, i)
        const p = bent(grid, cell, w)
        assert.ok(Math.abs(size(p) - (R - w.depth * THICK)) < 1e-9, 'tops on the sphere, the walls\' feet a thickness below')
        const { lon, lat } = lonLat(p)
        const round = Math.atan2(Math.sin(lon - cell.lon), Math.cos(lon - cell.lon))
        assert.ok(Math.abs(round) <= cell.span / 2 + 1e-9 && lat >= cell.low - 1e-9 && lat <= cell.high + 1e-9, `ring ${ring} tile ${tile} stays in its cell`)
        if (Math.abs(w.ox) === 1 && !w.oy) assert.ok(Math.abs(Math.abs(round) - cell.span / 2) < 1e-9, 'a side lies on its meridian')
        if (Math.abs(w.oy) === 1 && !w.ox) assert.ok(Math.abs(lat - (w.oy > 0 ? cell.high : cell.low)) < 1e-9, 'the other edges lie on the ring\'s parallels')
        assert.ok(sphereTileDistance(grid, cell, lon, lat) < 1e-6, 'and inside its own outline')
        if (w.side || w.ox || w.oy) assert.ok(Math.abs(sphereTileDistance(grid, cell, lon, lat)) < 2e-3, `the outline is where the edge line is drawn from: ${sphereTileDistance(grid, cell, lon, lat)} m`)
      }
    }
  }
})

test('neighbours touch: tiles of a ring share their meridians, rings share their parallels, and nothing overlaps', () => {
  for (const { ring, tile, cell } of tilesOf(FORTY)) {
    const { tiles } = FORTY.rings[ring]
    const next = sphereCell(FORTY, ring, (tile + 1) % tiles)
    const edge = cell.lon + cell.span / 2
    assert.ok(Math.abs(Math.sin(next.lon - next.span / 2 - edge)) < 1e-12 && Math.cos(next.lon - next.span / 2 - edge) > 0, 'the next tile starts on this one\'s side')
  }
  // Tile shapes of neighbouring rings, cut differently, meet on their shared parallel to within the sag.
  const [a, b] = [FORTY.rings[0], FORTY.rings[1]]
  assert.equal(a.low, b.high)
  const R = FORTY.radius
  for (const ring of FORTY.rings) {
    const widest = R * (ring.low < 0 && ring.high > 0 ? 1 : Math.cos(Math.min(Math.abs(ring.low), Math.abs(ring.high))))
    const piece = ring.span / ring.along
    assert.ok(widest * (1 - Math.cos(piece / 2)) <= MAX_SAG + 1e-9, 'a piece\'s edge strays at most the sag from its parallel')
  }
  assert.ok(R * (1 - Math.cos(FORTY.pitch / FORTY.across / 2)) <= MAX_SAG + 1e-9, 'and from its meridian')
})

test('a tile\'s corners are round in metres on the sphere: true arcs to millimetres, a little flatter beside a pole, where the tile\'s own edge curves tightly', () => {
  for (const [ring, within] of [[0, 6e-2], [1, 2.5e-2], [5, 5e-3], [9, 1e-3], [18, 6e-2]]) {
    const cell = sphereCell(FORTY, ring, 1)
    const shape = sphereTileShape(FORTY.rings[ring].along, FORTY.across)
    for (const [u, v] of [[0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]]) {
      const centre = onSphere(FORTY, cell, u, v, 0, 0, 0)
      let seen = 0
      for (let i = 0; i < shape.positions.length / 3; i++) {
        const w = vertexOf(shape, i)
        if (w.side || w.u !== u || w.v !== v || !(w.ox && w.oy)) continue
        seen++
        assert.ok(Math.abs(gap(bent(FORTY, cell, w), centre) - cell.corner) < within, `ring ${ring}: ${gap(bent(FORTY, cell, w), centre)} m from the corner's centre`)
      }
      assert.ok(seen >= 7)
    }
  }
  // Where a tile is too narrow for the skin's corner, the corner shrinks to fit.
  const tight = sphereGrid(radiusOf(40), THICK, { ...SKIN, cornerRadius: 4 })
  assert.ok(tight.rings[0].corner < 3 && tight.rings[0].corner > 2, `the ring by the pole: ${tight.rings[0].corner} m`)
  assert.equal(tight.rings[9].corner, 4)
})

test('every triangle faces out, and the bent normals are the sphere\'s own', () => {
  for (const ring of [0, 4, 9, 14, 18]) {
    const cell = sphereCell(FORTY, ring, 2)
    const shape = sphereTileShape(FORTY.rings[ring].along, FORTY.across)
    const at = Array.from({ length: shape.positions.length / 3 }, (_, i) => bent(FORTY, cell, vertexOf(shape, i)))
    const normals = at.map((_, i) => { const w = vertexOf(shape, i); return sphereNormal(FORTY, cell, w.u, w.v, w.ox, w.oy, w.n) })
    normals.forEach((n, i) => {
      assert.ok(Math.abs(size(n) - 1) < 1e-6)
      const out = { x: at[i].x / size(at[i]), y: at[i].y / size(at[i]), z: at[i].z / size(at[i]) }
      if (!shape.side[i]) assert.ok(gap(n, out) < 1e-9, 'a top\'s normal points out from the centre')
      else assert.ok(Math.abs(dot(n, out)) < 1e-6, 'a wall\'s lies along the surface')
    })
    for (let t = 0; t < shape.indices.length; t += 3) {
      const [i, j, k] = [shape.indices[t], shape.indices[t + 1], shape.indices[t + 2]]
      const facing = cross(sub(at[j], at[i]), sub(at[k], at[i]))
      if (size(facing) < 1e-12) continue
      assert.ok(dot(facing, normals[i]) > 0 && dot(facing, normals[j]) > 0 && dot(facing, normals[k]) > 0, `ring ${ring} triangle ${t / 3} faces the way its normals do`)
    }
    // The flat pieces stay close to the sphere: no top vertex is off it, and no piece's middle sinks more than twice the sag.
    for (let t = 0; t < shape.indices.length; t += 3) {
      const corners = [0, 1, 2].map(c => shape.indices[t + c])
      if (corners.some(i => shape.side[i])) continue
      for (let c = 0; c < 3; c++) {
        const [p, q] = [at[corners[c]], at[corners[(c + 1) % 3]]]
        const sunk = FORTY.radius - size({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, z: (p.z + q.z) / 2 })
        assert.ok(sunk >= -1e-9 && sunk <= 2 * MAX_SAG + 1e-9, `${sunk} m`)
      }
    }
  }
})

test('which tile an address lies on: a ring\'s tile, a cap, or nothing where rounded corners meet', () => {
  const R = FORTY.radius
  assert.deepEqual(sphereTileAt(FORTY, { s: 5, across: 0 }), { ring: 9, tile: 0 }, 'the ride starts on the equator ring\'s first tile')
  assert.deepEqual(sphereTileAt(FORTY, { s: 15, across: 0 }), { ring: 9, tile: 1 })
  assert.deepEqual(sphereTileAt(FORTY, { s: 405, across: 0 }), { ring: 9, tile: 0 }, 's runs on from lap to lap')
  assert.deepEqual(sphereTileAt(FORTY, { s: -5, across: 0 }), { ring: 9, tile: 39 })
  assert.deepEqual(sphereTileAt(FORTY, { s: 5, across: 10 }), { ring: 8, tile: 0 }, 'ring 0 is nearest the left pole')
  assert.deepEqual(sphereTileAt(FORTY, { s: 5, across: -10 }), { ring: 10, tile: 0 })
  assert.deepEqual(sphereTileAt(FORTY, { s: 77, across: (Math.PI * R) / 2 }), { cap: 'left' })
  assert.deepEqual(sphereTileAt(FORTY, { s: 77, across: -(Math.PI * R) / 2 + 4.9 }), { cap: 'right' })
  assert.equal(sphereTileAt(FORTY, { s: 0.05, across: 4.95 }), null, 'where four rounded corners meet there is no tile')
  assert.equal(sphereTileAt(FORTY, { s: 5, across: 1000 }), null)
  for (const { ring, tile, cell } of tilesOf(FORTY)) {
    const lat = (cell.low + cell.high) / 2
    assert.deepEqual(sphereTileAt(FORTY, { s: cell.lon * R, across: lat * R }), { ring, tile })
  }
  // With a gap, a point between two tiles is on neither, and the caps draw back too.
  const apart = sphereGrid(radiusOf(40), THICK, { ...SKIN, gap: 1 })
  assert.equal(sphereTileAt(apart, { s: 10, across: 0 }), null)
  assert.deepEqual(sphereTileAt(apart, { s: 10.6, across: 0 }), { ring: 9, tile: 1 })
  assert.equal(sphereTileAt(apart, { s: 5, across: 5.3 }), null)
  assert.ok(Math.abs(capReach(apart) * R - 4.5) < 1e-9)
})

test('rings are drawn in batches by how finely their tiles are cut: finer toward the poles, the same on both halves', () => {
  const batches = sphereBatches(FORTY)
  assert.deepEqual(batches.flatMap(b => b.rings).sort((a, b) => a - b), FORTY.rings.map((_, i) => i), 'every ring is in one batch')
  assert.equal(batches.reduce((sum, b) => sum + b.tiles, 0), FORTY.tiles)
  assert.ok(batches.every((b, i) => !i || b.along > batches[i - 1].along))
  assert.ok(batches.every(b => b.rings.every(r => FORTY.rings[r].along === b.along && b.rings.includes(18 - r))))
  assert.equal(FORTY.rings[9].along, 7)
  assert.equal(FORTY.across, 7)
  assert.ok(FORTY.rings[0].along > 2 * FORTY.rings[9].along, `a tile by the pole spans 60°: ${FORTY.rings[0].along} pieces`)
})

test('a cap closes each pole: a round tile on the sphere, a ring\'s edge its own, with a wall round it', () => {
  const R = FORTY.radius
  for (const pole of [1, -1]) {
    const cap = sphereCap(FORTY, pole)
    const count = cap.positions.length / 3
    const at = i => ({ x: cap.positions[3 * i], y: cap.positions[3 * i + 1], z: cap.positions[3 * i + 2] })
    const normal = i => ({ x: cap.normals[3 * i], y: cap.normals[3 * i + 1], z: cap.normals[3 * i + 2] })
    assert.ok(gap(at(0), { x: 0, y: pole * R, z: 0 }) < 1e-4, 'its middle is the pole')
    assert.ok(Math.abs(cap.rim[0] - 5) < 1e-6, 'which is 5 m inside its outline')
    for (let i = 0; i < count; i++) {
      const p = at(i)
      const fromPole = Math.acos(Math.min(1, (pole * p.y) / size(p)))
      assert.ok(fromPole <= capReach(FORTY) + 1e-6)
      assert.ok(Math.abs(size(normal(i)) - 1) < 1e-6)
      if (cap.side[i]) {
        assert.ok(Math.abs(fromPole - capReach(FORTY)) < 1e-6 && cap.rim[i] === 0, 'the wall stands on the outline')
        assert.ok(Math.abs(dot(normal(i), p)) < 1e-4 && pole * normal(i).y < 0, 'and faces away from the pole')
        assert.ok(Math.abs(size(p) - R) < 1e-4 || Math.abs(size(p) - (R - THICK)) < 1e-4)
      } else {
        assert.ok(Math.abs(size(p) - R) < 1e-4)
        assert.ok(Math.abs(cap.rim[i] - R * (capReach(FORTY) - fromPole)) < 1e-4)
        assert.ok(gap(normal(i), { x: p.x / R, y: p.y / R, z: p.z / R }) < 1e-5)
      }
    }
    for (let t = 0; t < cap.indices.length; t += 3) {
      const [i, j, k] = [cap.indices[t], cap.indices[t + 1], cap.indices[t + 2]]
      const facing = cross(sub(at(j), at(i)), sub(at(k), at(i)))
      assert.ok(dot(facing, normal(i)) > 0, `${pole > 0 ? 'left' : 'right'} cap triangle ${t / 3} faces out`)
    }
  }
})

test('rolling the sphere ahead brings the place s metres round its equator to the top', () => {
  const R = FORTY.radius
  const { stand } = sphereRide(R, { behind: 30, height: 12, ahead: 39, lean: 0.6, glide: 0.2 })
  assert.deepEqual(stand, { up: { x: 0, y: 0, z: 1 }, ahead: { x: 1, y: 0, z: -0 }, left: { x: -0, y: 1, z: -0 } }, 'the rider stands on the top, facing forward')
  for (const s of [0, 10, 137, -42, 400]) {
    const { at } = sphereFrame(R, { s, across: 0 })
    assert.ok(gap(turned(sphereRoll(R, UNTURNED, stand, s, 0), at), { x: 0, y: 0, z: R }) < 1e-9, `${s} m`)
  }
  const lap = sphereRoll(R, UNTURNED, stand, 2 * Math.PI * R, 0)
  assert.ok(Math.abs(Math.abs(lap[3]) - 1) < 1e-12, 'one lap is one whole turn')
})

test('the sphere rolls any way, straight, and on without end', () => {
  const R = FORTY.radius
  const { stand } = sphereRide(R, { behind: 30, height: 12, ahead: 39, lean: 0.6, glide: 0.2 })
  const top = { x: 0, y: 0, z: R }
  const quarter = (Math.PI * R) / 2
  assert.ok(gap(turned(sphereRoll(R, UNTURNED, stand, 0, quarter), { x: 0, y: R, z: 0 }), top) < 1e-9, 'a quarter of the way round to the left brings the left pole to the top')
  assert.ok(gap(turned(sphereRoll(R, UNTURNED, stand, 0, -quarter), { x: 0, y: -R, z: 0 }), top) < 1e-9, 'and to the right, the right pole')
  // Any way: the place that far that way, along the great circle, comes to the top.
  for (const [ahead, left] of [[30, 40], [-70, 15], [5, -120]]) {
    const far = Math.hypot(ahead, left)
    const there = { x: (Math.sin(far / R) * R * ahead) / far, y: (Math.sin(far / R) * R * left) / far, z: Math.cos(far / R) * R }
    assert.ok(gap(turned(sphereRoll(R, UNTURNED, stand, ahead, left), there), top) < 1e-9, `${ahead} m ahead and ${left} m left`)
  }
  // In steps or at once is the same roll, and it never stops: a thousand laps on, the turn is still a turn.
  let turn = UNTURNED
  for (let i = 0; i < 50; i++) turn = sphereRoll(R, turn, stand, 0.6, 0.8)
  const once = sphereRoll(R, UNTURNED, stand, 30, 40)
  assert.ok(Math.hypot(...turn.map((n, i) => n - once[i])) < 1e-12, 'fifty steps of 1 m are one roll of 50 m')
  for (let i = 0; i < 4000; i++) turn = sphereRoll(R, turn, stand, 37, i % 7 ? 53 : -211)
  assert.ok(Math.abs(Math.hypot(...turn) - 1) < 1e-12 && Math.abs(size(turned(turn, top)) - R) < 1e-9)
  assert.equal(sphereRoll(R, turn, stand, 0, 0), turn, 'no push, no turn')
  // A roll is about the place it is made at: ahead then left is not left then ahead.
  const [one, other] = [sphereRoll(R, sphereRoll(R, UNTURNED, stand, quarter, 0), stand, 0, quarter), sphereRoll(R, sphereRoll(R, UNTURNED, stand, 0, quarter), stand, quarter, 0)]
  assert.ok(gap(turned(one, top), turned(other, top)) > R)
})

test('the rider\'s view stands behind and above the top and looks at the surface ahead; the overview sees the whole sphere', () => {
  const R = FORTY.radius
  const ride = { behind: 30, height: 12, ahead: 39, lean: 0.6, glide: 0.2 }
  const shot = sphereRide(R, ride)
  assert.ok(Math.abs(size(shot.from) - (R + 12)) < 1e-9, '12 m above the surface')
  assert.ok(Math.abs(Math.atan2(-shot.from.x, shot.from.z) * R - 30) < 1e-9 && shot.from.y === 0, '30 m back round the equator')
  assert.ok(Math.abs(size(shot.at) - R) < 1e-9 && Math.abs(Math.atan2(shot.at.x, shot.at.z) * R - 39) < 1e-9, 'looking at the surface 39 m ahead')
  assert.ok(gap(shot.up, { x: shot.from.x / (R + 12), y: 0, z: shot.from.z / (R + 12) }) < 1e-12, 'upright where it stands')
  const seen = sphereOverview(R)
  const far = size(seen.from)
  assert.deepEqual(seen.at, { x: 0, y: 0, z: 0 })
  assert.ok(Math.asin(R / far) < (FIELD_OF_VIEW / 2) * DEGREE && Math.asin(R / far) > 0.9 * (FIELD_OF_VIEW / 2) * DEGREE, 'the sphere fills the narrower side within the margin')
  assert.ok(Math.abs(Math.asin(seen.from.z / far) / DEGREE - LOOP_ELEVATION) < 1e-9)
  assert.ok(seen.from.x < 0 && Math.abs(Math.atan2(-seen.from.y, -seen.from.x) / DEGREE - SPHERE_SIDE) < 1e-9, 'from behind and to the right, the sun\'s side')
  assert.ok(seen.from.x * LIGHT.sunDirection.x + seen.from.y * LIGHT.sunDirection.y + seen.from.z * LIGHT.sunDirection.z > 0, 'so it sees more of the lit half than the dark')
  // It stands over the middle of what it sees: ahead is up the picture, left is to the picture's left.
  const toward = { x: seen.from.x / far, y: seen.from.y / far, z: seen.from.z / far }
  assert.ok(gap(seen.stand.up, toward) < 1e-12 && Math.abs(dot(seen.stand.ahead, toward)) < 1e-12 && seen.stand.ahead.z > 0 && Math.abs(size(seen.stand.ahead) - 1) < 1e-12)
  assert.ok(gap(seen.stand.left, cross(toward, seen.stand.ahead)) < 1e-12 && Math.abs(seen.stand.left.z) < 1e-12)
  assert.deepEqual(seen.up, { x: 0, y: 0, z: 1 })
})

test('laid flat, a tile is a plate on its cell\'s corners, inside the sphere, sharing its sides with its neighbours', () => {
  const R = FORTY.radius
  const sharp = sphere(40, { ...SKIN, cornerRadius: 0 })
  const place = (lon, lat) => sphereFrame(R, { s: lon * R, across: lat * R }).at
  for (const ring of [0, 1, 5, 9, 18]) {
    const [cell, next] = [sphereCell(sharp, ring, 2), sphereCell(sharp, ring, 3)]
    const flat = flatTile(sharp, cell)
    for (const [u, v] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      const corner = onFlat(sharp, cell, u, v, 0, 0, 0)
      assert.ok(gap(corner, place(cell.lon + u * cell.span, v < 0 ? cell.low : cell.high)) < 1e-9, `ring ${ring}: its corners are its cell's, on the sphere`)
    }
    for (const [u, v] of [[0, 0], [0.3, -0.2], [-0.5, 0.1], [0.5, 0.5]]) {
      const at = onFlat(sharp, cell, u, v, 0, 0, 0)
      assert.ok(Math.abs(dot(sub(at, flat.centre), flat.up)) < 1e-9 && size(at) < R + 1e-9, `ring ${ring}: it is flat, and nowhere outside the sphere`)
      assert.ok(gap(onFlat(sharp, cell, u, v, 0, 0, 1), add(at, flat.up, -THICK)) < 1e-9, 'its underside is straight below its top')
    }
    assert.ok(size(flat.centre) < R && dot(flat.up, flat.centre) > 0 && gap(cross(flat.forward, flat.left), flat.up) < 1e-9, 'its middle is inside the sphere, and it faces out')
    for (const v of [-0.5, 0, 0.5]) assert.ok(gap(onFlat(sharp, cell, 0.5, v, 0, 0, 0), onFlat(sharp, next, -0.5, v, 0, 0, 0)) < 1e-9, `ring ${ring}: its side is its neighbour's`)
  }
  // With a gap, neighbours' sides are that far apart, less the little their plates lean from each other.
  const apart = sphere(40, { ...SKIN, cornerRadius: 0, gap: 1 })
  const between = gap(onFlat(apart, sphereCell(apart, 9, 2), 0.5, 0, 0, 0, 0), onFlat(apart, sphereCell(apart, 9, 3), -0.5, 0, 0, 0, 0))
  assert.ok(between > 0.99 && between <= 1, `${between} m`)
  // Its corners are round in metres on the plate.
  const cell = sphereCell(FORTY, 9, 0)
  for (const [ox, oy] of [[1, 0], [Math.SQRT1_2, Math.SQRT1_2], [0, 1]]) assert.ok(Math.abs(gap(onFlat(FORTY, cell, 0.5, 0.5, ox, oy, 0), onFlat(FORTY, cell, 0.5, 0.5, 0, 0, 0)) - 1) < 2e-3)
  // A corner radius never more than the plate has room for.
  const wide = sphere(40, { ...SKIN, gap: 6 })
  assert.ok(wide.rings.every((_, ring) => { const f = flatTile(wide, sphereCell(wide, ring, 0)); return f.corner >= 0 && f.corner <= f.tall - 3 + 1e-12 }))
})

test('laid flat, a cap is a disc with its edge on the sphere', () => {
  const R = FORTY.radius
  for (const pole of [1, -1]) {
    const cap = sphereCap(FORTY, pole, true)
    const at = i => ({ x: cap.positions[3 * i], y: cap.positions[3 * i + 1], z: cap.positions[3 * i + 2] })
    const count = cap.positions.length / 3
    const tops = Array.from({ length: count }, (_, i) => i).filter(i => !cap.side[i])
    const level = pole * R * Math.cos(capReach(FORTY))
    assert.ok(tops.every(i => Math.abs(at(i).y - level) < 1e-4 && cap.normals[3 * i + 1] === pole && cap.normals[3 * i] === 0 && cap.normals[3 * i + 2] === 0), 'its top is flat and faces along the axis')
    assert.ok(tops.every(i => Math.abs(Math.hypot(at(i).x, at(i).z) + cap.rim[i] - R * Math.sin(capReach(FORTY))) < 1e-4), '`rim` is how far inside its edge a vertex is')
    assert.ok(tops.filter(i => cap.rim[i] === 0).every(i => Math.abs(size(at(i)) - R) < 1e-4), 'its edge is on the sphere')
    const walls = Array.from({ length: count }, (_, i) => i).filter(i => cap.side[i])
    assert.ok(walls.every(i => Math.abs(cap.normals[3 * i + 1]) < 1e-9 && (Math.abs(at(i).y - level) < 1e-4 || Math.abs(at(i).y - (level - pole * THICK)) < 1e-4)), 'its wall goes straight down from its edge')
    for (let t = 0; t < cap.indices.length; t += 3) {
      const [i, j, k] = [cap.indices[t], cap.indices[t + 1], cap.indices[t + 2]]
      const facing = cross(sub(at(j), at(i)), sub(at(k), at(i)))
      assert.ok(dot(facing, { x: cap.normals[3 * i], y: cap.normals[3 * i + 1], z: cap.normals[3 * i + 2] }) > 0, `flat ${pole > 0 ? 'left' : 'right'} cap triangle ${t / 3} faces out`)
    }
  }
})

test('makeSphere draws flat tiles with one uncut shape for every ring, and flat caps', () => {
  const scene = new THREE.Scene()
  const colours = { top: '#0a0a0a', edge: '#232323' }
  const [bentOne, flat] = [false, true].map(how => makeSphere({ three: THREE, scene }, FORTY, SKIN, role => colours[role], how))
  assert.ok(flat.flat && !bentOne.flat)
  assert.equal(flat.count, 510)
  assert.equal(flat.batches, 1)
  assert.equal(flat.object.children.length, 3)
  const tiles = flat.object.children[0]
  assert.equal(tiles.geometry.instanceCount, 508)
  assert.equal(tiles.geometry.getAttribute('position').count, sphereTileShape(1, 1).positions.length / 3)
  assert.ok(tiles.material.positionNode && tiles.material.colorNode && tiles.material.normalNode)
  assert.ok(flat.triangles < bentOne.triangles / 2, `${flat.triangles} triangles flat, ${bentOne.triangles} bent`)
  flat.dispose()
  bentOne.dispose()
})

test('makeSphere draws each batch\'s shape once a tile, and a cap at each pole, as one object that turns', () => {
  const scene = new THREE.Scene()
  const colours = { top: '#0a0a0a', edge: '#232323' }
  const drawn = makeSphere({ three: THREE, scene }, FORTY, SKIN, role => colours[role])
  const batches = sphereBatches(FORTY)
  assert.equal(drawn.count, 510)
  assert.equal(drawn.batches, batches.length)
  assert.equal(drawn.object.children.length, batches.length + 2)
  batches.forEach((batch, i) => {
    const { geometry, material } = drawn.object.children[i]
    assert.equal(geometry.instanceCount, batch.tiles)
    for (const name of ['cell', 'corner']) assert.ok(geometry.getAttribute(name).isInstancedBufferAttribute, `${name} is per tile`)
    assert.equal(geometry.getAttribute('cell').count, batch.tiles)
    assert.equal(geometry.boundingSphere.radius, FORTY.radius)
    assert.ok(material.positionNode && material.normalNode && material.colorNode)
    assert.equal(material, drawn.object.children[0].material, 'one material draws every ring')
  })
  const first = sphereCell(FORTY, batches[0].rings[0], 0)
  assert.deepEqual([...drawn.object.children[0].geometry.getAttribute('cell').array.slice(0, 4)], [first.lon, first.span, first.low, first.high].map(Math.fround))
  const caps = drawn.object.children.slice(-2)
  assert.deepEqual(caps.map(c => c.name), ['sphere left cap', 'sphere right cap'])
  assert.ok(caps.every(c => c.geometry.getAttribute('rim') && c.material.colorNode && !c.material.positionNode))
  assert.equal(drawn.triangles, drawn.object.children.reduce((sum, c) => sum + (c.geometry.index.count / 3) * (c.geometry.instanceCount ?? 1), 0))
  const to = sphereRoll(FORTY.radius, UNTURNED, sphereRide(FORTY.radius, { behind: 30, height: 12, ahead: 39, lean: 0.6, glide: 0.2 }).stand, 100, -30)
  drawn.turn(to)
  assert.deepEqual(drawn.object.quaternion.toArray(), [...to])
  const place = new THREE.Vector3(3, -4, 5).applyQuaternion(drawn.object.quaternion)
  assert.ok(gap(place, turned(to, { x: 3, y: -4, z: 5 })) < 1e-12, 'turned as the maths turns it')
  scene.add(drawn.object)
  drawn.dispose()
  assert.equal(drawn.object.parent, null)
})
