import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LOOK, litContrast, lookOf } from '../src/index.ts'

// Every tile swatch thread allows, and a gray, to show the rules hold beyond them.
const SWATCHES = ['#000000', '#ffffff', '#3d70ff', '#ff3b1f', '#4df590', '#dea2fd', '#757575']

const oklchLightness = hex => {
  const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  const n = parseInt(hex.slice(1), 16)
  const [r, g, b] = [lin((n >> 16) / 255), lin(((n >> 8) & 255) / 255), lin((n & 255) / 255)]
  const [l, m, s] = [0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b, 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b, 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b].map(Math.cbrt)
  return 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s
}

test('the face is the swatch itself, matte; the border is satin; nothing is metal', () => {
  for (const s of SWATCHES) {
    const { face, edge } = lookOf(s)
    assert.equal(face.colour, s)
    assert.deepEqual([face.roughness, face.metalness], [1, 0])
    assert.ok(edge.roughness < face.roughness, `${s}: the border is glossier than the face`)
    assert.equal(edge.metalness, 0)
  }
})

test('the border always stands apart from the face as lit, black included', () => {
  for (const s of SWATCHES) {
    const { face, edge } = lookOf(s)
    assert.ok(litContrast(face.colour, edge.colour) >= LOOK.minContrast, `${s} → ${edge.colour}: ${litContrast(face.colour, edge.colour).toFixed(2)}`)
  }
})

test('a dark swatch gets a lighter border, a light one a darker border, at least the step apart', () => {
  for (const s of SWATCHES) {
    const { edge } = lookOf(s)
    const [f, e] = [oklchLightness(s), oklchLightness(edge.colour)]
    if (f <= LOOK.darkBelow) assert.ok(e - f >= LOOK.edgeStep - 0.005, `${s}: lighter by ${(e - f).toFixed(3)}`)
    else assert.ok(f - e >= LOOK.edgeStep - 0.005, `${s}: darker by ${(f - e).toFixed(3)}`)
  }
})

test('the border keeps the swatch\'s hue: a black tile has a neutral border, a blue tile a blue one', () => {
  assert.equal(lookOf('#000000').edge.colour, '#333333')
  const [r, g, b] = [1, 3, 5].map(i => parseInt(lookOf('#3d70ff').edge.colour.slice(i, i + 2), 16))
  assert.ok(b > r && b > g, `blue stays blue: ${lookOf('#3d70ff').edge.colour}`)
})

test('a swatch must be an opaque hex colour', () => {
  assert.throws(() => lookOf('blue'))
  assert.throws(() => lookOf('oklch(1 0 0 / 10%)'))
})

test('the border glows in the swatch\'s hue made light, never darker than the swatch', () => {
  assert.equal(lookOf('#000000').glow, '#d1d1d1')
  assert.equal(lookOf('#ffffff').glow, '#ffffff')
  const [r, g, b] = [1, 3, 5].map(i => parseInt(lookOf('#3d70ff').glow.slice(i, i + 2), 16))
  assert.ok(b > r && b > g && r > 0x80, `blue glows light blue: ${lookOf('#3d70ff').glow}`)
})
