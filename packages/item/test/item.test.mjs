import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NO_CONTROLS, controlsFor, fieldsOf, limitsOf, problems, withValues, z } from '../src/index.ts'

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
