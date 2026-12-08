import { test } from 'node:test'
import assert from 'node:assert/strict'
import { rgbCss } from '../src/three.ts'
import { AGENT_PAINTS, toneCss } from '../src/agent-colours.ts'

// The 3D agent paints the colours the SVG's CSS names, worked out by hand (OKLCH and color-mix), so the two match.
test('the 3D agent reads the SVG’s colours as the browser would', () => {
  assert.equal(rgbCss('#8e51ff'), 'rgb(142 81 255)')
  assert.equal(rgbCss('oklch(0.985 0 0)'), 'rgb(250 250 250)')
  assert.equal(rgbCss('oklch(0.145 0 0)'), 'rgb(10 10 10)')
  // A shade is its paint mixed toward black: darker in every channel, never another hue's.
  for (const { fill } of AGENT_PAINTS) {
    const lit = rgbCss(fill).match(/\d+/g).map(Number)
    const dark = rgbCss(toneCss(fill, -1, 0.72)).match(/\d+/g).map(Number)
    dark.forEach((d, i) => assert.ok(d <= lit[i], `${fill}: ${dark} not darker than ${lit}`))
  }
})
