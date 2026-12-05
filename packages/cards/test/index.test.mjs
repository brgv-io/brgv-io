import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldsOf, limitsOf, problems } from '@brgv/thread'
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
  assert.deepEqual(examples.map(i => i.id), ['runs/test-s', 'runs/long-sweep', 'runs/hairpin', 'runs/chicane', 'runs/oval', 'runs/narrow', 'runs/wide', 'runs/grown-to-fit', 'runs/no-room'])
  assert.ok(examples.every(i => i.data.kind === 'runs'))
  const [item] = examples
  assert.equal(item.name, 'Test S')
  assert.equal(item.says, 'A test strip: straight, 90° left, straight, 90° right, straight.')
  const fields = fieldsOf(item.controls)
  assert.deepEqual(fields.map(f => f.path), ['lanes', ...item.data.runs.flatMap((_, i) => [`runs.${i}.long`, `runs.${i}.turn`]), 'view', 'draw', 'effect'])
  const { says: _, ...lanes } = fields.find(f => f.path === 'lanes')
  assert.ok(fields.every(f => f.says), 'every control says what it does')
  const without = path => { const { says: __, ...field } = fields.find(f => f.path === path); return field }
  assert.deepEqual(lanes, { path: 'lanes', title: 'Lanes', type: 'number', min: 1, max: 5, step: 1, default: 3 })
  assert.deepEqual(without('runs.1.long'), { path: 'runs.1.long', title: 'Run 2: long (m)', type: 'number', min: 10, max: 2000, step: 10, default: 100 })
  assert.deepEqual(without('runs.3.turn'), { path: 'runs.3.turn', title: 'Run 4: turn (°)', type: 'number', min: -360, max: 360, step: 5, default: -90 })
  assert.deepEqual(without('view'), { path: 'view', title: 'View', type: 'select', options: ['ride', 'overview', 'around'], default: 'ride' })
  assert.deepEqual(without('draw'), { path: 'draw', title: 'Draw', type: 'select', options: ['tiles', 'strip'], default: 'tiles' })
  assert.deepEqual(without('effect'), { path: 'effect', title: 'Effect', type: 'select', options: ['none', 'build', 'lift', 'fade'], default: 'none' })
})

test('a runs card’s run lengths follow the lanes, so each slider shows the path that is drawn', () => {
  const circle = cards.items.find(i => i.id === 'runs/mobius-circle')
  const values = circle.controls.parse({})
  assert.deepEqual(circle.follow(values), values, 'at its own lanes nothing changes')
  for (const [lanes, long] of [[4, 510], [5, 630], [1, 500]]) {
    const followed = circle.follow({ ...values, lanes })
    assert.equal(followed['runs.0.long'], long, `${lanes} lanes`)
    assert.equal(followed.lanes, lanes)
  }
  // Each example, grown to five lanes, fits its controls and is drawn at the lengths they show.
  for (const item of cards.items.filter(i => i.kind === 'card' && i.data.kind === 'runs')) {
    const followed = item.follow({ ...item.controls.parse({}), lanes: 5 })
    assert.doesNotThrow(() => item.controls.parse(followed), item.id)
    const card = { ...item.data, lanes: 5, runs: item.data.runs.map((run, i) => ({ ...run, long: followed[`runs.${i}.long`] })) }
    assert.deepEqual(cards.grown(card).runs, card.runs, `${item.id} is already laid as it shows`)
  }
})

