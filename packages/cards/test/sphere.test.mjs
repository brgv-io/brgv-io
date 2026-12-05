import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sphereTileAt } from '@brgv/loom'
import { SEGMENTS, TILE_THICKNESS } from '@brgv/motifs'
import { LARGEST_SPHERE, RULES, SMALLEST_SPHERE, SPHERE, SPHERES, buildSphere, cameraFor, radiusOf, sphereCameraFor, sphereRefusals, tightestFor } from '../src/index.ts'

const near = (a, b, within = 1e-9) => Math.abs(a - b) <= within

test('a sphere card says only how many tiles go round it; anything else is refused in a sentence', () => {
  assert.deepEqual(SPHERE.parse({ kind: 'sphere', around: 40 }), { kind: 'sphere', around: 40 })
  assert.deepEqual(buildSphere({ kind: 'sphere', around: 40, radius: 50 }).problems, ['A card cannot say radius: only how many tiles go round the sphere; the world\'s rules decide the rest.'])
  assert.equal(buildSphere({ kind: 'sphere', around: 40.5 }).grid, null)
  assert.equal(buildSphere({ kind: 'runs', lanes: 3, runs: [{ long: 50, turn: 0 }] }).grid, null)
})

test('the equator is as many whole tiles long as the card says, and the ride is one turn of it', () => {
  for (const around of [8, 16, 40, 96, LARGEST_SPHERE]) {
    const built = buildSphere({ kind: 'sphere', around })
    assert.deepEqual(built.problems, [], `${around} round`)
    assert.ok(near(2 * Math.PI * built.grid.radius, around * 10))
    assert.equal(built.length, around * 10)
    assert.equal(built.grid.thickness, TILE_THICKNESS)
    assert.equal(built.skin, SEGMENTS)
    const equator = built.grid.rings.filter(r => r.low < 1e-12 && r.high > -1e-12)
    assert.ok(equator.every(r => r.tiles === around), 'the rings on the equator hold the card\'s number of tiles')
    assert.ok(built.grid.rings.every(r => r.corner === SEGMENTS.cornerRadius), 'every tile keeps the tile\'s corners')
    assert.deepEqual(sphereTileAt(built.grid, { s: 5, across: around % 4 ? 5 : 0 }).tile, 0)
  }
  assert.ok(near(radiusOf(SPHERES.sphere), 63.66, 0.01))
})

test('every example sphere passes and is tiled, but the refused one, which says why', () => {
  for (const key of ['sphere', 'small', 'large']) {
    const built = buildSphere(SPHERES[key])
    assert.deepEqual(built.problems, [], key)
    assert.ok(built.grid, key)
  }
  assert.deepEqual(buildSphere(SPHERES.sphere).grid.rings.length, 19)
  assert.equal(buildSphere(SPHERES.sphere).grid.tiles + 2, 510)
  const refused = buildSphere(SPHERES.tooSmall)
  assert.equal(refused.grid, null)
  assert.deepEqual(refused.problems, ['The sphere is 6 tiles round; a sphere is at least 8 tiles round, so that no tile bends more than an eighth of a turn.'])
})

test('smallest sphere: eight tiles round, where a tile bends an eighth of a turn', () => {
  assert.equal(SMALLEST_SPHERE, 8)
  assert.equal(RULES.smallestSphere.values.around.value, 8)
  assert.deepEqual(sphereRefusals({ kind: 'sphere', around: 8 }), [])
  assert.equal(sphereRefusals({ kind: 'sphere', around: 7 }).length, 1)
  assert.match(sphereRefusals({ kind: 'sphere', around: 1 })[0], /^The sphere is 1 tile round;/)
  const smallest = buildSphere({ kind: 'sphere', around: 8 }).grid
  assert.ok(near(smallest.rings[1].span, Math.PI / 4), 'a tile on its equator spans 45°')
})

test('a sphere is ridden like the widest path that may bend as tightly as it does, up to three lanes', () => {
  // The example sphere's radius is past the 60 m a three-lane path needs, so it has that path's camera.
  assert.ok(radiusOf(SPHERES.sphere) > tightestFor(30))
  assert.deepEqual(buildSphere(SPHERES.sphere).ride, cameraFor(30))
  assert.deepEqual(buildSphere(SPHERES.large).ride, cameraFor(30))
  // A smaller one is seen the same way whatever its size: the camera is sized from half its radius.
  const small = radiusOf(SPHERES.small)
  assert.deepEqual(buildSphere(SPHERES.small).ride, cameraFor(small / 2))
  for (const radius of [15, 25, 40]) {
    const ride = sphereCameraFor(radius)
    assert.ok(near(ride.behind / radius, 0.5) && near(ride.height / radius, 0.2) && near(ride.ahead / radius, 0.65), `${radius} m`)
  }
  assert.equal(sphereCameraFor(500).scroll, 10)
})

test('a gap is a viewer\'s trial, not the card\'s: the sphere is tiled with it, and a card still cannot say it', () => {
  const [plain, apart] = [buildSphere(SPHERES.sphere), buildSphere(SPHERES.sphere, 0.5)]
  assert.equal(plain.grid.gap, 0)
  assert.equal(plain.skin, SEGMENTS)
  assert.equal(apart.grid.gap, 0.5)
  assert.deepEqual(apart.skin, { ...SEGMENTS, gap: 0.5 })
  assert.equal(apart.grid.tiles, plain.grid.tiles)
  assert.ok(buildSphere({ ...SPHERES.sphere, gap: 0.5 }).problems[0].startsWith('A card cannot say gap'))
})
