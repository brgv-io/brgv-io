import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FLAT, emptyRecord, placed } from '../src/index.ts'
import { PLAIN, WORLD_CLEAR, WORLD_VIEW, drawWorld, viewAbove, viewAcross } from '../src/draw.ts'
import { DUNES, LIBRARY as MERGED, RINGS, SAND, SKY } from './library.ts'
import { openTestStage } from './stage.mjs'

// The made-up library, with the element whose first stage is seen by itself.
const LIBRARY = [...MERGED, RINGS]

const colourOf = () => '#757575'
const record = (...terrain) => ({ ...emptyRecord('dunes'), terrain })
const draw = async (made, options = {}) => {
  const stage = openTestStage()
  const drew = await drawWorld(stage, made, LIBRARY, { colourOf, ...options })
  return { stage, drew, world: drew.world }
}
const LIGHTS = ['HemisphereLight', 'DirectionalLight']

test("a record is drawn in Terrain's order, each element drawing its own part", async () => {
  const { stage, world } = await draw(record(placed(DUNES), placed(SAND), placed(SKY)))
  assert.deepEqual(stage.names(), ['Dunes', 'Sand', 'Sky'])
  assert.deepEqual(stage.scene.children[0].userData.part, { crests: 3 })
  assert.deepEqual([world.reach, world.high, world.triangles, world.seen], [100, 10, 30, 'across'])
  assert.ok(world.buildMs >= 0)
  assert.equal(world.land.height(3, 4), DUNES.make(DUNES.defaults, FLAT).land.height(3, 4))
})

test('where nothing drawn shapes the land it is level, and where nothing fills the air the light is neutral', async () => {
  const empty = await draw(emptyRecord('salt-flats'))
  assert.deepEqual(empty.stage.names(), ['level land', ...LIGHTS])
  assert.deepEqual([empty.world.reach, empty.world.high, empty.world.triangles], [PLAIN.reach, 0, 2])
  const sky = await draw(record(placed(SKY)))
  assert.deepEqual(sky.stage.names(), ['Sky', 'level land'], 'a sky lights the level land itself')
  const dunes = await draw(record(placed(DUNES)))
  assert.deepEqual(dunes.stage.names(), ['Dunes', ...LIGHTS], 'dunes with no sky over them are lit by the neutral light')
})

test('a record that fails the check is refused in its sentences, and nothing is drawn', async () => {
  const { stage, drew } = await draw(record(placed(SAND), placed(DUNES)))
  assert.deepEqual(drew, { ok: false, problems: ['Sand needs a shape under it: nothing before it in Terrain shapes the land.'] })
  assert.deepEqual(stage.names(), [])
})

test('a change of numbers goes to the part that is there; a part that cannot take it is drawn again; one that left is taken away', async () => {
  const { stage, world } = await draw(record(placed(DUNES), placed(SAND), placed(SKY)))
  const [dunes, sand] = stage.scene.children
  const taller = { ...placed(DUNES), settings: { ...DUNES.defaults, blobs: { count: 5, seed: 1 } } }
  assert.deepEqual(await world.update(record(taller, placed(SAND), placed(SKY))), { ok: true, problems: [] })
  assert.equal(stage.scene.children.find(child => child.name === 'Dunes'), dunes, 'the same dunes, with other numbers')
  assert.deepEqual([dunes.userData.part, dunes.userData.drawn], [{ crests: 5 }, 2])
  assert.notEqual(stage.scene.children.find(child => child.name === 'Sand'), sand, 'this sand cannot take a change, so it is drawn again')
  assert.equal(stage.names().filter(name => name === 'Sand').length, 1)

  assert.deepEqual(await world.update(record(taller)), { ok: true, problems: [] })
  assert.deepEqual(stage.names(), ['Dunes', ...LIGHTS], 'the sand and the sky are gone, and the neutral light is back')
  assert.deepEqual(await world.update(record(placed(SAND))), { ok: false, problems: ['Sand needs a shape under it: nothing before it in Terrain shapes the land.'] })
  assert.deepEqual(stage.names(), ['Dunes', ...LIGHTS], 'a refused record changes nothing')

  world.dispose()
  assert.deepEqual(stage.names(), [])
})