test('a runs card’s controls show how far each can go now by the rules', () => {
  const limits = (id, change = {}) => {
    const item = cards.items.find(i => i.id === id)
    return limitsOf(item, item.follow({ ...item.controls.parse({}), ...change }))
  }
  // A circle needs a 60 m radius at three lanes, 80 m at four; its one turn must stay a whole turn.
  assert.deepEqual(limits('runs/mobius-circle')['runs.0.long'], { min: 380, max: 2000, allowed: true })
  assert.deepEqual(limits('runs/mobius-circle', { lanes: 4 })['runs.0.long'], { min: 510, max: 2000, allowed: true })
  assert.deepEqual(limits('runs/mobius-circle')['runs.0.turn'], { min: 360, max: 360, allowed: true })
  // The test S's middle straight eases between two turns; a refused card's value is not allowed now.
  assert.deepEqual(limits('runs/test-s')['runs.2.long'], { min: 50, max: 2000, allowed: true })
  assert.deepEqual(limits('runs/no-room')['runs.2.long'], { min: 50, max: 2000, allowed: false })
})

test('the twisted loops are runs cards under Möbius, with a control for their half twists', () => {
  const loops = cards.items.filter(i => i.kind === 'card' && i.group === 'Möbius')
  assert.deepEqual(loops.map(i => i.id), ['runs/mobius-ring', 'runs/small-mobius-ring', 'runs/mobius-circle', 'runs/mobius-oval', 'runs/full-twist', 'runs/twist-too-short'])
  assert.deepEqual(loops.map(i => i.name), ['Möbius ring', 'Small Möbius ring', 'Möbius circle', 'Möbius oval', 'Full twist', 'Refused: twist too short'])
  assert.ok(loops.every(i => i.data.kind === 'runs' && i.data.closed))
  const fields = fieldsOf(loops[0].controls)
  assert.deepEqual(fields.map(f => f.path), ['lanes', 'twists', ...loops[0].data.runs.flatMap((_, i) => [`runs.${i}.long`, `runs.${i}.turn`]), 'view', 'draw', 'effect'])
  assert.deepEqual(fields.find(f => f.path === 'twists'), { path: 'twists', title: 'Half twists', says: 'How many times the surface turns half over on the way. One makes a Möbius strip: once round, you are on the other face.', type: 'number', min: 0, max: 4, step: 1, default: 1 })
  assert.ok(!fields.some(f => /place/i.test(f.path)), 'where the twist happens is a rule, not a control')
})

test('each rule is an item of kind rule, with no controls, worked out or enforced', () => {
  const rules = cards.items.filter(i => i.kind === 'rule')
  assert.equal(rules.length, Object.keys(cards.RULES).length)
  assert.deepEqual([...new Set(rules.map(r => r.group))], ['Worked out', 'Enforced'])
  assert.ok(rules.every(r => r.id.startsWith('rules/') && fieldsOf(r.controls).length === 0 && r.data.name === r.name && r.data.says === r.says))
  assert.deepEqual(rules.filter(r => r.group === 'Worked out').map(r => r.name), ['Fit the grid', 'Smooth bends', 'The tighter the bend, the more it leans', 'The lean leads', 'Where the twist happens', 'One camera, sized from the width', 'Tightest bend', 'A sphere is rings of tiles', 'A sphere turns under the camera'])
  assert.deepEqual(rules.filter(r => r.group === 'Enforced').map(r => r.name), ['Smoothness', 'Room to ease', 'Clearance', 'Loops close', 'Whole tiles', 'Smallest sphere'])
})

test('the spheres are sphere cards under Platforms, with controls for the tiles round, the view and two trials: flat tiles and a gap', () => {
  const spheres = cards.items.filter(i => i.kind === 'card' && i.group === 'Platforms' && i.id.startsWith('sphere/'))
  assert.deepEqual(spheres.map(i => i.id), ['sphere/sphere', 'sphere/small', 'sphere/large', 'sphere/too-small'])
  assert.deepEqual(spheres.map(i => i.name), ['Sphere', 'Small sphere', 'Large sphere', 'Refused: too small'])
  assert.ok(spheres.every(i => i.data.kind === 'sphere' && i.data.view === 'ride' && i.data.tiles === 'bent' && i.data.gap === 0))
  const [item] = spheres
  assert.deepEqual(fieldsOf(item.controls).map(({ says: _, ...field }) => field), [
    { path: 'around', title: 'Tiles round', type: 'number', min: 4, max: 120, step: 1, default: 40 },
    { path: 'view', title: 'View', type: 'select', options: ['ride', 'overview'], default: 'ride' },
    { path: 'tiles', title: 'Tiles', type: 'select', options: ['bent', 'flat'], default: 'bent' },
    { path: 'gap', title: 'Gap (m)', type: 'number', min: 0, max: 2, step: 0.1, default: 0 },
  ])
  // The control shows how small a sphere may be by the rules; the refused example's value is not allowed now.
  assert.deepEqual(limitsOf(item, item.controls.parse({})).around, { min: 8, max: 120, allowed: true })
  const refused = spheres.at(-1)
  assert.deepEqual(limitsOf(refused, refused.controls.parse({})).around, { min: 8, max: 120, allowed: false })
})

