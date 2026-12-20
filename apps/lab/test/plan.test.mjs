// A world's plan as the lab shows it: the floor's line, the elements' rows, and where everything stands in the frame.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PlanDraft, planProblems } from '@brgv/api/plans'
import { FLOOR_TOP, floorLine, rowsOf, saidOf, standingOf, tilesOf } from '../src/plans/plan.ts'

const PLAN = {
  said: 'A path with trees on either side.',
  floor: { x: 10, y: 6 },
  elements: [
    { id: 'path', name: 'Path', says: 'A flat path to walk on, 2 tiles wide.', size: { x: 10, y: 2, steps: 1 } },
    { id: 'tree', name: 'Tree', says: 'One tree on one tile.', size: { x: 1, y: 1, steps: 5 } },
    { id: 'tile', name: 'Tile', says: 'A step up.', size: { x: 1, y: 1, steps: 1 } },
    { id: 'bench', name: 'Bench', says: 'A bench to sit on.', size: { x: 2, y: 1, steps: 2 } },
  ],
  places: [{ element: 'path', x: 0, y: 2 }, ...[0, 2, 4, 6, 8].flatMap(x => [{ element: 'tree', x, y: 1 }, { element: 'tree', x, y: 4 }]), { element: 'tile', x: 9, y: 5 }],
  assumed: [],
}

test('the made-up plan is one the server would take', () => {
  assert.deepEqual(PlanDraft.parse(PLAN), PLAN)
  assert.deepEqual(planProblems(PLAN), [])
})

test('the floor is read in tiles and in metres', () => {
  assert.deepEqual(floorLine(PLAN.floor), { tiles: '10 × 6 tiles', metres: '10 m × 6 m' })
})

test('the elements are listed with how often each stands: the floor\'s tiles first, the kit\'s as have, the rest to build', () => {
  assert.deepEqual(rowsOf(PLAN).map(row => [row.name, row.count, row.have]), [['Tile', 60, true], ['Path', 1, false], ['Tree', 10, false], ['Tile', 1, true], ['Bench', 0, false]])
  assert.equal(rowsOf(PLAN)[0].says, 'The floor is made of it.')
  assert.equal(new Set(rowsOf(PLAN).map(row => row.id)).size, 5, 'each row has its own key')
})

test('the floor is every tile, with its middle at the middle of the frame', () => {
  const tiles = tilesOf(PLAN.floor)
  assert.equal(tiles.length, 60)
  assert.deepEqual([tiles[0], tiles.at(-1)], [{ x: -4.5, y: -2.5, z: 0 }, { x: 4.5, y: 2.5, z: 0 }])
  assert.deepEqual(tilesOf({ x: 1, y: 1 }), [{ x: 0, y: 0, z: 0 }])
})

test('each element stands on the floor\'s top, at its size in metres, by the tile its corner is on', () => {
  const [path, tree, tile, ...rest] = standingOf(PLAN)
  assert.deepEqual(rest, [], 'an element that stands nowhere is not drawn')
  assert.equal(FLOOR_TOP, 0.2)
  assert.deepEqual(path, { id: 'path', name: 'Path', have: false, size: { x: 10, y: 2, z: 0.2 }, at: [{ x: 0, y: 0, z: 0.2 }] })
  assert.deepEqual([tree.have, tree.size, tree.at.length, tree.at[0], tree.at[1]], [false, { x: 1, y: 1, z: 1 }, 10, { x: -4.5, y: -1.5, z: 0.2 }, { x: -4.5, y: 1.5, z: 0.2 }])
  assert.deepEqual([tile.have, tile.at], [true, [{ x: 4.5, y: 2.5, z: 0.2 }]])
})

test('the plan is said in a sentence for a reader who cannot see the frame', () => {
  assert.equal(saidOf(PLAN), 'A floor of 10 × 6 tiles, with 1 × Path, a plain block; 10 × Tree, a plain block; 1 × Tile')
  assert.equal(saidOf({ ...PLAN, elements: [], places: [] }), 'A floor of 10 × 6 tiles, with nothing on it yet')
})

test('an element Bhargav approved a build of is made: the plan has it, and draws it as it is, not as a plain block (W-047)', () => {
  const made = new Set(['tree'])
  assert.deepEqual(rowsOf(PLAN, made).map(row => [row.name, row.have]), [['Tile', true], ['Path', false], ['Tree', true], ['Tile', true], ['Bench', false]])
  assert.deepEqual(standingOf(PLAN, made).map(each => [each.id, each.have]), [['path', false], ['tree', true], ['tile', true]])
  assert.equal(saidOf(PLAN, new Map([['tree', {}]])), 'A floor of 10 × 6 tiles, with 1 × Path, a plain block; 10 × Tree; 1 × Tile')
})