test('one element at an early stage is drawn by itself, first seen from where its drawing asks, with the slot a viewer picked', async () => {
  const made = record(placed(RINGS), placed(SKY))
  const { stage, world } = await draw(made, { shown: { at: 0, stage: 'rings' }, picked: '2' })
  assert.deepEqual(stage.names(), ['Rings', ...LIGHTS], 'by itself: no sky, and no level land under an element that will shape it')
  assert.deepEqual(stage.scene.children[0].userData, { part: { stage: 'rings', count: 2 }, seen: 'above', picked: '2', drawn: 2 }, 'drawn, then told it is seen from above as it asked')
  assert.equal(world.seen, 'above')
  assert.deepEqual(stage.looked, viewAbove(50))

  // Whoever is looking turns it; a change of numbers after that leaves the view where they put it.
  world.look({ ...WORLD_VIEW, turn: 1 })
  assert.equal(world.seen, 'across')
  await world.update(made, { shown: { at: 0, stage: 'rings' }, picked: '3' })
  assert.deepEqual([world.seen, stage.scene.children[0].userData.picked], ['across', '3'])

  // At its last stage it is whole, in its terrain, and seen across the land.
  await world.update(made, { shown: { at: 0, stage: 'land' } })
  assert.deepEqual(stage.names().sort(), ['Rings', 'Sky'])
  assert.equal(world.seen, 'across')
  assert.equal(stage.scene.children.find(child => child.name === 'Rings').userData.picked, undefined, 'a whole element has no stage shown, so nothing is picked')
  assert.deepEqual((await world.update(made, { shown: { at: 0, stage: 'blobs' } })).problems, ['Rings v1 has no stage called "blobs": its stages are rings, land.'])
})

test('the camera circles the middle across the land, never under it, or stands straight above with all of it in the picture', async () => {
  const { stage, world } = await draw(record(placed(DUNES), placed(SKY)))
  assert.deepEqual(stage.looked, { ...viewAcross(world.land, 100, 10, WORLD_VIEW), up: { x: 0, y: 0, z: 1 } })
  const { from, at } = stage.looked
  assert.deepEqual(at, { x: 0, y: 0, z: 5 })
  assert.ok(Math.abs(Math.hypot(from.x, from.y, from.z - at.z) - WORLD_VIEW.away * 100) < 1e-9)

  const low = viewAcross({ height: () => 80, slope: () => ({ x: 0, y: 0 }) }, 100, 10, { turn: 0, tilt: 0, away: 1 })
  assert.equal(low.from.z, 80 + WORLD_CLEAR)

  world.look('above')
  assert.equal(world.seen, 'above')
  assert.deepEqual(stage.looked.up, { x: 0, y: 1, z: 0 })
  assert.deepEqual([stage.looked.from.x, stage.looked.from.y], [0, 0])
  assert.ok(stage.looked.from.z > 100)
  assert.equal(stage.scene.children.find(child => child.name === 'Sky').userData.seen, 'above', 'the air is told it is seen from above, so it can leave its haze out')
  world.look()
  assert.equal(world.seen, 'above', 'with nothing said, it stays where it is seen from')
})

test('the camera sees all of what is drawn, however far it reaches, and gives the stage its own view back after', async () => {
  const { stage, world } = await draw(record(placed(DUNES), placed(SKY)))
  const { far, near } = stage.camera
  const away = Math.hypot(stage.looked.from.x, stage.looked.from.y, stage.looked.from.z - stage.looked.at.z)
  assert.ok(far >= away + 2 * world.reach)
  assert.ok(near > 0 && near < 1)
  world.look({ ...WORLD_VIEW, away: 4 })
  assert.ok(stage.camera.far > far, 'standing further back, it sees further')
  world.dispose()
  assert.deepEqual([stage.camera.near, stage.camera.far], [0.1, 100])
})

test('the same record always draws the same parts', async () => {
  const made = record(placed(DUNES), placed(SKY))
  const [a, b] = [await draw(made), await draw(made)]
  assert.deepEqual(a.stage.scene.children.map(child => child.userData.part), b.stage.scene.children.map(child => child.userData.part))
  assert.deepEqual(a.stage.looked, b.stage.looked)
})
