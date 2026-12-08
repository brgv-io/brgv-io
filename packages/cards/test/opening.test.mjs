import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldsOf, problems } from '@brgv/item'
import * as cards from '../src/index.ts'

const built = cards.buildTerrain(cards.TERRAINS.home)
const { surface } = built
const stations = cards.stationsOf(surface.length, built.skin.length)
const shot = cards.TERRAINS.home.shots[1]
const first = cards.shotAt(surface, stations.first, shot)
const DEGREE = Math.PI / 180
const HALF = Math.tan(25 * DEGREE)
const on = aspect => ({ surface, plan: built.plan, width: built.width, stations, shot, aspect })
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z
const long = a => Math.hypot(a.x, a.y, a.z)
const sight = seen => { const d = sub(seen.at, seen.from); const l = long(d); return { x: d.x / l, y: d.y / l, z: d.z / l } }
const near = (a, b, by = 1e-6) => Math.abs(a - b) < by
const home = cards.OPENINGS.home

test('the openings are cards under Openings, each with a control for every number, sorted by beat', () => {
  const items = cards.items.filter(i => i.group === 'Openings')
  assert.deepEqual(items.map(i => i.id), ['opening/home'])
  assert.equal(items[0].data, home)
  const fields = fieldsOf(items[0].controls)
  assert.deepEqual(fields.map(f => f.path), ['logo.hold', 'logo.fill', 'tilt', 'top.hold', 'top.fill', 'top.turn', 'fall.long', 'fall.dive', 'fall.glide', 'fall.lock'])
  assert.deepEqual([...new Set(fields.map(f => f.group))], ['Logo', 'Tilt', 'Top', 'Fall'])
  assert.deepEqual(problems({ name: 'p', says: 'P.', icon: 'box', levels: [], sections: { card: { says: 'The openings.', groups: { Openings: 'The openings.' } } }, items }), [])
})

test('an opening runs its four beats one after another, and what happens on the land happens in sight', () => {
  const played = cards.openingOn(home, on(1.6))
  assert.deepEqual(played.beats.map(b => b.name), ['logo', 'tilt', 'top', 'fall'])
  assert.equal(played.beats[0].from, 0)
  for (let i = 1; i < played.beats.length; i++) assert.equal(played.beats[i].from, played.beats[i - 1].to)
  assert.ok(near(played.long, home.logo.hold + home.tilt + home.top.hold + home.fall.long))
  for (const b of played.beats) assert.equal(played.at((b.from + b.to) / 2).beat, b.name)
  // The land builds while the camera turns down to it, is whole before the fall, and the station lights from above.
  const [tilt, top, fall] = played.beats.slice(1)
  assert.ok(played.cues.build > tilt.from && played.cues.build < tilt.to)
  assert.ok(played.cues.built >= played.cues.build && played.cues.built <= fall.from)
  assert.ok(played.cues.light >= top.from && played.cues.light <= top.to)
})

test('it ends exactly on the first station’s shot, and stays there', () => {
  for (const aspect of [0.46, 1, 1.6, 2.4]) {
    const played = cards.openingOn(home, on(aspect))
    for (const t of [played.long, played.long + 5]) {
      const seen = played.at(t)
      assert.equal(seen.beat, 'station')
      assert.deepEqual({ from: seen.from, at: seen.at, up: seen.up }, first)
    }
    // And it comes in to it without a jump: a frame before, it is all but there.
    const before = played.at(played.long - 1 / 60)
    assert.ok(long(sub(before.from, first.from)) < 0.05)
    assert.ok(long(sub(sight(before), sight(first))) < 0.01)
  }
})

