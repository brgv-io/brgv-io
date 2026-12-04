import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldsOf, problems, withValues } from '@brgv/thread'
import * as logo from '../src/package.ts'
import { LOOKS } from '../src/kit.ts'

test('every item keeps the contract: required fields, unique ids, defaults that fit their controls', () => {
  assert.deepEqual(problems(logo), [])
})

test('a look for each of the kit’s looks, and the lab', () => {
  assert.deepEqual(logo.items.map(i => [i.id, i.kind]), [...Object.keys(LOOKS).map(k => [`look/${k.slice(5)}`, 'look']), ['lab', 'lab']])
})

test('a look’s controls change its settings, not the kit’s', () => {
  const main = logo.items.find(i => i.id === 'look/main')
  assert.deepEqual(fieldsOf(main.controls).map(f => f.path), ['settings.mode', 'settings.layers', 'settings.step', 'settings.direction', 'settings.thickness', 'settings.fade', 'settings.taper'])
  const changed = withValues(main.data, main.controls.parse({ 'settings.layers': 2 }))
  assert.equal(changed.settings.layers, 2)
  assert.notEqual(main.data.settings.layers, 2)
})

test('each look has docs for using it', async () => {
  const docs = await logo.docs()
  for (const item of logo.items.filter(i => i.kind === 'look')) assert.match(docs[item.id].examples[0].code, new RegExp(`look="${item.data.look}"`))
})
