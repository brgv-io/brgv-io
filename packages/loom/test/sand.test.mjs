import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SAND, SAND_BESIDE_MOST, SAND_CLEAR, SAND_STAND, SAND_TILT, SAND_VIEW, describeSand, fieldAt, sandBedded, sandBeside, sandCrest, sandForm, sandHeight, sandPressed, sandUnder, sandView, wanderOf } from '../src/index.ts'

const sand = { id: 'sand', name: 'Sand', says: 'Sand.', range: 400, dunes: { height: 14, length: 110 }, crests: { shape: 'rows', radius: 55, wander: 12 }, grain: { size: 1 }, haze: { height: 2 }, light: { swatch: 'blue', strength: 1 }, body: 'line' }
const places = Array.from({ length: 41 }, (_, i) => -200 + i * 10)

test('the sand is never under z 0 nor over its dunes\' height', () => {
  for (const x of places) for (const y of places) {
    const h = sandHeight(sand, x, y)
    assert.ok(h >= 0 && h <= sand.dunes.height, `${h} at ${x}, ${y}`)
  }
})

test('the dunes rise most of their height in the middle, and are flat at the edge and past it', () => {
  const middle = places.filter(x => Math.abs(x) <= 100).map(x => sandHeight(sand, x, 0))
  assert.ok(Math.max(...middle) - Math.min(...middle) > sand.dunes.height * 0.6)
  for (const turn of [0, 1, 2, 3, 4, 5]) assert.equal(sandHeight(sand, 200 * Math.cos(turn), 200 * Math.sin(turn)), 0)
  assert.equal(sandHeight(sand, 300, 300), 0)
})

test('the dunes keep their full height up to where the edge starts to flatten them', () => {
  const inside = (SAND.edge * sand.range) / 2
  const flat = { ...sand, dunes: { height: 0, length: 110 } }
  assert.equal(sandHeight(flat, 10, 10), 0)
  const heights = places.filter(x => Math.abs(x) < inside).map(x => sandHeight(sand, x, 20))
  assert.ok(Math.max(...heights) > sand.dunes.height * 0.8)
})

test('a longer dune length sets the crests further apart', () => {
  const crests = length => {
    const s = { ...sand, range: 4000, dunes: { height: 14, length } }
    const h = Array.from({ length: 1000 }, (_, i) => sandHeight(s, i - 500, 0))
    return h.filter((v, i) => i > 0 && i < h.length - 1 && v > h[i - 1] && v >= h[i + 1]).length
  }
  assert.ok(crests(50) > crests(200))
})

test('the camera circles the middle at a share of the range, looks at it, and never goes under the sand', () => {
  const view = sandView(sand, SAND_VIEW)
  assert.deepEqual(view.at, { x: 0, y: 0, z: 7 })
  const away = Math.hypot(view.from.x, view.from.y)
  assert.ok(Math.abs(away - sand.range * SAND_STAND.away * Math.cos(SAND_VIEW.tilt)) < 1e-9)
  for (let turn = 0; turn < 7; turn += 0.1) {
    const { from } = sandView(sand, { turn, tilt: 0 })
    assert.ok(from.z >= sandHeight(sand, from.x, from.y) + SAND_STAND.clear - 1e-9)
  }
  const over = sandView(sand, { turn: 0, tilt: 9 })
  assert.ok(Math.abs(Math.atan2(over.from.z, Math.hypot(over.from.x, over.from.y)) - SAND_TILT.most) < 1e-9)
})

test('sand is described in one line', () => {
  assert.equal(describeSand(sand), '400 m across, dunes 14 m high and 110 m apart, grains blown 2 m up, lit blue')
})

const rings = { ...sand, dunes: { height: 14, length: 64 }, crests: { shape: 'rings', radius: 32, wander: 12 } }
const round = (radius, n = 72) => Array.from({ length: n }, (_, i) => ({ x: radius * Math.cos((i / n) * 2 * Math.PI), y: radius * Math.sin((i / n) * 2 * Math.PI) }))

test('in rings the first crest is a true circle at the dunes\' full height', () => {
  for (const p of round(32)) {
    assert.ok(Math.abs(sandHeight(rings, p.x, p.y) - 14) < 1e-9)
    for (const by of [0.9, 1.1]) assert.ok(sandHeight(rings, p.x * by, p.y * by) < 14)
  }
})

test('with crests two radii apart the middle of the rings is a hollow', () => {
  assert.ok(sandHeight(rings, 0, 0) < 14 * 0.25)
})

