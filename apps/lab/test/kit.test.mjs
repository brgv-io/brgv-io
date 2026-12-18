// The kit as the lab shows it: which elements there are, and how a size is said.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FIELD_OF_VIEW, THREE_QUARTER, viewAt } from '@brgv/loom'
import { NOTHING, boundsOf, viewOf } from '../src/frame/bounds.ts'
import { held, trianglesOf } from '../src/kit/code.ts'
import { fieldsOf, valuesFor } from '../src/kit/controls.ts'
import { KIT, kitElement, measuresOf, sizeLine } from '../src/kit/index.ts'
import { settingOf, shownOf } from '../src/kit/shown.ts'

test('the kit holds the tile, found by its id', () => {
  assert.deepEqual(KIT.map(each => each.id), ['tile'])
  assert.equal(kitElement('tile')?.name, 'Tile')
  assert.equal(kitElement('nothing'), undefined)
})

test('the tile’s size is said in units on its card, and in units and metres on its page', () => {
  const tile = kitElement('tile')
  assert.equal(sizeLine(tile), '1 × 1 × 0.2 units')
  assert.deepEqual(measuresOf(tile), [
    { name: 'Width', units: '1 unit', metres: '1 m' },
    { name: 'Length', units: '1 unit', metres: '1 m' },
    { name: 'Height', units: '0.2 units', metres: '0.2 m' },
  ])
})

const CONTROLS = {
  height: { title: 'Height', says: 'How high the block is, in metres.', value: 0.4, min: 0.2, max: 2, step: 0.2 },
  colour: { title: 'Colour', says: 'The colour of the block.', options: ['tile-black', 'tile-white'] },
}

test('an element in progress’s controls are drawn in the order it gives them: a range as a number, a pick from its first option', () => {
  assert.deepEqual(fieldsOf(CONTROLS), [
    { path: 'height', title: 'Height', says: 'How high the block is, in metres.', type: 'number', min: 0.2, max: 2, step: 0.2, default: 0.4 },
    { path: 'colour', title: 'Colour', says: 'The colour of the block.', type: 'select', options: ['tile-black', 'tile-white'], default: 'tile-black' },
  ])
  assert.deepEqual(fieldsOf({}), [])
})

test('the page holds a value for every control: what was set where it still fits, the default where it does not', () => {
  const fields = fieldsOf(CONTROLS)
  assert.deepEqual(valuesFor(fields, {}), { height: 0.4, colour: 'tile-black' })
  assert.deepEqual(valuesFor(fields, { height: 1.2, colour: 'tile-white' }), { height: 1.2, colour: 'tile-white' })
  // The agent narrows the range, drops a colour and adds a control: what no longer fits goes back to its default.
  const next = fieldsOf({ height: { ...CONTROLS.height, max: 1 }, colour: { ...CONTROLS.colour, options: ['tile-black', 'gold'] }, corner: { title: 'Corner', says: 'How round.', value: 0.1, min: 0, max: 0.5, step: 0.05 } })
  assert.deepEqual(valuesFor(next, { height: 1.2, colour: 'tile-white', gone: 3 }), { height: 0.4, colour: 'tile-black', corner: 0.1 })
  assert.deepEqual(valuesFor(next, { height: 0.8, colour: 'gold', corner: '0.2' }), { height: 0.8, colour: 'gold', corner: 0.1 }, 'a value of the wrong kind does not fit')
})

