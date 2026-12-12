import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldsOf, problems as itemProblems, stepControls } from '@brgv/item'
import { FLAT, check, elementProblems, emptyRecord, libraryProblems, placed, stack } from '@brgv/world'
import * as motifs from '../src/index.ts'

const { DUNES_V1, SKY_V1, LIBRARY, SLOTS, dunesHeight, outlineOf, shapeOf } = motifs
const record = (...terrain) => ({ ...emptyRecord('a-world'), terrain })
const withBlobs = (blobs = {}, crests = {}, dunes = {}) => ({
  blobs: { ...DUNES_V1.defaults.blobs, ...blobs },
  crests: { ...DUNES_V1.defaults.crests, ...crests },
  dunes: { ...DUNES_V1.defaults.dunes, ...dunes },
})

test('the library is Dunes v1 and Sky v1, under one name, and keeps the contract', () => {
  assert.deepEqual(LIBRARY.map(each => `${each.id} v${each.version}`), ['dunes v1', 'sky v1'])
  assert.deepEqual(libraryProblems(LIBRARY), [])
  assert.deepEqual(elementProblems(DUNES_V1), [])
  assert.deepEqual(elementProblems(SKY_V1), [])
})

test('each element is a swatch item, its settings its controls and its stages its stepper', () => {
  assert.deepEqual(itemProblems(motifs), [])
  const dunes = motifs.items.find(item => item.id === 'dunes/v1')
  const sky = motifs.items.find(item => item.id === 'sky/v1')
  assert.equal(dunes.name, 'Dunes v1')
  assert.equal(sky.name, 'Sky v1')
  assert.deepEqual(dunes.steps.steps.map(each => each.value), ['blobs', 'crests', 'dunes'])
  assert.deepEqual(sky.steps.steps.map(each => each.value), ['light', 'haze'])
  assert.deepEqual(dunes.data.picked, { blobs: '1', crests: '1' })
  const [blobs, crests, piled] = dunes.steps.steps
  assert.equal(blobs.pick.control, 'picked.blobs')
  assert.deepEqual(Object.keys(blobs.pick.controls), [...SLOTS])
  assert.deepEqual(blobs.pick.controls['3'], ['settings.blobs.seeds.3', 'settings.blobs.lobes.3', 'settings.blobs.depths.3'])
  assert.deepEqual(crests.pick.controls['6'], ['settings.crests.seeds.6'])
  assert.equal(piled.pick, undefined)
  const fields = Object.fromEntries(fieldsOf(dunes.controls).map(field => [field.path, field]))
  assert.deepEqual(fields['picked.blobs'].options, [...SLOTS])
  assert.deepEqual([fields['settings.blobs.count'].min, fields['settings.blobs.count'].max, fields['settings.blobs.count'].default], [1, 6, 4])
  assert.match(fields['settings.blobs.count'].says, /above this number is not there, and its settings do nothing/, 'it says where it describes itself that slots above the count do nothing')
  assert.deepEqual(stepControls(blobs, { 'picked.blobs': '4' }), ['settings.blobs.count', 'settings.blobs.first', 'settings.blobs.apart', 'picked.blobs', 'settings.blobs.seeds.4', 'settings.blobs.lobes.4', 'settings.blobs.depths.4'])
})

test('the docs list each element with its controls and an example that draws it', async () => {
  const docs = await motifs.docs()
  assert.deepEqual(Object.keys(docs), motifs.items.map(item => item.id))
  assert.equal(docs['dunes/v1'].parts[0].name, 'DUNES_V1')
  assert.match(docs['dunes/v1'].examples[1].code, /drawWorld/)
  assert.deepEqual(docs['sky/v1'].tokens, ['--blue'])
})

const [LOBES, DEPTHS] = [[1, 2, 3, 4, 5, 6], [0, 0.3, 0.6, 0.9]]

test('blobs never cross: each outline lies wholly outside the one inside it, whatever each blob’s seed, lobes and depth', () => {
  for (const lobes of [1, 3, 6]) {
    for (const depth of [0, 0.5, 0.9]) {
      for (let base = 1; base <= 99; base += 7) {
        const seeds = Object.fromEntries(SLOTS.map((n, k) => [n, ((base + 13 * k) % 99) + 1]))
        // Each blob its own lobes and depth: this one's, and its neighbours' others, so deep and shallow meet.
        const mixed = (k, of, values) => (k % 2 ? of : values[(k + base) % values.length])
        const own = values => Object.fromEntries(SLOTS.map((n, k) => [n, mixed(k, values === LOBES ? lobes : depth, values)]))
        const shape = shapeOf(withBlobs({ count: 6, seeds, lobes: own(LOBES), depths: own(DEPTHS), first: 20, apart: 20 }))
        assert.equal(shape.count, 6)
        for (let k = 1; k < 6; k++) {
          const [inner, outer] = [shape.radii[k - 1], shape.radii[k]]
          for (let i = 0; i < inner.length; i++) assert.ok(outer[i] - inner[i] >= 20 * 0.1 - 1e-3, `blob ${k + 1} is clear of blob ${k} at ${i} (lobes ${lobes}, depth ${depth}, seeds from ${base})`)
        }
        for (let i = 0; i < shape.radii[0].length; i++) assert.ok(shape.radii[0][i] > 0)
      }
    }
  }
})

