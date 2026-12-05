import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, outline } from '@brgv/loom'
import { SEGMENTS, TILE, TILE_SIZE, TILE_THICKNESS, name } from '../src/index.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const uncommented = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1')

test('the package knows its name', () => {
  assert.equal(name, '@brgv/motifs')
})

test('shared measures: tile size 10 m, thickness 0.2 m', () => {
  assert.equal(TILE_SIZE, 10)
  assert.equal(TILE_THICKNESS, 0.2)
})

test('the tile has the measures and roles its file sets', () => {
  assert.equal(TILE.id, 'tile')
  assert.ok(TILE.name && TILE.says)
  assert.deepEqual(TILE.size, { x: TILE_SIZE, y: TILE_SIZE, z: TILE_THICKNESS })
  assert.deepEqual(TILE.shape, { kind: 'slab', cornerRadius: 1 })
  assert.equal(TILE.swatch, 'tile-black')
  assert.deepEqual(TILE.surface, { says: 'matte' })
  assert.deepEqual(TILE.border, { width: 0.1, glow: 0 })
  assert.equal(describe(TILE), '10 × 10 × 0.2 m, corner radius 1 m, matte, border 0.1 m')
})

test('the tile\'s outline spans -5 to 5 m each way', () => {
  const points = outline(TILE)
  const [xs, ys] = [points.map(p => p.x), points.map(p => p.y)]
  assert.deepEqual([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map(v => +v.toFixed(9)), [-5, 5, -5, 5])
})

test('tile.ts reads size and thickness from the shared measures', () => {
  const code = uncommented(read('../src/tile/tile.ts'))
  assert.match(code, /from '\.\.\/measures\.ts'/)
  for (const n of [TILE_SIZE, TILE_THICKNESS]) {
    assert.doesNotMatch(code, new RegExp(`(?<![\\w.])${String(n).replace('.', '\\.')}(?![\\w.])`), `tile.ts writes ${n}`)
  }
})

test('the swatch is a role name, not a colour value, and the only colour the tile names', () => {
  assert.match(TILE.swatch, /^[a-z][a-z-]*$/)
  assert.doesNotMatch(JSON.stringify(TILE), /colour|#[0-9a-f]{3,6}\b/i)
})

test('the segments skin is the tile laid along a path: a tile long, with its corners, border and colours', () => {
  assert.deepEqual(SEGMENTS, { kind: 'segments', length: 10, lanes: 1, cornerRadius: 1, line: 0.1, swatch: 'tile-black', gap: 0 })
})
