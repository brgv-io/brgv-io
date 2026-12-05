import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RING, RINGS, RING_CAMERA, SMALLEST_RING, buildRing, cameraFor, leanFor, ringRefusals, ruleBankOf, tightestFor, widthOf } from '../src/index.ts'

const near = (a, b, within = 1e-6) => Math.abs(a - b) <= within

test('a ring card says only how many tiles go round it; anything else is refused in a sentence', () => {
  assert.deepEqual(RING.parse({ kind: 'ring', around: 20 }), { kind: 'ring', around: 20 })
  assert.deepEqual(buildRing({ kind: 'ring', around: 20, lanes: 3 }).problems, ['A card cannot say lanes: only how many tiles go round the ring; the world\'s rules decide the rest.'])
  assert.equal(buildRing({ kind: 'ring', around: 20.5 }).surface, null)
  assert.equal(buildRing({ kind: 'sphere', around: 20 }).surface, null)
})

test('a ring is one lane closed round a circle of whole tiles, at least as wide as the tightest bend allows', () => {
  assert.equal(SMALLEST_RING, Math.ceil((2 * Math.PI * tightestFor(widthOf(1))) / 10))
  assert.deepEqual(ringRefusals(RINGS.ring), [])
  assert.deepEqual(buildRing(RINGS.tooSmall).problems, [`The ring is 10 tiles round; a ring is at least ${SMALLEST_RING} tiles round, so that its lane bends no tighter than the tightest bend.`])
  for (const around of [SMALLEST_RING, 20, 48, 80]) {
    const built = buildRing({ kind: 'ring', around })
    assert.deepEqual(built.problems, [], `${around} round`)
    assert.equal(built.surface.closed, true)
    assert.equal(built.surface.length, around * 10, 'not grown: it is as long as the card says')
    assert.equal(built.skin.lanes, 1)
    assert.deepEqual(built.ride, cameraFor(widthOf(1)))
  }
})

test('a ring leans into its circle by the lean rule, the same all the way round', () => {
  const built = buildRing(RINGS.ring)
  const lean = leanFor((2 * Math.PI) / 200)
  for (const s of [0, 37, 100, 163]) assert.ok(near(built.surface.bankAt(s), lean, 1e-3), `it leans ${lean.toFixed(3)} rad at ${s} m`)
  assert.ok(Math.abs(buildRing(RINGS.large).surface.bankAt(0)) < Math.abs(lean), 'a bigger ring leans less')
})

test('the tiles and the gap are a viewer\'s trials: bent by default, and the gap goes onto the skin', () => {
  assert.equal(buildRing(RINGS.ring).flat, false)
  assert.equal(buildRing(RINGS.ring, { tiles: 'flat' }).flat, true)
  assert.equal(buildRing(RINGS.ring, { gap: 0.5 }).skin.gap, 0.5)
  assert.equal(buildRing(RINGS.ring).skin.gap ?? 0, 0)
})

test('banking is a trial: the ring leans that many degrees all the way round, 0 lying level, and by default as the lean rule says', () => {
  assert.equal(ruleBankOf(RINGS.ring), 36)
  for (const bank of [0, 8, 20]) {
    const built = buildRing(RINGS.ring, { bank })
    for (const s of [0, 55, 140]) assert.ok(near(built.surface.bankAt(s), (bank * Math.PI) / 180), `${bank}° at ${s} m`)
    const up = built.surface.frameAt(30).up
    assert.ok(near(up.z, Math.cos((bank * Math.PI) / 180), 1e-3), 'so its up tips that far from straight up')
  }
})

test('the ring\'s camera stands back round the ring and up, looking level at a point over the rider\'s tile, rolled with it', () => {
  const built = buildRing(RINGS.ring, { bank: 10 })
  const shot = built.shotAt(105)
  const [here, back] = [built.surface.frameAt(105), built.surface.frameAt(105 - RING_CAMERA.back)]
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
  assert.ok(gap(shot.from, back.at) - RING_CAMERA.height < 1e-9 && gap(shot.at, here.at) - RING_CAMERA.aim < 1e-9)
  assert.deepEqual(shot.up, here.up)
  const camera = { back: 30, height: 10, aim: 1 }
  const moved = buildRing(RINGS.ring, { camera }).shotAt(105)
  assert.ok(near(gap(moved.from, buildRing(RINGS.ring).surface.frameAt(75).at), 10), 'and goes where it is told')
  assert.equal(buildRing(RINGS.tooSmall).shotAt, null)
})

test('the Ring example is shown banked 16°, bent, with the camera 28 m back aiming 5 m up; other rings keep the rule\'s bank', async () => {
  const { ringItems, RING_PICKED, shownRing } = await import('../src/index.ts')
  const ring = ringItems.find(i => i.id === 'ring/ring').data
  assert.deepEqual([ring.tiles, ring.bank, ring.back, ring.aim], ['bent', 16, 28, 5])
  assert.equal(ring.bank, RING_PICKED.bank)
  assert.equal(ringItems.find(i => i.id === 'ring/large').data.bank, ruleBankOf(RINGS.large))
  assert.equal(shownRing(RINGS.ring).bank, ruleBankOf(RINGS.ring), 'with nothing picked, the rule\'s bank')
})

test('a ring has its own active state: on, the first tile, 1 tile either side, rising 1.2 m, in blue, its border glowing 0.6; off is none', async () => {
  const { RING_ACTIVE, activeOf, shownRing } = await import('../src/index.ts')
  assert.deepEqual(RING_ACTIVE, { tile: 0, range: 1, height: 1.2, swatch: 'tile-blue', glow: 0.6 })
  const shown = shownRing(RINGS.ring)
  assert.deepEqual(activeOf(shown), RING_ACTIVE)
  assert.equal(activeOf({ ...shown, active: 'off' }), null)
  assert.deepEqual(activeOf({ ...shown, activeTile: 5, range: 3 }), { ...RING_ACTIVE, tile: 5, range: 3 })
})