test('each blob has its own lobes and depth: changing one blob’s changes only that blob and those outside it', () => {
  const a = shapeOf(DUNES_V1.defaults)
  const { lobes, depths } = DUNES_V1.defaults.blobs
  const b = shapeOf(withBlobs({ lobes: { ...lobes, 2: 6 } }))
  const c = shapeOf(withBlobs({ depths: { ...depths, 2: 0 } }))
  for (const other of [b, c]) {
    assert.deepEqual(other.radii[0], a.radii[0], 'blob 1 is as it was')
    assert.notDeepEqual(other.radii[1], a.radii[1], 'blob 2 has changed')
  }
  // At depth 0 blob 2 is pushed by nothing: it lies exactly `apart` outside blob 1 all the way round.
  for (let i = 0; i < c.radii[0].length; i += 97) assert.ok(Math.abs(c.radii[1][i] - c.radii[0][i] - 60) < 1e-3)
})

test('the same settings always give the same dunes; another seed gives another blob', () => {
  const [a, b] = [shapeOf(DUNES_V1.defaults), shapeOf(DUNES_V1.defaults)]
  assert.deepEqual(a, b)
  const other = shapeOf(withBlobs({ seeds: { ...DUNES_V1.defaults.blobs.seeds, 2: 40 } }))
  assert.deepEqual(other.radii[0], a.radii[0], 'blob 1 is as it was')
  assert.notDeepEqual(other.radii[1], a.radii[1], 'blob 2 has changed')
})

test('a slot above the count does nothing: its settings change neither the land nor the drawing', () => {
  const two = withBlobs({ count: 2 })
  const { seeds, lobes, depths } = DUNES_V1.defaults.blobs
  const changed = withBlobs({ count: 2, seeds: { ...seeds, 5: 77 }, lobes: { ...lobes, 3: 6 }, depths: { ...depths, 4: 0.9 } }, { seeds: { ...DUNES_V1.defaults.crests.seeds, 6: 3 } })
  assert.deepEqual(shapeOf(changed), shapeOf(two))
  const [x, y] = [37, -81]
  assert.equal(DUNES_V1.make(changed, FLAT).land.height(x, y), DUNES_V1.make(two, FLAT).land.height(x, y))
})

test('the dunes: a ridge on each outline, at its height plus its path’s rise; level at the middle and past the reach', () => {
  const shape = shapeOf(DUNES_V1.defaults)
  assert.equal(dunesHeight(shape, 0, 0), 0, 'the hollow in the middle is down to the level')
  assert.equal(dunesHeight(shape, shape.reach + 1, 0), 0)
  for (let k = 0; k < shape.count; k++) {
    for (const p of outlineOf(shape, k, 64)) assert.ok(Math.abs(dunesHeight(shape, p.x, p.y) - (shape.height + p.rise)) < 0.05, `the ridge of dune ${k + 1} is on its outline`)
  }
  // Between two ridges the sand comes down to the level.
  const [inner, outer] = [outlineOf(shape, 0, 8)[0], outlineOf(shape, 1, 8)[0]]
  let low = Infinity
  for (let t = 0; t <= 1; t += 0.001) low = Math.min(low, dunesHeight(shape, inner.x + t * (outer.x - inner.x), 0))
  assert.ok(low < 0.05)
  for (const p of [[3, 4], [100, 20], [-160, 90]]) assert.ok(dunesHeight(shape, ...p) >= 0 && dunesHeight(shape, ...p) <= shape.top + 1e-6)
})

test('blobs and crests leave the land as it was given; dunes pile on it', () => {
  const given = { height: (x, y) => x / 100, slope: () => ({ x: 0.01, y: 0 }) }
  for (const stage of ['blobs', 'crests']) {
    const made = DUNES_V1.make(DUNES_V1.defaults, given, stage)
    assert.equal(made.land, given)
    assert.equal(made.part.stage, stage)
  }
  const piled = DUNES_V1.make(DUNES_V1.defaults, given)
  assert.equal(piled.part.stage, 'dunes')
  const shape = shapeOf(DUNES_V1.defaults)
  assert.equal(piled.land.height(70, 10), 0.7 + dunesHeight(shape, 70, 10))
})

test('the sky fills the air and hands the land on; its haze is made at its second stage', () => {
  const given = { height: () => 3, slope: () => ({ x: 0, y: 0 }) }
  const lit = SKY_V1.make(SKY_V1.defaults, given, 'light')
  assert.equal(lit.land, given)
  assert.deepEqual([lit.part.haze, lit.part.pale], [null, 0])
  const hazed = SKY_V1.make(SKY_V1.defaults, given)
  assert.deepEqual([hazed.land, hazed.part.haze, hazed.part.pale, hazed.part.swatch], [given, 900, 0.5, 'blue'])
  assert.ok(Math.abs(Math.hypot(hazed.part.sun.x, hazed.part.sun.y, hazed.part.sun.z) - 1) < 1e-12)
  assert.ok(Math.abs(hazed.part.sun.z - Math.sin((15 * Math.PI) / 180)) < 1e-12)
})

test('a world of Dunes v1 under Sky v1 passes the check, and stacks in Terrain’s order', () => {
  const world = record(placed(DUNES_V1), placed(SKY_V1))
  assert.deepEqual(check(world, LIBRARY), { ok: true, problems: [] })
  const stacked = stack(world, LIBRARY)
  assert.equal(stacked.ok, true)
  assert.deepEqual(stacked.laid.map(each => each.version.id), ['dunes', 'sky'])
  assert.equal(stacked.laid[1].before, stacked.laid[0].land)
  assert.equal(stacked.shaped, true)
  const alone = stack(world, LIBRARY, { at: 0, stage: 'blobs' })
  assert.deepEqual([alone.laid.length, alone.laid[0].part.stage, alone.shaped], [1, 'blobs', false])
})

test('every drawing loads by itself, from its element’s own folder', async () => {
  for (const version of LIBRARY) assert.equal(typeof (await version.drawing()).draw, 'function')
})
