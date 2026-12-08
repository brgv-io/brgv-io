import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as thread from '../../thread/src/index.ts'
import { itemList, itemShow } from '../src/read.ts'
import { choicesNow } from '../src/commands/choices.ts'
import { COMPONENTS } from '../../thread/src/components.ts'
import { choiceText } from '../src/text.ts'

const docs = await thread.docs()

test("item list gives every item of the package, each with the names of its choices", () => {
  const { ok, package: name, items } = itemList(thread)
  assert.deepEqual([ok, name, items.length], [true, '@brgv/thread', thread.items.length])
  assert.deepEqual(items.find(i => i.id === 'component/progress'), { id: 'component/progress', name: 'Progress', kind: 'component', group: 'Feedback', choices: ['value'] })
  assert.deepEqual(items.find(i => i.id === 'colour/background').choices, [])
})

test('item list gives the package\'s sections in the order its items come, each with what it holds and its groups', () => {
  const { says, sections } = itemList(thread)
  assert.equal(says, thread.says)
  assert.deepEqual(sections.map(s => s.kind), ['colour', 'type', 'motion', 'component', 'rule'])
  assert.equal(sections.reduce((n, s) => n + s.count, 0), thread.items.length)
  const component = sections.find(s => s.kind === 'component')
  assert.equal(component.says, thread.sections.component.says)
  assert.deepEqual(component.groups.find(g => g.name === 'Motion'), { name: 'Motion', says: thread.sections.component.groups.Motion, count: 2 })
  assert.ok(sections.every(s => s.says && s.groups.every(g => g.says)))
})

test('item show gives an item, its choices in the form item choices takes, its docs and its demo', () => {
  const progress = itemShow(thread, docs, 'component/progress', { file: 'x.tsx', code: 'code' })
  assert.deepEqual(progress.choices, { value: { title: 'Value (%)', says: 'How much of the task is done, from empty to full.', value: 60, min: 0, max: 100, step: 5 } })
  assert.equal(progress.docs, docs['component/progress'])
  assert.deepEqual(progress.demo, { file: 'x.tsx', code: 'code' })
  const toggle = itemShow(thread, docs, 'component/toggle')
  assert.deepEqual(itemShow(thread, docs, 'colour/background').choices, {})
  assert.deepEqual(toggle.docs.parts[0].props.find(p => p.name === 'variant').values, ['default', 'outline'])
  for (const [name, entry] of Object.entries(COMPONENTS)) {
    assert.deepEqual(itemShow(thread, docs, `component/${name}`).choices, choicesNow(entry), `${name}: what item show gives is what item choices takes to change nothing`)
  }
  assert.deepEqual(itemShow(thread, docs, 'component/nope'), { ok: false, problems: ['@brgv/thread has no item "component/nope": brgv item list thread lists them.'] })
})

test("a pick says which option it starts at in words that can't be read as an option's name", () => {
  const pick = { title: 'Variant', says: 'How it looks.', options: ['default', 'outline'] }
  assert.equal(choiceText(pick), 'pick "Variant": default, outline (the first is the default)')
  assert.equal(choiceText({ ...pick, default: 'outline' }), 'pick "Variant": default, outline (the default is "outline")')
})