test('the other rings wander: the next crest is nearer the middle in one direction than in another, and not at all with no wander', () => {
  const crestOut = (s, turn) => {
    let [best, at] = [-1, 0]
    for (let r = 70; r <= 120; r += 0.25) {
      const h = sandCrest(s, r * Math.cos(turn), r * Math.sin(turn))
      if (h > best) [best, at] = [h, r]
    }
    return at
  }
  const turns = Array.from({ length: 24 }, (_, i) => (i / 24) * 2 * Math.PI)
  const wandering = turns.map(t => crestOut(rings, t))
  assert.ok(Math.max(...wandering) - Math.min(...wandering) > 6)
  const still = { ...rings, crests: { ...rings.crests, wander: 0 } }
  const fixed = turns.map(t => crestOut(still, t))
  assert.ok(Math.max(...fixed) - Math.min(...fixed) < Math.max(...wandering) - Math.min(...wandering))
})

test('rings wander no further than a share of a crest\'s length, so crests never meet', () => {
  assert.equal(wanderOf(rings), 12)
  assert.equal(wanderOf({ ...rings, crests: { ...rings.crests, wander: 40 } }), SAND.strayMost * 64)
  // Going out from the middle, the place along the rings never turns back.
  for (const t of [0, 1, 2, 3, 4, 5]) {
    const wild = { ...rings, range: 4000, crests: { ...rings.crests, wander: 40 } }
    const h = Array.from({ length: 2400 }, (_, i) => sandCrest(wild, (i / 4) * Math.cos(t), (i / 4) * Math.sin(t)))
    const crests = h.filter((v, i) => i > 0 && i < h.length - 1 && v > h[i - 1] && v >= h[i + 1]).length
    assert.ok(crests >= 8 && crests <= 14, `${crests} crests in 600 m`)
  }
})

test('sand set under a ring that leans is under all of it, and as high as it can be', () => {
  // A band 10 m wide on the first crest, leaning 16 degrees toward the middle, its middle line at z 0, 0.2 m thick.
  const lean = (16 * Math.PI) / 180
  const middle = { x: 5, y: 40 }
  const points = [-5, 0, 5].flatMap(across => round(32 - across * Math.cos(lean)).map(p => ({ x: p.x + middle.x, y: p.y + middle.y, z: -across * Math.sin(lean) - 0.2 })))
  const z = sandUnder(rings, points, middle)
  const gaps = points.map(p => p.z - (z + sandHeight(rings, p.x - middle.x, p.y - middle.y)))
  assert.ok(Math.abs(Math.min(...gaps) - SAND_CLEAR) < 1e-9)
  // The crest comes within a metre of the band's middle line.
  assert.ok(-0.2 - (z + 14) < 1)
})

test('rings are said in the one line', () => {
  assert.equal(describeSand(rings), '400 m across, dunes 14 m high and 64 m apart, in rings round a first crest 32 m out, grains blown 2 m up, lit blue')
})

test('with a field the first crest runs along the field\'s line and is lifted as the line is', () => {
  // A straight line along y at x 10, 3 m up: distance is x - 10, signed.
  const cells = 64
  const field = { cells, span: 320, data: new Float32Array(cells * cells * 2) }
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) {
    field.data[2 * (j * cells + i)] = ((i + 0.5) / cells - 0.5) * 320 - 10
    field.data[2 * (j * cells + i) + 1] = 3
  }
  assert.ok(Math.abs(fieldAt(field, 42, 7).out - 32) < 1e-4)
  for (const y of [-40, 0, 25]) {
    assert.ok(Math.abs(sandHeight(rings, 10, y, field) - 17) < 1e-4)
    assert.ok(sandHeight(rings, 30, y, field) < 14)
  }
  // A crest's length from the line the sand is not lifted: it is no higher than the dunes.
  assert.ok(sandHeight(rings, 10 + 64, 0, field) <= 14 + 1e-9)
})

test('a bed presses the sand flat under what lies on the first crest, leaning as it leans, and leaves the dunes past its margin', () => {
  const round = { id: 'sand', name: 'Sand', says: 'Sand.', range: 400, dunes: { height: 14, length: 64 }, crests: { shape: 'rings', radius: 32, wander: 12 }, grain: { size: 1 }, haze: { height: 2 }, light: { swatch: 'blue', strength: 1 }, body: 'line', surface: 'texture' }
  const bedded = { ...round, bed: { width: 10, tilt: 0.2 } }
  // Across the bed the sand is a straight line through the crest's top, rising 0.2 m a metre outward.
  for (const out of [-5, -2, 0, 3, 5]) assert.ok(Math.abs(sandHeight(bedded, 32 + out, 0) - (14 + 0.2 * out)) < 1e-9, `at ${out}`)
  // Past the margin it is the dunes as they were.
  const past = 32 + 5 + SAND.bed.margin + 0.5
  assert.equal(sandHeight(bedded, past, 0), sandHeight(round, past, 0))
  assert.equal(sandPressed(round, 32, 0), null)
  assert.equal(sandPressed(bedded, 32, 0).share, 1)
  // Set by its bed, the sand is just under the underside of what lies on it.
  assert.ok(Math.abs(sandBedded(bedded, 5, 0.2) + 14 - (5 - 0.2 - SAND.bed.under)) < 1e-9)
})

