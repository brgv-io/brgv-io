import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldsOf, problems } from '@brgv/item'
import * as cards from '../src/index.ts'

const built = cards.buildTerrain(cards.TERRAINS.home)
const { surface } = built
const stations = cards.stationsOf(surface.length, built.skin.length)
const shots = Object.values(cards.TERRAINS.home.shots)
const near = (a, b, by = 1e-9) => Math.abs(a - b) < by
const same = (a, b, by) => ['x', 'y', 'z'].every(axis => near(a[axis], b[axis], by))

test('the cameras are cards under Cameras, each a saved camera with a control for every number', () => {
  const items = cards.items.filter(i => i.group === 'Cameras')
  assert.deepEqual(items.map(i => i.id), ['camera/home', 'camera/direct'])
  assert.equal(items[0].data, cards.CAMERAS.home)
  assert.deepEqual(fieldsOf(items[0].controls).map(f => f.path), ['travel', 'swing', 'lift', 'lag'])
  assert.deepEqual(problems({ name: 'p', says: 'P.', icon: 'box', levels: [], sections: { card: { says: 'The cameras.', groups: { Cameras: 'The cameras.' } } }, items }), [])
})

test('every terrain names a saved camera and has a shot for each of its five stations', () => {
  for (const terrain of Object.values(cards.TERRAINS)) {
    assert.ok(cards.CAMERAS[terrain.camera])
    assert.deepEqual(Object.keys(terrain.shots), [...cards.TERRAIN_STATIONS])
  }
  assert.equal(stations.apart, surface.length / 5)
  assert.equal((stations.first - built.skin.length / 2) % built.skin.length, 0)
})

test('a shot stands where it says, on the level, and looks at a point over the tile', () => {
  const here = surface.frameAt(stations.first)
  for (const turn of [-90, 0, 45, 180]) {
    const shot = cards.shotAt(surface, stations.first, { turn, away: 30, height: 7, aim: 4 })
    assert.ok(near(Math.hypot(shot.from.x - here.at.x, shot.from.y - here.at.y), 30))
    assert.ok(shot.from.z >= here.at.z + 7 - 1e-9)
    assert.deepEqual(shot.at, { ...here.at, z: here.at.z + 4 })
    assert.deepEqual(shot.up, { x: 0, y: 0, z: 1 })
  }
  // Straight behind is against the way the path goes; from the side it is not raised over the path's humps.
  const behind = cards.shotAt(surface, stations.first, { turn: 0, away: 30, height: 7, aim: 4 })
  assert.ok((behind.from.x - here.at.x) * here.forward.x + (behind.from.y - here.at.y) * here.forward.y < -24)
  assert.ok(near(cards.shotAt(surface, stations.first, { turn: 90, away: 30, height: 7, aim: 4 }).from.z, here.at.z + 7))
})

test('at a station the camera is that station’s shot, whatever its rail', () => {
  for (let k = 0; k < 7; k++) {
    const s = stations.first + k * stations.apart
    const seen = cards.railShot(surface, stations, shots, cards.CAMERAS.home, s)
    const shot = cards.shotAt(surface, s, shots[k % 5])
    assert.ok(same(seen.from, shot.from, 1e-6) && same(seen.at, shot.at, 1e-6), `station ${k}`)
  }
})

test('between stations the rail swings out and rises, leaves and arrives level, and never jumps', () => {
  const half = stations.first + stations.apart / 2
  const [straight, swung] = [cards.railShot(surface, stations, shots, cards.CAMERAS.direct, half), cards.railShot(surface, stations, shots, cards.CAMERAS.home, half)]
  assert.ok(near(swung.from.z - straight.from.z, cards.CAMERAS.home.lift))
  assert.ok(near(Math.hypot(swung.from.x - straight.from.x, swung.from.y - straight.from.y), cards.CAMERAS.home.swing))
  assert.ok(Math.hypot(swung.from.x, swung.from.y) > Math.hypot(straight.from.x, straight.from.y))
  let before = cards.railShot(surface, stations, shots, cards.CAMERAS.home, 0)
  for (let s = 0.5; s <= surface.length * 2; s += 0.5) {
    const seen = cards.railShot(surface, stations, shots, cards.CAMERAS.home, s)
    assert.ok(Math.hypot(seen.from.x - before.from.x, seen.from.y - before.from.y, seen.from.z - before.from.z) < 2, `at ${s}`)
    assert.deepEqual(seen.up, { x: 0, y: 0, z: 1 })
    before = seen
  }
})

test('a camera that has fallen behind stands back on its rail but already looks where the rider is', () => {
  const [s, caught] = [stations.first + stations.apart, stations.first + stations.apart / 2]
  const seen = cards.railShot(surface, stations, shots, cards.CAMERAS.home, s, caught)
  assert.ok(same(seen.from, cards.railShot(surface, stations, shots, cards.CAMERAS.home, caught).from))
  assert.ok(same(seen.at, cards.railShot(surface, stations, shots, cards.CAMERAS.home, s).at))
})

test('a camera with lag falls behind a rider that sets out, never passes it, and catches up', () => {
  const follows = cards.follower({ lag: 0.6 }, 0)
  assert.equal(follows.settled, true)
  let behind = 0
  for (let i = 1; i <= 60; i++) {
    const s = Math.min(80, i * 2)
    const at = follows.step(s, 1 / 60)
    assert.ok(at <= s + 1e-9)
    behind = Math.max(behind, s - at)
  }
  assert.ok(behind > 5)
  assert.equal(follows.settled, false)
  for (let i = 0; i < 240; i++) follows.step(80, 1 / 60)
  assert.equal(follows.settled, true)
  assert.equal(follows.at, 80)
  const none = cards.follower({ lag: 0 }, 0)
  assert.equal(none.step(40, 1 / 60), 40)
  assert.equal(none.settled, true)
})
