import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FUNCTIONS, declaration } from '../src/declaration.ts'

test('the declaration lists the five functions, with their arguments as JSON Schema, and no events yet', () => {
  const d = declaration()
  assert.equal(d.garden, 'brgv')
  assert.deepEqual(d.events, [])
  assert.deepEqual(d.functions.map(f => f.command.join(' ')), ['item list', 'item show', 'item choices', 'demo write', 'check'])
  for (const f of d.functions) {
    assert.match(f.name, /^[a-zA-Z0-9_-]{1,64}$/, `${f.name} is a name every model provider takes`)
    assert.equal(f.name, f.command.join('_'))
    assert.equal(f.arguments.type, 'object')
    assert.equal(f.arguments.additionalProperties, false, `${f.name} refuses arguments it does not know`)
    assert.deepEqual(f.arguments.properties.package.enum, ['thread'])
    assert.equal(f.safeToRepeat, true)
    assert.equal(f.level, 'allowed')
    for (const key of ['memoryMb', 'diskMb', 'seconds']) assert.ok(f.needs[key] >= 0, `${f.name}: ${key}`)
    assert.equal(f.needs.checkout, true)
    assert.ok(f.description.length > 40)
  }
})

test('the declaration reads nothing from the checkout: the same code gives the same declaration', () => {
  assert.deepEqual(declaration(), declaration())
  assert.equal(JSON.stringify(declaration()).includes('toggle"'), false, 'no component names: those are checked when a function is called')
})

test('a function writes only the files it says it writes', () => {
  const writes = Object.fromEntries(FUNCTIONS.map(f => [f.name, f.writes]))
  assert.deepEqual(writes, {
    item_list: [],
    item_show: [],
    item_choices: ['packages/thread/src/components.ts'],
    demo_write: ['packages/thread/src/demos/<component>.tsx', 'packages/thread/src/demos/index.ts', 'packages/thread/src/docs.json'],
    check: [],
  })
})

test("check runs thread's tests and typecheck as thread's own scripts do", () => {
  const thread = JSON.parse(readFileSync(new URL('../../thread/package.json', import.meta.url), 'utf8'))
  assert.equal(thread.scripts.test, 'node --test test/*.test.mjs')
  assert.equal(thread.scripts.typecheck, 'tsc --noEmit')
})
