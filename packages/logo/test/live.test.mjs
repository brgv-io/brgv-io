import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../src/engine.ts'
import { LOOKS } from '../src/kit.ts'
import { live } from '../src/live.ts'

const interactive = (over = {}) => E.clean({ ...LOOKS['brgv-interactive'].settings, ...over })
const run = (L, seconds, fps = 60) => { let more = false; for (let i = 0; i < seconds * fps; i++) more = L.tick(1 / fps); return more }
const middle = (s, k) => { const l = E.view(s).layout.letters[k], g = E.GLYPHS[k]; return [l.X + (g.right - g.left) / 2, (g.top + g.bottom) / 2] }

test('at rest nothing moves, and the interactive look shows no echoes until the pointer comes', () => {
  const L = live(interactive(), { motion: 'still' }), rest = L.draw().svg
  assert.equal(L.tick(1 / 60), false)
  assert.equal(L.draw().svg, rest)
  assert.ok(rest.length < E.render(E.pose(interactive()), E.still()).body.length, 'fewer paths than the still design, which shows every echo')
})

test('the pointer over the word grows its echoes, and they go again when it leaves', () => {
  const s = interactive(), L = live(s, { motion: 'still' }), rest = L.draw().svg
  L.draw(); L.point(middle(s, 1))
  assert.equal(L.tick(1 / 60), true)
  run(L, 2)
  assert.ok(L.draw().svg.length > rest.length)
  L.point(null)
  assert.equal(run(L, 4), false)
  assert.equal(L.draw().svg, rest)
})

test('a grabbed letter is followed by the others, and on letting go everything springs back to exactly the resting drawing', () => {
  const s = interactive({ grab: true }), L = live(s, { motion: 'still' }), rest = L.draw().svg
  assert.equal(L.hit(-500, -500), -1)
  const k = L.hit(...middle(s, 2))
  assert.equal(k, 2)
  L.grab(k)
  for (let i = 1; i <= 20; i++) { L.drag(i * 12, -i * 3); L.tick(1 / 60) }
  const moved = L.draw().svg
  assert.notEqual(moved, rest)
  assert.match(moved, /translate\(/)
  L.letGo()
  assert.equal(run(L, 6), false, 'it settles')
  assert.equal(L.draw().svg, rest)
})

test('a look that cannot be grabbed is never hit', () => {
  const s = interactive({ grab: false }), L = live(s, { motion: 'still' })
  assert.equal(L.hit(...middle(s, 2)), -1)
})

test('its own motion loops, plays once and stops at rest, or does not play', () => {
  const s = interactive(), T = E.total(s), rest = live(s, { motion: 'still' }).draw().svg
  const loop = live(s, { motion: 'loop' })
  assert.equal(run(loop, T * 2.5), true)
  const once = live(s, { motion: 'once' })
  assert.equal(run(once, T + .5), false)
  assert.equal(once.draw().svg, rest)
  assert.equal(live(s, { motion: 'still' }).tick(1 / 60), false)
})

test('with reduced motion nothing plays or reacts, and a grabbed letter follows the hand rigidly', () => {
  const s = interactive({ grab: true }), L = live(s, { still: true })
  assert.equal(L.tick(1 / 60), false)
  L.point(middle(s, 1))
  assert.equal(L.tick(1 / 60), false)
  L.grab(1); L.drag(40, 0); L.tick(1 / 60)
  assert.match(L.draw().svg, /translate\(40 0\)/)
  L.letGo(); L.tick(1 / 60)
  assert.equal(L.tick(1 / 60), false)
})

test('the canned wiggle plays and settles', () => {
  const s = interactive({ grab: true }), L = live(s, { motion: 'still' }), rest = L.draw().svg
  L.wiggle()
  assert.equal(run(L, 1), true)
  assert.equal(run(L, 12), false)
  assert.equal(L.draw().svg, rest)
})

test('a changed look blends in over its time and ends exactly as if drawn from the start', () => {
  const a = interactive(), b = E.clean({ ...a, layers: 3, mode: 'letters', echoReact: 'none' })
  const L = live(a, { motion: 'still' }), before = L.draw().svg
  L.set(b, 300)
  assert.equal(L.tick(.1), true)
  const between = L.draw().svg
  run(L, 1)
  const after = L.draw().svg
  assert.notEqual(between, before); assert.notEqual(between, after)
  assert.equal(after, live(b, { motion: 'still' }).draw().svg)
})

test('play, pause, a moment and back to still', () => {
  const s = interactive(), L = live(s, { motion: 'still' }), T = E.total(s)
  assert.equal(L.status().playing, false)
  assert.equal(L.play(), true); run(L, .5)
  assert.ok(Math.abs(L.status().time - .5) < .02)
  L.pause(); run(L, .5); assert.ok(Math.abs(L.status().time - .5) < .02)
  L.seek(T / 3); assert.deepEqual([L.status().engaged, L.status().playing], [true, false])
  assert.equal(L.picture(true), E.toSVG(E.pose(s), (() => { const f = E.frame(s, T / 3); f.E = f.E.map(() => 0); return f })(), { background: true }))
  L.stop(); assert.equal(L.status().engaged, false)
  assert.equal(live(E.DEFAULTS, { motion: 'still' }).play(), false, 'a look with no motion has nothing to play')
})

test('under reduced motion play() allows motion, and the system asking again stops it', () => {
  const s = interactive(), L = live(s, { still: true })
  assert.equal(L.status().allowed, false)
  L.play(); assert.deepEqual([L.status().allowed, L.status().playing], [true, true])
  L.reduce(true); assert.deepEqual([L.status().allowed, L.status().playing], [false, false])
})
