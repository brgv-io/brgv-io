import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import vm from 'node:vm'

const require = createRequire(import.meta.url)
const E = require('../src/engine.js')
const W = require('../src/wiggle.js')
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

test('in a page, without modules, the files set window.BRGV and window.BRGVWiggle as the logo lab expects', () => {
  const window = {}
  const page = vm.createContext({ window, Math, JSON })
  for (const f of ['engine.js', 'wiggle.js']) vm.runInContext(readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), page)
  assert.equal(typeof window.BRGV.toSVG, 'function')
  assert.equal(typeof window.BRGVWiggle.grab, 'function')
})

test('the grab and wiggle springs settle the interactive look', () => {
  const s = E.clean(JSON.parse(readFileSync(new URL('brgv-interactive.json', looks), 'utf8')).settings)
  const tails = W.record(s, 30)
  assert.ok(tails.length > 0)
  assert.equal(tails.at(-1), null, 'the canned wiggle ends with every echo home')
})
