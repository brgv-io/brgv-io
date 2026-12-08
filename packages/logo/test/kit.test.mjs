import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import * as E from '../src/engine.ts'
import * as W from '../src/wiggle.ts'
import { kitFiles } from '../src/kit.ts'
import { FILES, ICONS } from '../src/files.ts'

const looks = new URL('../looks/', import.meta.url), assets = new URL('../assets/', import.meta.url)

// looks/ holds the brand kit's settings (brand-kit/logo/settings/). The logo files in assets/ are written from kitFiles()
// by `pnpm --filter @brgv/logo files` and are the approved kit's files: the engine must draw every one byte for byte.
// A change here is a change to the logo: only when it is meant, rewrite the files and look at them.
const files = kitFiles()

test('the kit has four looks, and makes every logo file in assets/, each listed with its use', () => {
  assert.deepEqual(readdirSync(looks).filter(f => f.endsWith('.json')).sort(), ['brgv-interactive.json', 'brgv-main.json', 'brgv-poster.json', 'brgv-small.json'])
  const logoFiles = readdirSync(assets).filter(f => f.startsWith('brgv-')).sort()
  assert.deepEqual(Object.keys(files).sort(), logoFiles)
  assert.deepEqual(Object.keys(FILES).sort(), logoFiles)
  for (const [f, { url }] of Object.entries(FILES)) assert.ok(url.endsWith(`/assets/${f}`), f)
})

test('the rest of assets/ is the icon files, copied from the kit and listed with their uses', () => {
  const iconFiles = readdirSync(assets).filter(f => !f.startsWith('brgv-')).sort()
  assert.deepEqual(Object.keys(ICONS).sort(), iconFiles)
  for (const f of iconFiles) assert.match(readFileSync(new URL(f, assets), 'utf8'), /^<svg[\s>]/, f)
  for (const [f, { url }] of Object.entries(ICONS)) assert.ok(url.endsWith(`/assets/${f}`), f)
})

for (const [name, svg] of Object.entries(files)) {
  test(`the engine draws ${name} exactly`, () => {
    assert.equal(svg, readFileSync(new URL(name, assets), 'utf8'))
  })
}

// The logo lab (brand design/logo-lab/) loads these through its server, which strips the types and serves them as modules.
const ENGINE = ['DEFAULTS', 'EASE', 'ENUMS', 'GLYPHS', 'LETTERS', 'PALETTE', 'PRESETS', 'RANGES', 'blendPose', 'clamp', 'clean', 'effects',
  'frame', 'layout', 'lerp', 'moves', 'moving', 'pose', 'render', 'still', 'surprise', 'toSVG', 'total', 'view']
const WIGGLE = ['CANNED', 'canned', 'create', 'feel', 'formed', 'goHome', 'grab', 'record', 'release', 'rest', 'settled', 'step', 'tail']

test('the engine and the springs keep the names the logo lab uses', () => {
  assert.deepEqual(Object.keys(E).sort(), ENGINE)
  assert.deepEqual(Object.keys(W).sort(), WIGGLE)
})

test('with their types stripped, the files run as plain JavaScript modules, as browsers get them', async () => {
  for (const [file, want] of [['engine.ts', ENGINE], ['wiggle.ts', WIGGLE]]) {
    const js = stripTypeScriptTypes(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'))
    const mod = await import('data:text/javascript,' + encodeURIComponent(js))
    assert.deepEqual(Object.keys(mod).sort(), want)
  }
})

test('the grab and wiggle springs settle the interactive look', () => {
  const s = E.clean(JSON.parse(readFileSync(new URL('brgv-interactive.json', looks), 'utf8')).settings)
  const tails = W.record(s, 30)
  assert.ok(tails.length > 0)
  assert.equal(tails.at(-1), null, 'the canned wiggle ends with every echo home')
})

test('only draws one letter and leaves the others in their places', () => {
  const s = E.clean(JSON.parse(readFileSync(new URL('brgv-main.json', looks), 'utf8')).settings), p = E.pose(s)
  const all = E.render(p, E.still()), b = E.render(p, E.still(), { only: 0 })
  assert.deepEqual(b.box, all.box)
  assert.ok(b.body.length < all.body.length / 2)
})
