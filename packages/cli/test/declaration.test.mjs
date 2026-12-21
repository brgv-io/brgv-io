import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CHECKED, CHECKS, FUNCTIONS, checksFor, declaration } from '../src/declaration.ts'
import { packagesOf } from '../src/roles.ts'
import { functionNamed } from '@brgv/api'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))

test('the declaration lists its functions, with their arguments as JSON Schema, and no events yet', () => {
  const d = declaration()
  assert.equal(d.garden, 'brgv')
  assert.deepEqual(d.events, [])
  assert.deepEqual(d.functions.map(f => f.command.join(' ')), ['item list', 'item show', 'item choices', 'demo write', 'check', 'world create', 'world open', 'world set', 'world still', 'world round save', 'world ship', 'element register', 'element push', 'element still', 'element show', 'world plan register', 'world plan show'])
  for (const f of d.functions) {
    assert.match(f.name, /^[a-zA-Z0-9_-]{1,64}$/, `${f.name} is a name every model provider takes`)
    assert.equal(f.name, f.command.join('_'))
    assert.equal(f.arguments.type, 'object')
    assert.equal(f.arguments.additionalProperties, false, `${f.name} refuses arguments it does not know`)
    if (f.name === 'world_create') assert.deepEqual(Object.keys(f.arguments.properties), ['name', 'description'], 'a world is made from its name and description, as in the lab')
    else if (f.command[0] === 'world') assert.equal(f.arguments.properties.world.pattern, '^[a-z0-9]+(-[a-z0-9]+)*$', `${f.name} takes a world by its id`)
    else if (f.command[0] === 'element') assert.deepEqual(Object.keys(f.arguments.properties), f.name === 'element_register' ? ['name', 'says'] : f.name === 'element_still' ? ['element', 'values', 'look', 'saved'] : ['element'], `${f.name} takes an element by its name and line, then by its id`)
    else assert.deepEqual(f.arguments.properties.package.enum, f.name === 'check' ? ['thread', 'world', 'web', 'me', 'lab', 'control-center', 'server'] : ['thread'])
    assert.equal(f.safeToRepeat, true)
    // Shipping opens a pull request on the public repository, so an agent proposes it and Bhargav approves (D-013).
    assert.equal(f.level, f.name === 'world_ship' ? 'ask first' : 'allowed', f.name)
    for (const key of ['memoryMb', 'diskMb', 'seconds']) assert.ok(f.needs[key] >= 0, `${f.name}: ${key}`)
    assert.equal(f.needs.checkout, true)
    assert.ok(f.description.length > 40)
  }
})

test('check takes thread, world or an app, and which lines the design rules read: those the branch changes, unless all', () => {
  const check = declaration().functions.find(f => f.name === 'check')
  assert.deepEqual(check.arguments.required, ['package'])
  assert.deepEqual(check.arguments.properties.lines.enum, ['changed', 'all'])
  const f = FUNCTIONS.find(each => each.name === 'check')
  assert.deepEqual(Object.keys(f.flags), ['--all-lines'])
  assert.deepEqual(CHECKS.map(c => c.name), ['roles', 'design', 'docs', 'contract', 'props', 'demos', 'tests', 'typecheck', 'shipped', 'pictures'])
  assert.deepEqual(checksFor('web').map(c => c.name), ['roles', 'design'])
  assert.deepEqual(checksFor('thread').map(c => c.name), ['roles', 'design', 'docs', 'contract', 'props', 'demos', 'tests', 'typecheck'])
  assert.deepEqual(checksFor('world').map(c => c.name), ['roles', 'shipped', 'pictures'], 'world keeps no UI code of its own for the design rules to read')
})

test('check checks thread, the shipped worlds, and every app the workspace has, by the role each package declares', () => {
  const apps = packagesOf(ROOT).filter(p => p.declared === 'app').map(p => basename(p.path))
  assert.deepEqual([...CHECKED].sort(), ['thread', 'world', ...apps].sort())
})

test('the declaration reads nothing from the checkout: the same code gives the same declaration', () => {
  assert.deepEqual(declaration(), declaration())
  assert.equal(JSON.stringify(declaration()).includes('toggle"'), false, 'no component names: those are checked when a function is called')
})

test('a function writes only the files it says it writes, and says which functions of the server it calls', () => {
  const writes = Object.fromEntries(FUNCTIONS.map(f => [f.name, f.writes]))
  assert.deepEqual(writes, {
    item_list: [],
    item_show: [],
    item_choices: ['packages/thread/src/components.ts'],
    demo_write: ['packages/thread/src/demos/<component>.tsx', 'packages/thread/src/demos/index.ts', 'packages/thread/src/docs.json'],
    check: [],
    world_create: [],
    world_open: ['.brgv/worlds/<world>.json'],
    world_set: ['.brgv/worlds/<world>.json'],
    world_still: ['.brgv/stills/<world>-<view>-<picture>.png'],
    world_round_save: ['.brgv/worlds/<world>.json', '.brgv/stills/<world>-top-<picture>.png'],
    world_ship: ['packages/world/shipped/<world>/v<N>.json', 'packages/world/shipped/<world>/v<N>.png'],
    element_register: ['.brgv/elements/<id>.ts'],
    element_push: [],
    element_still: ['.brgv/stills/element-<element>-build-<build>-<picture>.png'],
    element_show: [],
    world_plan_register: [],
    world_plan_show: [],
  })
  const calls = Object.fromEntries(declaration().functions.map(f => [f.name, f.calls]))
  assert.deepEqual(calls, {
    item_list: [], item_show: [], item_choices: [], demo_write: [], check: [],
    world_create: ['worlds_create'],
    world_open: ['rounds_list', 'rounds_show'],
    world_set: [],
    world_still: ['world_still'],
    world_round_save: ['rounds_save', 'world_still'],
    world_ship: ['versions_list', 'worlds_show', 'rounds_show', 'world_still', 'versions_shipping'],
    element_register: ['elements_register'],
    element_push: ['elements_push'],
    element_still: ['elements_still'],
    element_show: ['elements_show', 'elements_made'],
    world_plan_register: ['plans_show', 'plans_register', 'elements_made'],
    world_plan_show: ['plans_show', 'elements_made'],
  })
  for (const name of Object.values(calls).flat()) assert.ok(functionNamed(name)?.callers.includes('agent'), `${name} is on the server's menu, and an agent may call it (W-031)`)
})

test("check runs thread's tests and typecheck as thread's own scripts do", () => {
  const thread = JSON.parse(readFileSync(new URL('../../thread/package.json', import.meta.url), 'utf8'))
  assert.equal(thread.scripts.test, 'node --test test/*.test.mjs')
  assert.equal(thread.scripts.typecheck, 'tsc --noEmit')
})
