import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CALLER_HEADER, OWNER, callerOf, callerProblems, functionNamed, parseArgs } from '../src/index.ts'
import { SAMPLES } from './samples.mjs'

test('a caller names itself with a label: Bhargav is the owner, and every other name is an agent', () => {
  assert.equal(OWNER, 'Bhargav')
  assert.equal(CALLER_HEADER, 'x-brgv-caller')
  assert.equal(callerOf('Bhargav'), 'owner')
  assert.equal(callerOf(' Bhargav '), 'owner')
  for (const label of ['Claude Code', 'Kino', 'bhargav', 'Bhargav 2']) assert.equal(callerOf(label), 'agent', label)
})

test('the owner may call everything, an agent only what is an agent\'s, and a call with no name is refused', () => {
  const [brief, save] = [functionNamed('worlds_brief'), functionNamed('rounds_save')]
  assert.deepEqual(callerProblems(brief, 'Bhargav'), [])
  assert.deepEqual(callerProblems(save, 'Claude Code'), [])
  assert.deepEqual(callerProblems(brief, 'Claude Code'), ['Claude Code may not call worlds_brief: only Bhargav does that, in the lab.'])
  assert.deepEqual(callerProblems(functionNamed('versions_make'), 'Kino'), ['Kino may not call versions_make: only Bhargav does that, in the lab.'])
  for (const label of [undefined, '', '   ', 7, 'x'.repeat(65)]) assert.deepEqual(callerProblems(save, label), ['Every call says who is calling: give your name in the x-brgv-caller header.'], String(label))
})

test('arguments that do not fit are refused in plain sentences, as brgv refuses its own', () => {
  const save = functionNamed('rounds_save')
  const { args } = SAMPLES.rounds_save
  assert.deepEqual(parseArgs(save, args), { ok: true, args })
  assert.deepEqual(parseArgs(save, { ...args, id: 'first', step: 'camera', name: '', record: undefined, colour: 'blue' }), {
    ok: false,
    problems: [
      'The argument "id" must be a UUID.',
      'The argument "name" must not be empty.',
      'The argument "step" must be terrain.',
      'The argument "record" is missing.',
      'rounds_save takes no argument "colour".',
    ],
  })
  assert.deepEqual(parseArgs(functionNamed('worlds_create'), { name: '?!', description: '' }), { ok: false, problems: ['The argument "name" must hold a letter or a digit, to make the world\'s id from.'] })
  assert.deepEqual(parseArgs(functionNamed('world_still'), { source: { kind: 'draft' }, view: { kind: 'top' } }), { ok: false, problems: ['The argument "source.kind" must be a saved round ({ kind: "round", world, round }) or a bare record ({ kind: "record", record }).'] })
  assert.deepEqual(parseArgs(functionNamed('worlds_show'), null), { ok: false, problems: ["worlds_show's arguments must be an object."] })
  assert.deepEqual(parseArgs(functionNamed('worlds_show'), undefined), { ok: false, problems: ['The argument "world" is missing.'] }, 'a call with no body gives no arguments')
  assert.deepEqual(parseArgs(functionNamed('worlds_list'), undefined), { ok: true, args: {} })
})
