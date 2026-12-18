// The lab's addresses: what each hash opens.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { hashOf, routeOf } from '../src/route.ts'

test('each page has its address, and back', () => {
  for (const route of [{ page: 'gallery' }, { page: 'elements' }, { page: 'element', element: 'tile' }, { page: 'new' }, { page: 'world', world: 'dunes', step: 'brief' }, { page: 'world', world: 'dunes', step: 'terrain', element: 1 }]) {
    assert.deepEqual(routeOf(hashOf(route)), route)
  }
})

test('an address the lab does not know opens the Gallery, and a broken one does not crash it', () => {
  assert.deepEqual(routeOf('#/nowhere'), { page: 'gallery' })
  assert.deepEqual(routeOf('#/world/a%zz'), { page: 'world', world: 'a%zz' })
})

test('inside the control center, the same pages follow its base for the lab, and back', () => {
  const base = '#/world-lab/'
  assert.equal(hashOf({ page: 'gallery' }, base), '#/world-lab/')
  assert.equal(hashOf({ page: 'world', world: 'dunes', step: 'terrain', element: 0 }, base), '#/world-lab/world/dunes/terrain/0')
  for (const route of [{ page: 'gallery' }, { page: 'elements' }, { page: 'element', element: 'tile' }, { page: 'new' }, { page: 'world', world: 'dunes', step: 'brief' }, { page: 'world', world: 'dunes', step: 'terrain', element: 1 }]) {
    assert.deepEqual(routeOf(hashOf(route, base), base), route)
  }
  assert.equal(hashOf({ page: 'element', element: 'tile' }, base), '#/world-lab/elements/tile')
  assert.deepEqual(routeOf('#/world-lab', base), { page: 'gallery' })
  assert.deepEqual(routeOf('#/', base), { page: 'gallery' })
})

test("a world's plan has its own address, on the world's page", () => {
  assert.equal(hashOf({ page: 'world', world: 'avenue', plan: true }), '#/world/avenue/plan')
  assert.equal(hashOf({ page: 'world', world: 'avenue', plan: true }, '#/world-lab/'), '#/world-lab/world/avenue/plan')
  assert.deepEqual(routeOf('#/world/avenue/plan'), { page: 'world', world: 'avenue', plan: true })
  assert.deepEqual(routeOf('#/world-lab/world/avenue/plan', '#/world-lab/'), { page: 'world', world: 'avenue', plan: true })
  assert.deepEqual(routeOf('#/world/plan'), { page: 'world', world: 'plan' }, 'a world may be called plan')
})

test('the gallery of elements and an element each have an address', () => {
  assert.equal(hashOf({ page: 'elements' }), '#/elements')
  assert.equal(hashOf({ page: 'element', element: 'tile' }), '#/elements/tile')
  assert.deepEqual(routeOf('#/elements/'), { page: 'elements' })
  assert.deepEqual(routeOf('#/elements/tile'), { page: 'element', element: 'tile' })
})
