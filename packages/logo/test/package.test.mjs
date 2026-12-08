import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldsOf, problems, valueAt, withValues } from '@brgv/item'
import { surprise } from '../src/engine.ts'
import * as logo from '../src/package.ts'
import { LOOKS } from '../src/kit.ts'
import { FILES, ICONS } from '../src/files.ts'

test('every item keeps the contract: required fields, unique ids, defaults that fit their controls', () => {
  assert.deepEqual(problems(logo), [])
})

test('a look for each of the kit’s looks, a file for each logo and icon file, the lab and the loading screen', () => {
  assert.deepEqual(logo.items.map(i => [i.id, i.kind]), [
    ...Object.keys(LOOKS).map(k => [`look/${k.slice(5)}`, 'look']),
    ...Object.keys(FILES).map(f => [`file/${f.slice(5, -4)}`, 'file']),
    ...Object.keys(ICONS).map(f => [`file/${f.slice(0, -4)}`, 'file']),
    ['lab', 'lab'], ['loading', 'loading'],
  ])
  const main = logo.items.find(i => i.id === 'file/main')
  assert.equal(main.data.file, 'brgv-main.svg')
  assert.match(main.data.url, /\/assets\/brgv-main\.svg$/)
  assert.deepEqual(logo.items.filter(i => i.group === 'App icon').map(i => i.id), ['file/icon-large', 'file/icon-small', 'file/favicon'])
  assert.match(logo.items.find(i => i.id === 'file/icon-small').data.url, /\/assets\/icon-small\.svg$/)
  assert.ok(logo.items.filter(i => i.kind === 'file').every(i => i.group === (i.id.startsWith('file/icon') || i.id === 'file/favicon' ? 'App icon' : 'Logo')))
})

test('a look’s controls change its settings, not the kit’s', () => {
  const main = logo.items.find(i => i.id === 'look/main')
  assert.deepEqual(fieldsOf(main.controls).map(f => f.path), ['settings.mode', 'settings.layers', 'settings.step', 'settings.direction', 'settings.thickness', 'settings.fade', 'settings.taper', 'settings.twist', 'settings.bend'])
  const changed = withValues(main.data, main.controls.parse({ 'settings.layers': 2 }))
  assert.equal(changed.settings.layers, 2)
  assert.notEqual(main.data.settings.layers, 2)
})

test('each look has docs for using it', async () => {
  const docs = await logo.docs()
  for (const item of logo.items.filter(i => i.kind === 'look')) assert.match(docs[item.id].examples[0].code, new RegExp(`look="${item.data.look}"`))
})

test('every Surprise me look fits a look’s controls, so they can show it', () => {
  const main = logo.items.find(i => i.id === 'look/main')
  for (let seed = 0; seed < 400; seed++) {
    const data = { look: 'brgv-main', settings: surprise(seed) }
    const taken = Object.fromEntries(fieldsOf(main.controls).map(f => [f.path, valueAt(data, f.path)]))
    const r = main.controls.safeParse(taken)
    assert.ok(r.success, `seed ${seed}: ${r.error?.message}`)
    assert.deepEqual(withValues(data, r.data), data)
  }
})
