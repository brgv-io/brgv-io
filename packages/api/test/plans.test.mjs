import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FLOOR_MOST, Plan, PlanDraft, planProblems } from '../src/plans.ts'
import { PLAN, PLAN_DRAFT } from './samples.mjs'

test('a plan is the floor in tiles, the elements with their sizes, where each stands, what he said and what was assumed', () => {
  assert.deepEqual(PlanDraft.parse(PLAN_DRAFT), PLAN_DRAFT)
  assert.deepEqual(Plan.parse(PLAN), PLAN)
  assert.deepEqual(planProblems(PLAN_DRAFT), [])
  assert.equal(PlanDraft.safeParse({ ...PLAN_DRAFT, floor: { x: FLOOR_MOST, y: 1 } }).success, true)
  assert.equal(PlanDraft.safeParse({ ...PLAN_DRAFT, floor: { x: FLOOR_MOST + 1, y: 1 } }).success, false, 'a floor has a most')
  assert.equal(PlanDraft.safeParse({ ...PLAN_DRAFT, elements: [{ ...PLAN_DRAFT.elements[0], size: { x: 1, y: 1, steps: 0.5 } }] }).success, false, 'a height is whole steps of 0.2 m (W-037)')
  assert.equal(PlanDraft.safeParse({ ...PLAN_DRAFT, elements: [{ ...PLAN_DRAFT.elements[0], size: { x: 1.5, y: 1, steps: 1 } }] }).success, false, 'a footprint is whole tiles')
  assert.deepEqual(planProblems({ ...PLAN_DRAFT, elements: [], places: [] }), [], 'a plan may be the floor alone')
})

test('a plan is refused beyond its shape: an id twice, a place with no element, an element past the floor\'s edge', () => {
  const [path, tree] = PLAN_DRAFT.elements
  assert.deepEqual(planProblems({ ...PLAN_DRAFT, elements: [path, tree, { ...tree, name: 'Oak' }] }), ["Two of the plan's elements have the id tree: each has its own."])
  assert.deepEqual(planProblems({ ...PLAN_DRAFT, places: [{ element: 'bench', x: 0, y: 0 }] }), ['Place 0 names the element bench, which the plan does not list: its elements are path, tree.'])
  assert.deepEqual(planProblems({ ...PLAN_DRAFT, elements: [], places: [{ element: 'tree', x: 0, y: 0 }] }), ['Place 0 names the element tree, which the plan does not list: its elements are none.'])
  assert.deepEqual(planProblems({ ...PLAN_DRAFT, places: [{ element: 'path', x: 1, y: 2 }, { element: 'tree', x: 9, y: 5 }, { element: 'tree', x: 9, y: 6 }] }), [
    "Place 0 stands Path past the floor's edge: at 1, 2 it reaches 11, 4, and the floor is 10 by 6 tiles.",
    "Place 2 stands Tree past the floor's edge: at 9, 6 it reaches 10, 7, and the floor is 10 by 6 tiles.",
  ])
})
