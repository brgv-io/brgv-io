import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import * as thread from '../src/index.ts'
import { COMPONENTS } from '../src/components.ts'
import { fieldsOf, problems } from '@brgv/item'

const { ICONS, RULES, colours, gradientCss, gradients, items, typography } = thread

test('every item keeps the contract: required fields, unique ids, defaults that fit their controls', () => {
  assert.deepEqual(problems(thread), [])
})

test('one item per colour, type style, motion token set, icon file and rule', () => {
  const count = kind => items.filter(i => i.kind === kind).length
  assert.equal(count('colour'), Object.keys(colours).length)
  assert.equal(count('gradient'), Object.keys(gradients).length)
  assert.equal(count('type'), Object.keys(typography.styles).length)
  assert.deepEqual(items.filter(i => i.kind === 'motion').map(i => i.id), ['motion/times', 'motion/easings', 'motion/travel'])
  assert.equal(count('icon'), Object.keys(ICONS).length)
  assert.equal(count('rule'), Object.keys(RULES).length)
  assert.equal(items.length, count('colour') + count('gradient') + count('type') + 3 + count('icon') + count('component') + count('rule'))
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

test('gradients are grouped from the logo outward, each made only of the design system\'s colours', () => {
  const made = items.filter(i => i.kind === 'gradient')
  assert.deepEqual([...new Set(made.map(i => i.group))], ['Logo', 'Pairs', 'Light', 'Deep', 'Shapes'])
  for (const g of Object.values(gradients)) for (const stop of g.stops) assert.ok(Object.hasOwn(colours, stop.colour), stop.colour)
  const logo = items.find(i => i.id === 'gradient/logo')
  assert.deepEqual(logo.data.stops, [{ colour: 'blue', at: 0 }, { colour: 'red', at: 35.9 }, { colour: 'green', at: 69.2 }, { colour: 'violet', at: 100 }])
  assert.equal(logo.data.variable, '--gradient-logo')
  assert.deepEqual(fieldsOf(logo.controls).map(f => [f.path, f.default]), [['shape', 'linear'], ['angle', 75.5], ['mix', 'plain'], ['bands', 0]])
})

test('a gradient is a CSS image of its colours\' variables; bright goes round the colour wheel', () => {
  assert.equal(gradientCss(gradients.logo), 'linear-gradient(75.5deg, var(--blue) 0%, var(--red) 35.9%, var(--green) 69.2%, var(--violet) 100%)')
  assert.equal(gradientCss(gradients['logo-bright']), 'linear-gradient(75.5deg in oklch, var(--blue) 0%, var(--red) 35.9%, var(--green) 69.2%, var(--violet) 100%)')
  assert.equal(gradientCss(gradients['blue-deep']), 'linear-gradient(75.5deg, var(--background) 0%, var(--blue) 100%)')
})

test('a gradient runs along a line, out from the middle, round a wheel, or as lights round the middle', () => {
  assert.equal(gradientCss(gradients.glow), 'radial-gradient(circle at 50% 50%, var(--overlap) 0%, var(--blue) 28%, var(--background) 72%)')
  assert.equal(gradientCss(gradients.wheel), 'conic-gradient(from 0deg at 50% 50% in oklch, var(--blue) 0%, var(--red) 25%, var(--green) 50%, var(--violet) 75%, var(--blue) 100%)')
  const lights = gradientCss(gradients.mesh).split('), ')
  assert.equal(lights.length, 4)
  assert.equal(lights[0], 'radial-gradient(circle at 50% 18%, var(--blue) 0%, transparent 62%')
})

test('bands cut a gradient into flat steps, each the colour at its middle', () => {
  const two = gradientCss({ ...gradients['blue-red'], bands: 2 })
  assert.equal(two, 'linear-gradient(75.5deg, color-mix(in srgb, var(--red) 25%, var(--blue)) 0% 50%, color-mix(in srgb, var(--red) 75%, var(--blue)) 50% 100%)')
  assert.equal(gradientCss(gradients.echoes).split('color-mix(in oklch').length - 1, 12)
  assert.equal(gradientCss({ ...gradients.logo, bands: 1 }), gradientCss(gradients.logo))
})

test('the icon items point at their files', () => {
  assert.deepEqual(items.filter(i => i.kind === 'icon').map(i => i.id), ['icon/large', 'icon/small', 'icon/favicon'])
  assert.match(items.find(i => i.id === 'icon/small').data.url, /\/assets\/icon-small\.svg$/)
})

test('the package is organised by kind, then group', () => {
  assert.equal(thread.icon, 'swatch-book')
  assert.deepEqual(thread.levels, ['kind', 'group'])
})
