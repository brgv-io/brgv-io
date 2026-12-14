import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FIELD_OF_VIEW, MAX_PIXEL_RATIO, canvasSize, verticalFov } from '../src/index.ts'

test('pixel ratio is capped at 1.5 and the buffer is never 0 × 0', () => {
  assert.equal(MAX_PIXEL_RATIO, 1.5)
  assert.deepEqual(canvasSize(800, 600, 1), { width: 800, height: 600, pixelRatio: 1 })
  assert.deepEqual(canvasSize(800, 600, 2), { width: 1200, height: 900, pixelRatio: MAX_PIXEL_RATIO })
  assert.deepEqual(canvasSize(800, 600, 3), { width: 1200, height: 900, pixelRatio: MAX_PIXEL_RATIO })
  assert.deepEqual(canvasSize(0, 0, 0), { width: 1, height: 1, pixelRatio: 1 })
})

test('the field of view holds across the narrower side, landscape or portrait', () => {
  assert.equal(verticalFov(16 / 9), FIELD_OF_VIEW)
  const aspect = 9 / 16
  const across = 2 * Math.atan(Math.tan((verticalFov(aspect) / 2) * (Math.PI / 180)) * aspect) * (180 / Math.PI)
  assert.ok(Math.abs(across - FIELD_OF_VIEW) < 1e-9)
})
