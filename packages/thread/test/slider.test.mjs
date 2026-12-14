import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { MOST_DOTS, span, stops } from '../src/lib/slider.ts'

// The slider (`src/ui/slider.tsx`, `src/slider.css`): a white pill whose fill keeps a circle at zero.
test('few steps get dots; many, uneven or none get none', () => {
  assert.equal(stops(8, 64, 8), 7)
  assert.equal(stops(0, 100, 25), 4)
  assert.equal(stops(0, 100, 1), 0)
  assert.equal(stops(0, 1, 0.3), 0)
  assert.equal(stops(0, 10, 10), 0)
  assert.equal(stops(0, MOST_DOTS, 1), MOST_DOTS)
  assert.equal(stops(0, 10, 0), 0)
})

test('the fill runs from zero to the thumb, or between two thumbs in either order', () => {
  assert.deepEqual(span([24], 0, 48), [0, 0.5])
  assert.deepEqual(span([18, 8], 0, 24), [8 / 24, 18 / 24])
  assert.deepEqual(span([-5], 0, 10), [0, 0])
  assert.deepEqual(span([5], 5, 5), [0, 0])
})

test('the pill reads its size, colours and ring from tokens, and is calm under reduced motion', () => {
  const css = readFileSync(new URL('../src/slider.css', import.meta.url), 'utf8')
  const ui = readFileSync(new URL('../src/ui/slider.tsx', import.meta.url), 'utf8')
  assert.match(css, /--slider-size: var\(--control-height\)/)
  assert.match(css, /\[data-dragging\][^}]*--slider-fill: var\(--selected\)/)
  assert.match(css, /prefers-reduced-motion: reduce/)
  assert.doesNotMatch(css + ui, /#[0-9a-f]{3,6}\b/i)
  assert.match(ui, /outline-selected/)
  assert.match(readFileSync(new URL('../src/ui.css', import.meta.url), 'utf8'), /@import "\.\/slider\.css"/)
})
