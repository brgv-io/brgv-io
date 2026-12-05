import { test } from 'node:test'
import assert from 'node:assert/strict'
import { render, pose, still, clean } from '../src/engine.ts'
import { LOOKS } from '../src/kit.ts'
import { KEYS, MIN_MS, TYPED_MS, typing } from '../src/typing.ts'

const MAIN = LOOKS['brgv-main'].settings

test('the typed word is the whole word, cut into four columns that cover the view edge to edge without overlap', () => {
  const t = typing(MAIN, 'x')
  const whole = render(pose(clean(MAIN)), still(), { id: 'xw', open: true })
  assert.equal(t.word, whole.defs + whole.body)
  const [x, , w] = t.viewBox.split(' ').map(Number)
  assert.equal(t.columns.length, 4)
  assert.ok(Math.abs(t.columns[0].x - x) < .1)
  for (let k = 1; k < 4; k++) assert.ok(Math.abs(t.columns[k].x - (t.columns[k - 1].x + t.columns[k - 1].w)) < .11)
  assert.ok(Math.abs(t.columns[3].x + t.columns[3].w - (x + w)) < .2)
  // Each letter lies inside its own column.
  for (const [k, l] of whole.layout.letters.entries()) assert.ok(l.X >= t.columns[k].x && l.X < t.columns[k].x + t.columns[k].w)
})

test('the cursor stands before b, then after each letter, always further right and clear of it', () => {
  const t = typing(MAIN)
  assert.equal(t.cursors.length, 5)
  for (let i = 1; i < 5; i++) assert.ok(t.cursors[i].x > t.cursors[i - 1].x)
  const [x, , w] = t.viewBox.split(' ').map(Number)
  assert.ok(t.cursors[4].x + t.cursors[4].w <= x + w)
  assert.match(t.cursorFill, /^url\(#typedw\)$/)
})

test('letters are typed in order, and the typing ends well inside the least time a loading screen stays', () => {
  for (let i = 1; i < 4; i++) assert.ok(KEYS[i] > KEYS[i - 1])
  assert.ok(TYPED_MS > KEYS[3] && TYPED_MS + 1000 <= MIN_MS, 'the cursor blinks for a second or more after the typing')
})