test('a saved version sets every control and the look, and the page names the one its values are', () => {
  const fields = fieldsOf(CONTROLS)
  const saved = (name, values, look) => ({ id: name.toLowerCase(), name, values, look, savedBy: 'Bhargav', savedAt: '2026-12-18T00:00:00.000Z' })
  const tall = saved('Tall', { height: 1.2, colour: 'tile-white' }, { family: 'soft', values: {} })
  const grainy = saved('Grainy', { height: 0.4, colour: 'tile-black' }, { family: 'storybook', values: { grain: 1, edge: 0.5 } })
  assert.deepEqual(settingOf(fields, tall), { values: { height: 1.2, colour: 'tile-white' }, look: { family: 'soft', values: {} } })
  // Saved before the element had a colour, or with a height it no longer takes: those are at their defaults.
  assert.deepEqual(settingOf(fields, saved('Old', { height: 99, gone: 1 }, tall.look)).values, { height: 0.4, colour: 'tile-black' })
  assert.equal(settingOf(fields, saved('Odd', {}, { family: 'neon', values: {} })).look, null, 'a family there no longer is')

  const all = [tall, grainy]
  assert.equal(shownOf(all, fields, { height: 1.2, colour: 'tile-white' }, { family: 'soft', values: {} }), tall)
  assert.equal(shownOf(all, fields, { height: 0.4, colour: 'tile-black' }, { family: 'storybook', values: { grain: 1, edge: 0.5 } }), grainy)
  assert.equal(shownOf(all, fields, { height: 1.0, colour: 'tile-white' }, { family: 'soft', values: {} }), undefined, 'a control moved since')
  assert.equal(shownOf(all, fields, { height: 1.2, colour: 'tile-white' }, { family: 'lines', values: {} }), undefined, 'another family')
  assert.equal(shownOf(all, fields, { height: 0.4, colour: 'tile-black' }, { family: 'storybook', values: { grain: 0.6, edge: 0.5 } }), undefined, 'the family\'s own control moved')
  // One of the kit's has no controls: its saved version is its look.
  assert.equal(shownOf([saved('Soft', {}, { family: 'soft', values: {} })], [], {}, { family: 'soft', values: {} })?.name, 'Soft')
})

test('the camera frames whatever is drawn: for the tile, as loom’s own view does', () => {
  const tile = kitElement('tile')
  const { x, y, z } = tile.size
  const box = { min: { x: -x / 2, y: -y / 2, z: 0 }, max: { x: x / 2, y: y / 2, z } }
  for (const angle of [THREE_QUARTER, { turn: 1, tilt: -3 }]) {
    const [mine, looms] = [viewOf(box, FIELD_OF_VIEW, angle), viewAt(tile, FIELD_OF_VIEW, angle)]
    for (const key of ['x', 'y', 'z']) {
      assert.ok(Math.abs(mine.from[key] - looms.from[key]) < 1e-9, key)
      assert.ok(Math.abs(mine.at[key] - looms.at[key]) < 1e-9, key)
    }
  }
  assert.deepEqual(NOTHING, box, 'with nothing drawn, the room looked at is a tile’s')
  // Something off centre and tall is looked at in its middle, from far enough to fit.
  const tall = viewOf({ min: { x: 2, y: 0, z: 0 }, max: { x: 3, y: 1, z: 4 } }, FIELD_OF_VIEW, THREE_QUARTER)
  assert.deepEqual(tall.at, { x: 2.5, y: 0.5, z: 2 })
  assert.ok(Math.hypot(tall.from.x - 2.5, tall.from.y - 0.5, tall.from.z - 2) > 4)
})

/** A stand-in for a three.js object: itself and what is under it. */
const thing = (more = {}, under = []) => ({ isObject3D: true, ...more, traverse(visit) { visit(this); for (const each of under) each.traverse(visit) } })

test('what an element’s draw gives back is held to { object, dispose }, and its triangles are counted', () => {
  const drawn = { object: thing(), dispose() {} }
  assert.equal(held(drawn), drawn)
  for (const wrong of [undefined, {}, { object: {}, dispose() {} }, { object: thing() }]) assert.throws(() => held(wrong), /draw must return \{ object, dispose \}/)

  const box = thing({ isMesh: true, geometry: { index: { count: 36 }, attributes: { position: { count: 24 } } } })
  const loose = thing({ isMesh: true, geometry: { index: null, attributes: { position: { count: 9 } } } })
  const many = thing({ isMesh: true, isInstancedMesh: true, count: 10, geometry: { index: { count: 6 }, attributes: {} } })
  assert.equal(trianglesOf(thing({}, [box, thing({}, [loose]), many, thing({ isLine: true, geometry: { attributes: { position: { count: 8 } } } })])), 12 + 3 + 20, 'meshes only, an instanced one once for each copy')
  assert.equal(trianglesOf(thing()), 0)
})

test('the box a drawn thing fills is read from three.js, and is a tile’s room when it is empty', () => {
  const scene = box => ({ three: { Box3: class { min = box?.min; max = box?.max; setFromObject() { return this } isEmpty() { return !box } } } })
  assert.deepEqual(boundsOf(scene({ min: { x: 0, y: 0, z: 0, more: 1 }, max: { x: 1, y: 2, z: 3 } }), { object: thing() }), { min: { x: 0, y: 0, z: 0 }, max: { x: 1, y: 2, z: 3 } })
  assert.equal(boundsOf(scene(null), { object: thing() }), NOTHING)
})
