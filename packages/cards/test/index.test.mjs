import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldsOf, problems } from '@brgv/thread'
import * as cards from '../src/index.ts'

test('the package knows its name', () => {
  assert.equal(cards.name, '@brgv/cards')
})

test('the package is organised by kind, then group', () => {
  assert.equal(cards.icon, 'layers')
  assert.deepEqual(cards.levels, ['kind', 'group'])
})

test('every item keeps the contract', () => {
  assert.deepEqual(problems(cards), [])
})

test('the examples are runs cards under Examples, the test S first, with controls only for lanes, each run and how it is shown (view, draw, effect)', () => {
  const examples = cards.items.filter(i => i.kind === 'card' && i.group === 'Examples')
  assert.deepEqual(examples.map(i => i.id), ['runs/test-s', 'runs/long-sweep', 'runs/hairpin', 'runs/chicane', 'runs/oval', 'runs/narrow', 'runs/wide', 'runs/too-tight', 'runs/no-room'])
  assert.ok(examples.every(i => i.data.kind === 'runs'))
  const [item] = examples
  assert.equal(item.name, 'Test S')
  assert.equal(item.says, 'A test strip: straight, 90° left, straight, 90° right, straight.')
  const fields = fieldsOf(item.controls)
  assert.deepEqual(fields.map(f => f.path), ['lanes', ...item.data.runs.flatMap((_, i) => [`runs.${i}.long`, `runs.${i}.turn`]), 'view', 'draw', 'effect'])
  assert.deepEqual(fields.find(f => f.path === 'lanes'), { path: 'lanes', title: 'Lanes', type: 'number', min: 1, max: 5, step: 1, default: 3 })
  assert.deepEqual(fields.find(f => f.path === 'runs.1.long'), { path: 'runs.1.long', title: 'Run 2: long (m)', type: 'number', min: 10, max: 500, step: 10, default: 100 })
  assert.deepEqual(fields.find(f => f.path === 'runs.3.turn'), { path: 'runs.3.turn', title: 'Run 4: turn (°)', type: 'number', min: -360, max: 360, step: 5, default: -90 })
  assert.deepEqual(fields.find(f => f.path === 'view'), { path: 'view', title: 'View', type: 'select', options: ['ride', 'overview', 'around'], default: 'ride' })
  assert.deepEqual(fields.find(f => f.path === 'draw'), { path: 'draw', title: 'Draw', type: 'select', options: ['tiles', 'strip'], default: 'tiles' })
  assert.deepEqual(fields.find(f => f.path === 'effect'), { path: 'effect', title: 'Effect', type: 'select', options: ['none', 'build', 'lift', 'fade'], default: 'none' })
})

test('the twisted loops are runs cards under Möbius, with a control for their half twists', () => {
  const loops = cards.items.filter(i => i.kind === 'card' && i.group === 'Möbius')
  assert.deepEqual(loops.map(i => i.id), ['runs/mobius-ring', 'runs/small-mobius-ring', 'runs/mobius-circle', 'runs/mobius-oval', 'runs/full-twist', 'runs/twist-too-short'])
  assert.deepEqual(loops.map(i => i.name), ['Möbius ring', 'Small Möbius ring', 'Möbius circle', 'Möbius oval', 'Full twist', 'Refused: twist too short'])
  assert.ok(loops.every(i => i.data.kind === 'runs' && i.data.closed))
  const fields = fieldsOf(loops[0].controls)
  assert.deepEqual(fields.map(f => f.path), ['lanes', 'twists', ...loops[0].data.runs.flatMap((_, i) => [`runs.${i}.long`, `runs.${i}.turn`]), 'view', 'draw', 'effect'])
  assert.deepEqual(fields.find(f => f.path === 'twists'), { path: 'twists', title: 'Half twists', type: 'number', min: 0, max: 4, step: 1, default: 1 })
  assert.ok(!fields.some(f => /place/i.test(f.path)), 'where the twist happens is a rule, not a control')
})

test('each rule is an item of kind rule, with no controls, worked out or enforced', () => {
  const rules = cards.items.filter(i => i.kind === 'rule')
  assert.equal(rules.length, Object.keys(cards.RULES).length)
  assert.deepEqual([...new Set(rules.map(r => r.group))], ['Worked out', 'Enforced'])
  assert.ok(rules.every(r => r.id.startsWith('rules/') && fieldsOf(r.controls).length === 0 && r.data.name === r.name && r.data.says === r.says))
  assert.deepEqual(rules.filter(r => r.group === 'Worked out').map(r => r.name), ['Fit the grid', 'Smooth bends', 'The tighter the bend, the more it leans', 'The lean leads', 'Where the twist happens', 'One camera, sized from the width'])
  assert.deepEqual(rules.filter(r => r.group === 'Enforced').map(r => r.name), ['Tightest bend', 'Smoothness', 'Room to ease', 'Clearance', 'Loops close', 'Whole tiles'])
})
