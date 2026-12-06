import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import * as thread from '../src/index.ts'
import { COMPONENTS } from '../src/components.ts'
import { fieldsOf, problems } from '@brgv/item'

const { ICONS, RULES, colours, items, typography } = thread

test('every item keeps the contract: required fields, unique ids, defaults that fit their controls', () => {
  assert.deepEqual(problems(thread), [])
})

test('one item per colour, type style, motion token set, icon file and rule', () => {
  const count = kind => items.filter(i => i.kind === kind).length
  assert.equal(count('colour'), Object.keys(colours).length)
  assert.equal(count('type'), Object.keys(typography.styles).length)
  assert.deepEqual(items.filter(i => i.kind === 'motion').map(i => i.id), ['motion/times', 'motion/easings', 'motion/travel'])
  assert.equal(count('icon'), Object.keys(ICONS).length)
  assert.equal(count('rule'), Object.keys(RULES).length)
  assert.equal(items.length, count('colour') + count('type') + 3 + count('icon') + count('component') + count('rule'))
})

test('every file in ui/ has a component item, and every item a demo of the same name', () => {
  const components = items.filter(i => i.kind === 'component')
  const files = readdirSync(new URL('../src/ui/', import.meta.url)).map(file => file.replace(/\.tsx$/, ''))
  assert.deepEqual(components.map(i => i.data.component).toSorted(), files.toSorted())
  assert.deepEqual(components.map(i => i.id), Object.keys(COMPONENTS).map(file => `component/${file}`))
  for (const { id, data } of components) {
    assert.equal(id, `component/${data.component}`)
    for (const file of [`ui/${data.component}.tsx`, `demos/${data.component}.tsx`]) assert.ok(existsSync(new URL(`../src/${file}`, import.meta.url)), `${file} is missing`)
  }
  const row = items.find(i => i.id === 'component/item')
  assert.deepEqual({ group: row.group, data: row.data }, { group: 'Layout', data: { component: 'item', size: 'default' } })
  assert.deepEqual(fieldsOf(row.controls), [{ path: 'size', title: 'Size', says: 'How tall the row is and how much room it leaves around its parts.', type: 'select', options: ['default', 'sm', 'xs'], default: 'default' }])
  const button = items.find(i => i.id === 'component/button')
  assert.deepEqual([button.data, fieldsOf(button.controls)], [{ component: 'button' }, []])
})

test('colours are grouped as the README lists them', () => {
  const groups = [...new Set(items.filter(i => i.kind === 'colour').map(i => i.group))]
  assert.deepEqual(groups, ['Interface', 'Brand', '3D world'])
  const swatch = items.find(i => i.id === 'colour/tile-blue')
  assert.deepEqual(swatch.data, { role: 'tile-blue', value: '#3d70ff', source: 'brgv', brand: 'blue', colourOf: '#3d70ff' })
})

test('the icon items point at their files', () => {
  assert.deepEqual(items.filter(i => i.kind === 'icon').map(i => i.id), ['icon/large', 'icon/small', 'icon/favicon'])
  assert.match(items.find(i => i.id === 'icon/small').data.url, /\/assets\/icon-small\.svg$/)
})

test('the package is organised by kind, then group', () => {
  assert.equal(thread.icon, 'swatch-book')
  assert.deepEqual(thread.levels, ['kind', 'group'])
})
