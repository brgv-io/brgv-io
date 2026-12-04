import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import * as E from '../src/engine.ts'
import * as W from '../src/wiggle.ts'

const looks = new URL('../looks/', import.meta.url), assets = new URL('../../thread/assets/', import.meta.url)

// looks/ holds the brand kit's settings (brand-kit/logo/settings/); thread's logo files are the kit's SVGs.
// Every one must come out of the engine byte for byte: the logo is not changed by moving or rewriting the engine.
const names = readdirSync(looks).filter(f => f.endsWith('.json')).sort()

test('the kit has four looks', () => {
  assert.deepEqual(names, ['brgv-interactive.json', 'brgv-main.json', 'brgv-poster.json', 'brgv-small.json'])
})

for (const name of names) {
  test(`${name} draws thread's ${name.replace('.json', '.svg')} exactly`, () => {
    const look = JSON.parse(readFileSync(new URL(name, looks), 'utf8'))
    assert.equal(look.app, 'brgv-logo-lab')
    const svg = E.toSVG(E.pose(E.clean(look.settings)), E.still(), { background: true })
    assert.equal(svg, readFileSync(new URL(name.replace('.json', '.svg'), assets), 'utf8'))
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
