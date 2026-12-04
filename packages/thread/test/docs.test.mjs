import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { json, makeDocs } from '../scripts/docs.mjs'
import { docs, items } from '../src/index.ts'
import { PLAYGROUNDS } from '../src/demos/index.ts'

const { docs: made, missing } = makeDocs()

test('docs.json is exactly what the code makes (run `pnpm --filter @brgv/thread docs` after changing a component or demo)', () => {
  assert.equal(readFileSync(new URL('../src/docs.json', import.meta.url), 'utf8'), json(made))
})

test('every prop thread adds has a line in notes.ts', () => {
  assert.deepEqual(missing, [])
})

test('every component has docs with a part and an example, and every doc belongs to a component', async () => {
  const loaded = await docs()
  const components = items.filter(item => item.kind === 'component').map(item => item.id)
  assert.deepEqual(Object.keys(loaded).sort(), components.sort())
  for (const id of components) {
    assert.ok(loaded[id].parts.length > 0, `${id} has no parts`)
    assert.ok(loaded[id].examples.length > 0, `${id} has no examples`)
  }
})

test('a variant lists its values in the order the component writes them, with its default', () => {
  const button = made['component/button'].parts[0]
  const variant = button.props.find(p => p.name === 'variant')
  assert.deepEqual(variant.values, ['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'])
  assert.equal(variant.default, 'default')
  assert.equal(button.renders, '<button>')
  assert.ok(made['component/button'].tokens.includes('--control-height'))
})

test('a demo with a Playground is in PLAYGROUNDS, and its props are its part\'s props with a list of values or yes and no', () => {
  const withPlayground = Object.entries(made).filter(([, doc]) => doc.playground).map(([id]) => id.replace('component/', ''))
  assert.deepEqual(withPlayground.sort(), Object.keys(PLAYGROUNDS).sort())
  for (const name of withPlayground) {
    const { part, props } = made[`component/${name}`].playground
    const api = made[`component/${name}`].parts.find(p => p.name === part)
    for (const prop of props) {
      const found = api.props.find(p => p.name === prop)
      assert.ok(found && (found.values || found.type === 'boolean'), `${name}: ${part}.${prop} cannot be set from a control`)
    }
  }
})