test('the rings are ring cards under Platforms, after the spheres, with controls for the tiles round, the view and the trials: bent tiles, a gap, the banking, the camera and the active state', () => {
  const platforms = cards.items.filter(i => i.kind === 'card' && i.group === 'Platforms')
  assert.deepEqual(platforms.map(i => i.id).filter(id => id.startsWith('ring/')), ['ring/ring', 'ring/large', 'ring/too-small'])
  const rings = platforms.filter(i => i.id.startsWith('ring/'))
  assert.ok(rings.every(i => i.data.kind === 'ring' && i.data.view === 'ride' && i.data.tiles === 'bent' && i.data.gap === 0.5 && i.data.back === 28 && i.data.height === 3.6 && i.data.aim === 5))
  assert.deepEqual(rings.map(i => i.data.bank), [16, 17, 45], 'the Ring leans the 16° picked for it; the others by the lean rule for their size, to the half degree')
  const [item] = rings
  assert.deepEqual(fieldsOf(item.controls).map(({ says: _, ...field }) => field), [
    { path: 'around', title: 'Tiles round', type: 'number', min: 4, max: 80, step: 1, default: 20 },
    { path: 'view', title: 'View', type: 'select', options: ['ride', 'overview', 'around'], default: 'ride' },
    { path: 'tiles', title: 'Tiles', type: 'select', options: ['bent', 'flat'], default: 'bent' },
    { path: 'gap', title: 'Gap (m)', type: 'number', min: 0, max: 2, step: 0.1, default: 0.5 },
    { path: 'bank', title: 'Banking (°)', type: 'number', min: 0, max: 45, step: 0.5, default: 16 },
    { path: 'back', title: 'Camera back (m)', type: 'number', min: 2, max: 60, step: 0.5, default: 28 },
    { path: 'height', title: 'Camera height (m)', type: 'number', min: 0.5, max: 30, step: 0.1, default: 3.6 },
    { path: 'aim', title: 'Camera aim (m)', type: 'number', min: 0, max: 15, step: 0.1, default: 5 },
    { path: 'active', title: 'Active state', type: 'select', options: ['on', 'off'], default: 'on' },
    { path: 'activeTile', title: 'Active tile', type: 'number', min: 0, max: 79, step: 1, default: 0 },
    { path: 'range', title: 'Range (tiles)', type: 'number', min: 0, max: 10, step: 1, default: 1 },
    { path: 'rise', title: 'Rise (m)', type: 'number', min: 0, max: 4, step: 0.1, default: 1.2 },
    { path: 'activeSwatch', title: 'Active swatch', type: 'select', options: ['tile-black', 'tile-white', 'tile-blue', 'tile-red', 'tile-green', 'tile-violet'], default: 'tile-blue' },
    { path: 'glow', title: 'Border glow', type: 'number', min: 0, max: 1, step: 0.05, default: 0.6 },
  ])
  assert.deepEqual(limitsOf(item, item.controls.parse({})).around, { min: 13, max: 80, allowed: true })
  const refused = rings.at(-1)
  assert.deepEqual(limitsOf(refused, refused.controls.parse({})).around, { min: 13, max: 80, allowed: false })
})
