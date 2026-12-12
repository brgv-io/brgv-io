// The lab's one client: what it sends, and that it uses only answers in the menu's shape.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { list, show } from '@brgv/api/worlds'
import { clientOf, http, isUnreachable, PICTURE_WAIT } from '../src/server/client.ts'

const answering = answer => ({ sent: [], async send(f, args) { this.sent.push([f.name, args]); return typeof answer === 'function' ? answer(f, args) : answer } })

test('an answer in the menu’s shape is used as it came', async () => {
  const transport = answering({ ok: true, worlds: [] })
  const answer = await clientOf(transport)(list, {})
  assert.deepEqual(answer, { ok: true, worlds: [] })
  assert.equal(transport.sent.length, 1)
})

test('a refusal is used as it came, in its own sentences', async () => {
  const answer = await clientOf(answering({ ok: false, problems: ['There is no world with the id "dunes".'] }))(show, { world: 'dunes' })
  assert.deepEqual(answer, { ok: false, problems: ['There is no world with the id "dunes".'] })
  assert.equal(isUnreachable(answer), false)
})

test('arguments out of the menu’s shape never leave', async () => {
  const transport = answering({ ok: true, worlds: [] })
  const answer = await clientOf(transport)(show, { world: 7 })
  assert.equal(answer.ok, false)
  assert.ok(answer.problems.length > 0)
  assert.equal(transport.sent.length, 0)
})

test('an answer out of the menu’s shape is not used', async () => {
  const answer = await clientOf(answering({ ok: true, worlds: 'all of them' }))(list, {})
  assert.equal(answer.ok, false)
  assert.match(answer.problems[0], /not in the shape the menu says/)
})

test('a server that can’t be reached is told apart from one that says no', async () => {
  const answer = await clientOf({ send: () => Promise.reject(new TypeError('Load failed')) })(list, {})
  assert.equal(answer.ok, false)
  assert.equal(isUnreachable(answer), true)
})

test('a call waits 30 s for its answer, and one that carries a picture waits 5 minutes', async t => {
  const waits = []
  t.mock.method(AbortSignal, 'timeout', ms => (waits.push(ms), new AbortController().signal))
  t.mock.method(globalThis, 'fetch', async () => ({ json: async () => ({ ok: true, worlds: [] }) }))
  const call = clientOf(http('http://stand-in.test'))
  await call(list, {})
  await call(list, {}, PICTURE_WAIT)
  assert.deepEqual(waits, [30_000, 5 * 60_000])
})
