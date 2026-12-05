import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as E from '../src/engine.ts'
import { EASES, GROUPS, KEEP_ON_PRESET, OFF, QUICK, changed, keysOf } from '../src/controls.ts'

const controls = GROUPS.flatMap(g => g.sections.flatMap(s => s.controls))
const keyed = controls.filter(c => 'key' in c)

test('every setting has exactly one control, except the seed, which the top bar sets, and the ones the lab keeps off', () => {
  const keys = GROUPS.flatMap(g => g.sections.flatMap(keysOf)).sort()
  assert.deepEqual(keys, Object.keys(E.DEFAULTS).filter(k => k !== 'seed' && !(k in OFF)).sort())
  for (const [k, v] of Object.entries(OFF)) assert.equal(E.DEFAULTS[k], v, k)
})

test('each kind of control sets the kind of setting it can', () => {
  for (const c of keyed) {
    if (c.kind === 'range') assert.ok(c.key in E.RANGES, c.key)
    if (c.kind === 'switch') assert.equal(typeof E.DEFAULTS[c.key], 'boolean', c.key)
    if (c.kind === 'select') assert.deepEqual(c.options.map(o => o[0]).sort(), [...E.ENUMS[c.key]].sort(), c.key)
  }
  assert.deepEqual(EASES.map(e => e[0]).sort(), Object.keys(E.EASE).sort())
})

test('resets, starting points and ready-made motions name real settings', () => {
  for (const g of GROUPS) for (const k of [...g.reset.keys, ...Object.keys(g.reset.also ?? {})]) assert.ok(k in E.DEFAULTS, `${g.id}: ${k}`)
  for (const k of KEEP_ON_PRESET) assert.ok(k in E.DEFAULTS, k)
  for (const [name, p] of QUICK) assert.deepEqual(E.clean({ ...E.DEFAULTS, ...p }), { ...E.DEFAULTS, ...p }, name)
})

test('every control knows when to show for any look, and a look changed from the defaults shows it', () => {
  const looks = [E.DEFAULTS, ...Array.from({ length: 60 }, (_, i) => E.surprise(i))]
  for (const s of looks) for (const g of GROUPS) {
    g.note?.show(s)
    for (const sec of g.sections) { sec.show?.(s); for (const c of sec.controls) c.show?.(s) }
  }
  const colour = GROUPS[0].sections.find(s => s.title === 'Gradient')
  assert.equal(changed(colour, E.DEFAULTS), 0)
  assert.equal(changed(colour, { ...E.DEFAULTS, angle: 30, spread: 120 }), 2)
})