test('a sand\'s form is its height, its crest and its slope at every corner of its sheet, row by row from low y', () => {
  const cells = 32
  const form = sandForm(sand, undefined, cells)
  assert.equal(form.length, 4 * (cells + 1) ** 2)
  const at = (i, j) => 4 * (j * (cells + 1) + i)
  const place = k => (k / cells - 0.5) * sand.range
  for (const [i, j] of [[0, 0], [16, 16], [20, 9], [7, 30], [32, 32]]) {
    assert.equal(form[at(i, j)], Math.fround(sandHeight(sand, place(i), place(j))), `height at ${i}, ${j}`)
    assert.equal(form[at(i, j) + 1], Math.fround(sandCrest(sand, place(i), place(j))), `crest at ${i}, ${j}`)
  }
  // The slope is the rise between the corners either side, a metre: the slope of the sheet as it is drawn.
  const cell = sand.range / cells
  assert.ok(Math.abs(form[at(20, 9) + 2] - (form[at(21, 9)] - form[at(19, 9)]) / (2 * cell)) < 1e-6)
  assert.ok(Math.abs(form[at(20, 9) + 3] - (form[at(20, 10)] - form[at(20, 8)]) / (2 * cell)) < 1e-6)
  // And near what the sand itself rises by there.
  const e = 0.5
  assert.ok(Math.abs(form[at(20, 9) + 2] - (sandHeight(sand, place(20) + e, place(9)) - sandHeight(sand, place(20) - e, place(9))) / (2 * e)) < 0.05)
  // At the sheet's edge the sand is at z 0, and its slope is the rise to the one corner beside it.
  assert.equal(form[at(0, 16)], 0)
  assert.ok(Math.abs(form[at(0, 16) + 2] - form[at(1, 16)] / cell) < 1e-6)
})

test('a form written over another is the same form, and a bed has a true slope, and says how far each corner is past its edge', () => {
  const round = { id: 'sand', name: 'Sand', says: 'Sand.', range: 400, dunes: { height: 14, length: 64 }, crests: { shape: 'rings', radius: 32, wander: 12 }, grain: { size: 1 }, haze: { height: 2 }, light: { swatch: 'blue', strength: 1 }, body: 'line', surface: 'texture' }
  const bedded = { ...round, bed: { width: 10, tilt: 0.2 } }
  const cells = 256
  const form = sandForm(bedded, undefined, cells)
  const again = sandForm(bedded, undefined, cells, sandForm(round, undefined, cells))
  assert.deepEqual(again, form)
  const at = (i, j) => 4 * (j * (cells + 1) + i)
  const place = k => (k / cells - 0.5) * bedded.range
  // On the first crest, 32 m out along x: under what lies there the bed leans as it leans.
  const [i, j] = [Math.round((32 / bedded.range + 0.5) * cells), cells / 2]
  assert.ok(Math.abs(place(i) - 32) < 1 && place(j) === 0)
  assert.ok(Math.abs(form[at(i, j) + 2] - 0.2) < 1e-4 && Math.abs(form[at(i, j) + 3]) < 1e-4)
  // The crest is the dunes' own everywhere: the shadow under and round a bed is the drawer's, from how far past the
  // bed's edge each corner is. Under the bed that is below 0; past it, the metres past; with no bed, as far as is said.
  const past = Math.round(((32 + 5 + 4) / bedded.range + 0.5) * cells)
  for (const k of [i, past]) assert.equal(form[at(k, j) + 1], Math.fround(sandCrest(bedded, place(k), 0)))
  const beside = sandBeside(bedded, undefined, cells)
  assert.equal(beside.length, (cells + 1) ** 2)
  const one = (i, j) => beside[j * (cells + 1) + i]
  assert.ok(one(i, j) < 0 && Math.abs(one(i, j) - (Math.abs(place(i) - 32) - 5)) < 1e-4)
  assert.ok(Math.abs(one(past, j) - (place(past) - 32 - 5)) < 1e-4 && one(past, j) > SAND.bed.shade)
  assert.equal(one(0, 0), SAND_BESIDE_MOST)
  assert.ok(sandBeside(round, undefined, cells).every(far => far === SAND_BESIDE_MOST))
  assert.deepEqual(sandBeside(bedded, undefined, cells, sandBeside(round, undefined, cells)), beside)
})