test('it starts level with the logo, framed where the loading screen typed it, and pushes in until the logo fills its share', () => {
  for (const aspect of [0.46, 1.6]) {
    const tx = aspect >= 1 ? HALF * aspect : HALF
    const ty = tx / aspect
    const word = { x: 0.08, y: -0.05, wide: 0.2 }
    const played = cards.openingOn(home, { ...on(aspect), word })
    const { logo } = played
    /** Where the logo is on the frame as the camera sees it: its middle, and its share of the frame's width. */
    const framed = seen => {
      const to = sub(logo.at, seen.from)
      const ahead = dot(to, sight(seen))
      return { x: dot(to, logo.right) / (ahead * tx), y: dot(to, seen.up) / (ahead * ty), wide: logo.wide / (2 * ahead * tx) }
    }
    const start = played.at(0)
    // On a wide frame it looks level, the sky up. On a tall one, which sees further down, it looks up at the logo, so
    // that the bottom of the frame looks no lower than a wide frame's does and the land stays out of it.
    const lowest = Math.asin(sight(start).z) / DEGREE - Math.atan(ty) / DEGREE
    if (aspect >= 1) assert.ok(near(sight(start).z, 0) && near(start.up.z, 1))
    else assert.ok(sight(start).z > 0 && near(lowest, -25, 1e-6), `the bottom of the frame looks ${lowest}° down`)
    assert.ok(near(dot(sight(start), logo.right), 0) && near(dot(sight(start), logo.up), 0), 'it faces the logo square on')
    const [was, is] = [framed(start), framed(played.at(played.beats[0].to + 0.31 * home.tilt))]
    assert.ok(near(was.x, word.x) && near(was.y, word.y) && near(was.wide, word.wide))
    // Pushed in, the logo is as wide as its share of the frame's narrower side.
    const still = { ...played.at(played.beats[0].to + 0.31 * home.tilt), at: undefined }
    assert.ok(near(long(sub(still.from, played.top)), 0), 'pushed in, the camera is where the top view is seen from')
    assert.ok(near(logo.wide / (2 * long(sub(logo.at, played.top)) * tx), home.logo.fill * Math.min(1, 1 / aspect)))
    assert.ok(is.wide > was.wide)
  }
})

test('turned down, it looks straight down at the land, which fills the frame as far as it is told to', () => {
  for (const aspect of [0.46, 1, 1.6, 2.4]) {
    const tx = aspect >= 1 ? HALF * aspect : HALF
    const ty = tx / aspect
    const played = cards.openingOn(home, on(aspect))
    const seen = played.at(played.beats[1].to)
    assert.ok(near(sight(seen).z, -1), 'straight down')
    assert.ok(near(seen.up.z, 0, 1e-9), 'with the way it faced up the frame')
    // Every place on the path's edge is in the frame, and the furthest reaches `fill` of the way to the frame's edge.
    const right = { x: seen.up.y, y: -seen.up.x, z: 0 }
    let most = 0
    for (const p of built.plan) {
      const to = { x: p.x - played.top.x, y: p.y - played.top.y, z: 0 }
      const [across, along] = [Math.abs(dot(to, right)) + built.width / 2, Math.abs(dot(to, seen.up)) + built.width / 2]
      most = Math.max(most, across / (played.high * tx), along / (played.high * ty))
    }
    assert.ok(near(most, home.top.fill, 1e-6), `the land fills ${most} of the frame at ${aspect}`)
  }
})

test('the camera never jumps, never turns in a snap, and never goes below where it lands', () => {
  for (const opening of [home, { ...home, top: { ...home.top, turn: -150, hold: 0 } }, { ...home, fall: { long: 1, dive: 1, glide: 0, lock: 0.1 } }]) {
    const played = cards.openingOn(opening, { ...on(1.6), word: { x: 0.1, y: -0.1, wide: 0.2 } })
    const frame = 1 / 120
    // No faster than three times the fall's own pace: a jump of a few metres in one frame would be far faster.
    const fastest = (3 * played.high) / opening.fall.long
    let before = played.at(0)
    for (let t = frame; t <= played.long + frame; t += frame) {
      const seen = played.at(t)
      const [moved, turned] = [long(sub(seen.from, before.from)) / frame, Math.acos(Math.min(1, dot(sight(seen), sight(before)))) / DEGREE / frame]
      assert.ok(moved < fastest, `${moved.toFixed(0)} m/s at ${t.toFixed(2)} s`)
      assert.ok(turned < 400, `${turned.toFixed(0)}° a second at ${t.toFixed(2)} s`)
      assert.ok(seen.from.z >= first.from.z - 1e-6)
      // The frame's up is never along the sight, so the camera always knows which way is up.
      assert.ok(Math.abs(dot(seen.up, sight(seen))) < 0.999)
      before = seen
    }
  }
})

test('with no turn, the camera only tilts down and up again: the way it faces on the level never changes', () => {
  const played = cards.openingOn({ ...home, top: { ...home.top, turn: 0 } }, on(1.6))
  const level = Math.hypot(first.at.x - first.from.x, first.at.y - first.from.y)
  const ahead = { x: (first.at.x - first.from.x) / level, y: (first.at.y - first.from.y) / level, z: 0 }
  assert.ok(near(dot(sight(played.at(0)), ahead), 1))
  assert.ok(near(dot(played.at(played.beats[2].from).up, ahead), 1))
})
