import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fieldsOf, problems, stepControls } from '@brgv/item'
import { sandHeight, sandUnder, SAND_CLEAR } from '@brgv/loom'
import * as cards from '../src/index.ts'

const item = cards.items.find(i => i.id === 'terrain/blob')

test('the terrain is a card under Terrain, with a step and controls for each step', () => {
  assert.equal(item.group, 'Terrain')
  assert.equal(item.data, cards.TERRAIN_BLOB)
  const fields = fieldsOf(item.controls)
  assert.deepEqual(fields.map(f => f.path), ['step', 'around', 'blob.seed', 'blob.lobes', 'blob.depth', 'crest.rise', 'crest.waves', 'crest.seed', 'tiles.bank', 'tiles.gap', 'dunes.height', 'dunes.length', 'dunes.wander', 'dunes.surface', 'station', ...['1', '2', '3', '4', '5'].flatMap(n => ['turn', 'away', 'height', 'aim'].map(part => `shots.${n}.${part}`)), 'camera'])
  assert.deepEqual(fields[0].options, ['outline', 'path', 'land', 'shots', 'ride'])
  assert.equal(fields[0].default, 'outline')
})

test('the terrain is made in five steps, in order, each control but the step in exactly one of them', () => {
  assert.equal(item.steps, cards.TERRAIN_STEPPED)
  assert.deepEqual(item.steps.steps.map(s => s.value), [...cards.TERRAIN_STEPS])
  assert.deepEqual(item.steps.steps.map(s => s.controls.length), [4, 3, 6, 0, 1])
  const shots = item.steps.steps[3]
  assert.equal(shots.pick.control, 'station')
  assert.deepEqual(stepControls(shots, { station: '3' }), ['station', 'shots.3.turn', 'shots.3.away', 'shots.3.height', 'shots.3.aim'])
  assert.deepEqual(problems({ name: 'p', says: 'P.', icon: 'box', levels: [], sections: { card: { says: 'The terrain.', groups: { Terrain: 'The terrain.' } } }, items: [item] }), [])
  const broken = { ...item, steps: { ...item.steps, steps: item.steps.steps.map((s, i) => (i === 2 ? { ...s, controls: [...s.controls, 'around'] } : s)) } }
  assert.deepEqual(problems({ name: 'p', says: 'P.', icon: 'box', levels: [], sections: { card: { says: 'The terrain.', groups: { Terrain: 'The terrain.' } } }, items: [broken] }), ['Item "terrain/blob": the control "around" must belong to exactly one step.'])
})

test('the first terrain is a whole number of tiles round, bends no tighter than the world allows, and its tiles lean into its bends', () => {
  const built = cards.buildTerrain(cards.TERRAIN_BLOB)
  assert.equal(built.path.length, 400)
  assert.equal(built.surface.length, 400)
  assert.deepEqual(built.problems, [])
  assert.ok(built.tightest >= built.allowed)
  const banks = Array.from({ length: 400 }, (_, s) => built.surface.bankAt(s))
  assert.ok(Math.max(...banks.map(Math.abs)) <= cards.MAX_LEAN_RULE + 1e-9)
  for (const s of [0, 77, 213]) assert.equal(Math.sign(built.surface.bankAt(s)), Math.sign(built.path.turnAt(s)))
  assert.equal(built.skin.gap, 0.5)
})

test('a blob pushed too far is drawn all the same, and says where it bends too tight', () => {
  const built = cards.buildTerrain({ ...cards.TERRAIN_BLOB, blob: { seed: 1, lobes: 6, depth: 0.5 } })
  assert.equal(built.problems.length, 1)
  assert.match(built.problems[0], /bends as tight as [\d.]+ m in \d+ places?; a path one tile wide bends no tighter than \d+ m/)
  assert.ok(built.tight.length > 0)
})

test('the sand\'s first crest runs under the path: set under the tiles it is under all of them and within 2 m of the path all the way round', () => {
  const built = cards.buildTerrain(cards.TERRAIN_BLOB)
  const field = built.field()
  assert.equal(field, built.field())
  assert.ok(built.sand.range / 2 * 0.6 >= built.reach + built.sand.dunes.length - 5)
  const frames = Array.from({ length: 100 }, (_, i) => built.surface.frameAt(i * 4))
  const under = frames.flatMap(f => [-5, 0, 5].map(across => ({ x: f.at.x + f.left.x * across - f.up.x * 0.2, y: f.at.y + f.left.y * across - f.up.y * 0.2, z: f.at.z + f.left.z * across - f.up.z * 0.2 })))
  const z = sandUnder(built.sand, under, { x: 0, y: 0 }, field)
  const gaps = under.map(p => p.z - (z + sandHeight(built.sand, p.x, p.y, field)))
  assert.ok(Math.abs(Math.min(...gaps) - SAND_CLEAR) < 1e-9)
  const below = frames.map(f => f.at.z - (z + sandHeight(built.sand, f.at.x, f.at.y, field)))
  assert.ok(Math.max(...below) < 2, `the crest is at most ${Math.max(...below).toFixed(2)} m under the path`)
})

test('the home terrain is saved by name, has its own card, and is the first terrain but for its crest', () => {
  const home = cards.items.find(i => i.id === 'terrain/home')
  assert.equal(home.data, cards.TERRAINS.home)
  assert.deepEqual({ ...home.data, step: 'outline', crest: cards.TERRAINS.blob.crest, shots: cards.TERRAINS.blob.shots }, cards.TERRAINS.blob)
  assert.deepEqual(home.data.crest, { rise: 22, waves: 3, seed: 36 })
})
