import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import * as thread from '../src/index.ts'
import { COMPONENTS } from '../src/components.ts'

const { ICONS, LOGOS, NO_CONTROLS, limitsOf, RULES, colours, controlsFor, fieldsOf, items, problems, typography, withValues, z } = thread

test('every item keeps the contract: required fields, unique ids, defaults that fit their controls', () => {
  assert.deepEqual(problems(thread), [])
})

test('one item per colour, type style, motion token set, logo file and rule', () => {
  const count = kind => items.filter(i => i.kind === kind).length
  assert.equal(count('colour'), Object.keys(colours).length)
  assert.equal(count('type'), Object.keys(typography.styles).length)
  assert.deepEqual(items.filter(i => i.kind === 'motion').map(i => i.id), ['motion/times', 'motion/easings', 'motion/travel'])
  assert.equal(count('logo'), Object.keys(LOGOS).length + Object.keys(ICONS).length)
  assert.equal(count('rule'), Object.keys(RULES).length)
  assert.equal(items.length, count('colour') + count('type') + 3 + count('logo') + count('component') + count('rule'))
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
  assert.deepEqual(groups, ["shadcn's theme", "brgv's own", '3D roles'])
  const edge = items.find(i => i.id === 'colour/tile-edge')
  assert.deepEqual(edge.data, { role: 'tile-edge', value: 'oklch(1 0 0 / 10%)', source: 'shadcn default', colourOf: '#191919' })
})

test('the logo items point at their files', () => {
  const main = items.find(i => i.id === 'logo/brgv-main')
  assert.equal(main.group, 'Logo')
  assert.match(main.data.url, /\/assets\/brgv-main\.svg$/)
})

test('controls take their defaults from the data, and values go back in at their paths', () => {
  const data = { shape: { radius: 1 }, colour: 'blue' }
  const controls = controlsFor(data, { 'shape.radius': z.number().min(0).max(4).multipleOf(0.5), colour: z.enum(['blue', 'red']) })
  assert.deepEqual(controls.parse({}), { 'shape.radius': 1, colour: 'blue' })
  assert.deepEqual(fieldsOf(controls), [
    { path: 'shape.radius', title: 'shape.radius', type: 'number', min: 0, max: 4, step: 0.5, default: 1 },
    { path: 'colour', title: 'colour', type: 'select', options: ['blue', 'red'], default: 'blue' },
  ])
  assert.deepEqual(withValues(data, { 'shape.radius': 2.5 }), { shape: { radius: 2.5 }, colour: 'blue' })
  assert.equal(data.shape.radius, 1)
  assert.throws(() => controls.parse({ 'shape.radius': 9 }))
  const said = controlsFor(data, { colour: z.enum(['blue', 'red']).meta({ title: 'Colour', description: 'What it is painted.' }) })
  assert.deepEqual(fieldsOf(said), [{ path: 'colour', title: 'Colour', says: 'What it is painted.', type: 'select', options: ['blue', 'red'], default: 'blue' }])
})

test('limits are the unbroken run of values round the one now that stay as set and are allowed', () => {
  const data = { a: 4, b: 2 }
  const controls = controlsFor(data, { a: z.number().min(0).max(10).multipleOf(1), b: z.number().min(0).max(10).multipleOf(1) })
  const item = { id: 'x', name: 'X', kind: 'k', says: 'An x.', data, controls }
  assert.deepEqual(limitsOf(item, data), {}, 'no rules of its own, no limits')
  // a stays at least b: below b it is moved back up, so a cannot go under 2; b pushes a up with it. A 7 is refused, so
  // both stop at 6.
  const ruled = { ...item, follow: v => ({ ...v, a: Math.max(v.a, v.b) }), allows: v => v.a !== 7 }
  assert.deepEqual(limitsOf(ruled, data), { a: { min: 2, max: 6, allowed: true }, b: { min: 0, max: 6, allowed: true } })
  assert.deepEqual(limitsOf(ruled, { a: 7, b: 2 }).a, { min: 2, max: 10, allowed: false })
})

test('the contract check names what is wrong', () => {
  const item = { id: 'a', name: 'A', kind: 'k', says: 'An a.', data: { n: 9 }, controls: NO_CONTROLS }
  const off = { ...item, id: 'b', controls: z.object({ n: z.number().min(0).max(1).multipleOf(0.5).default(9) }) }
  const open = { ...item, id: 'c', controls: controlsFor(item.data, { n: z.number() }) }
  const pkg = { name: 'p', says: 'A p.', icon: 'box', levels: ['kind'] }
  assert.deepEqual(problems({ ...pkg, items: [item, item, { ...item, id: 'Bad Id' }, off, open] }), [
    'Item "a": the id is used twice.',
    'Item "Bad Id": the id must be lower case words and dashes, in parts split by /.',
    'Item "b": the default of "n" does not fit its control.',
    'Item "b": the control "n" needs a title.',
    'Item "b": the control "n" needs a says of one or two sentences.',
    'Item "c": The control "n" needs a range and a step.',
  ])
  const control = says => ({ ...item, id: 'd', controls: controlsFor(item.data, { n: z.number().min(0).max(9).multipleOf(1).meta({ title: 'N', description: says }) }) })
  assert.deepEqual(problems({ ...pkg, items: [control('One. Two.')] }), [])
  assert.deepEqual(problems({ ...pkg, items: [control('One. Two. Three.')] }), ['Item "d": the control "n" needs a says of one or two sentences.'])
  assert.deepEqual(problems({ ...pkg, icon: 'Swatch Book', levels: ['kind', 'colour'], items: [] }), [
    'The package needs an icon: a name in lower case words and dashes.',
    'The level "colour" is not kind or group.',
  ])
  assert.deepEqual(problems({ name: 'p', says: 'A p.', items: [] }), [
    'The package needs an icon: a name in lower case words and dashes.',
    'The package needs its levels: the item fields it is organised by.',
  ])
})

test('the package is organised by kind, then group', () => {
  assert.equal(thread.icon, 'swatch-book')
  assert.deepEqual(thread.levels, ['kind', 'group'])
})
