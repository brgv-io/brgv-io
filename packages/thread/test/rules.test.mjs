import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { RULES, items } from '../src/index.ts'

// The rules every component keeps (`src/rules.ts`) are shipped as items, so a viewer draws them like any other item.
// Each must be kept by a test that exists, read only tokens that exist, and have a demo.
const repo = new URL('../../../', import.meta.url)
const tokens = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8')
const demos = readFileSync(new URL('../src/demos/index.ts', import.meta.url), 'utf8')

test('each rule is an item a viewer can draw', () => {
  for (const key of Object.keys(RULES)) {
    const item = items.find(i => i.id === `rule/${key}`)
    assert.ok(item, key)
    assert.equal(item.kind, 'rule')
    assert.equal(item.data.demo, key)
  }
})

test('each rule is guarded by a test that exists, reads real tokens, and has a demo', () => {
  for (const [key, rule] of Object.entries(RULES)) {
    assert.ok(existsSync(new URL(rule.guard, repo)), `${key}: ${rule.guard}`)
    for (const token of rule.tokens) assert.match(tokens, new RegExp(`${token}:`), `${key}: ${token}`)
    assert.ok(demos.includes(`'${key}': lazy(() => import('./rules/${key}.tsx'))`) || demos.includes(`${key}: lazy(() => import('./rules/${key}.tsx'))`), `${key}: demo`)
    assert.ok(existsSync(new URL(`../src/demos/rules/${key}.tsx`, import.meta.url)), `${key}: demo file`)
  }
})

test('the README points to the rules rather than repeating them', () => {
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8')
  for (const rule of Object.values(RULES)) {
    assert.ok(readme.includes(rule.name), rule.name)
    assert.ok(!readme.includes(rule.why.slice(0, 60)), `${rule.name}: its why is written twice`)
  }
})
