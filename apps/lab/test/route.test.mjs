// The lab's addresses: what each hash opens.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hashOf, routeOf } from '../src/route.ts'

test('each page has its address, and back', () => {
  for (const route of [{ page: 'gallery' }, { page: 'new' }, { page: 'world', world: 'dunes', step: 'brief' }, { page: 'world', world: 'dunes', step: 'terrain', element: 1 }]) {
    assert.deepEqual(routeOf(hashOf(route)), route)
  }
})

test('an address the lab does not know opens the Gallery, and a broken one does not crash it', () => {
  assert.deepEqual(routeOf('#/nowhere'), { page: 'gallery' })
  assert.deepEqual(routeOf('#/world/a%zz'), { page: 'world', world: 'a%zz' })
})
