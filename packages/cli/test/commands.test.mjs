// The commands that write, run as the gate runs them, on a copy of thread. Also the read commands, from the bin.
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { brgv, copyOfThread, toggleAsBefore } from './copy.mjs'

let copy
before(() => {
  copy = copyOfThread()
  toggleAsBefore(copy)
})
after(() => copy.remove())

const read = file => readFileSync(join(copy.thread, file), 'utf8')
const variant = { title: 'Variant', says: 'How it looks: plain, or with a border.', options: ['default', 'outline'] }
const size = { title: 'Size', says: 'Default for words; icon for a square that holds only an icon.', options: ['default', 'icon'] }
const choicesCall = choices => ['item', 'choices', '--json', JSON.stringify({ package: 'thread', component: 'toggle', choices })]

const PLAYED = () => `${LIVE}\n/** One Toggle, its props set from the viewer's controls. */\nexport function Playground(props: object) {\n  return <Toggle aria-label="Bold" {...props} />\n}\n`
const playgroundLine = () => PLAYED().split('\n').findIndex(line => line.startsWith('export function Playground')) + 1
const LIVE = `import { BoldIcon } from 'lucide-react'
import { Toggle } from '@brgv/thread/ui/toggle'
import type { ChoicesOf } from '../components.ts'
import { Row, Specimen } from './specimen.tsx'

export default function ToggleDemo({ variant, size }: ChoicesOf<'toggle'>) {
  return (
    <Specimen>
      <Row label="Off, on">
        <Toggle variant={variant} size={size} aria-label="Bold">
          <BoldIcon />
        </Toggle>
        <Toggle variant={variant} size={size} defaultPressed aria-label="Bold">
          <BoldIcon />
        </Toggle>
      </Row>
    </Specimen>
  )
}

`

test('item list and item show answer from the checkout', () => {
  const list = brgv(copy.root, ['item', 'list', 'thread', '--json'])
  assert.equal(list.code, 0)
  assert.ok(list.answer.items.some(i => i.id === 'component/toggle'))
  const show = brgv(copy.root, ['item', 'show', 'thread', 'component/toggle', '--json'])
  assert.equal(show.code, 0)
  assert.equal(show.answer.demo.file, 'packages/thread/src/demos/toggle.tsx')
  assert.equal(show.answer.demo.code, read('src/demos/toggle.tsx'))
})

test('item choices refuses a choice that is not a real prop, and writes nothing', () => {
  const before = read('src/components.ts')
  const refused = brgv(copy.root, choicesCall({ colour: variant }))
  assert.equal(refused.code, 1)
  assert.match(refused.answer.problems[0], /^Toggle has no prop "colour"/)
  assert.equal(brgv(copy.root, ['item', 'choices', '--json', JSON.stringify({ package: 'thread', component: 'nope', choices: {} })]).answer.problems[0], 'thread has no component "nope": brgv item list thread lists them, as component/<name>.')
  assert.equal(read('src/components.ts'), before)
})

test("item choices writes Toggle's line, and the same choices again change nothing", () => {
  const before = read('src/components.ts')
  const first = brgv(copy.root, choicesCall({ variant, size }))
  assert.equal(first.code, 0, JSON.stringify(first.answer))
  assert.equal(first.answer.changed, true)
  assert.equal(first.answer.next, 'Its demo does not follow the choices yet: give it variant and size as props and leave out its Playground (the choices replace it) with brgv demo write thread toggle.')
  const after = read('src/components.ts')
  assert.ok(after.includes(`  ${first.answer.wrote},\n`))
  assert.equal(after.split('\n').filter((line, i) => line !== before.split('\n')[i]).length, 1, 'one line changed')
  const again = brgv(copy.root, choicesCall({ variant, size }))
  assert.deepEqual([again.code, again.answer.changed, again.answer.wrote], [0, false, first.answer.wrote])
  assert.equal(read('src/components.ts'), after)
  assert.deepEqual(readdirSync(join(copy.thread, 'src')).filter(f => f.includes('brgv')), [], 'no file left behind')
})

test("item choices says when a value it writes no longer follows what it was worked out from, in JSON and in words", () => {
  const before = read('src/components.ts')
  const shown = brgv(copy.root, ['item', 'show', '--json', JSON.stringify({ package: 'thread', id: 'component/trail' })]).answer
  const choices = { ...shown.choices, settle: { ...shown.choices.settle, value: 1200 } }
  const sentence = "The settle choice's value was time('settle'); it is now the number 1200, so a change to time('settle') no longer reaches it."
  try {
    const json = brgv(copy.root, ['item', 'choices', '--json', JSON.stringify({ package: 'thread', component: 'trail', choices })])
    assert.equal(json.code, 0, JSON.stringify(json.answer))
    assert.deepEqual(json.answer.warnings, [sentence])
    assert.match(read('src/components.ts'), /settle: range\('Merged by \(ms\)', 'How long after it stops its last echo has merged into it\.', 1200, 200, 3000, 10\)/)
    writeFileSync(join(copy.thread, 'src/components.ts'), before)
    const words = brgv(copy.root, ['item', 'choices', 'thread', 'trail'], JSON.stringify(choices))
    assert.equal(words.code, 0, words.answer)
    assert.ok(words.answer.includes(`\n! ${sentence}\n`), words.answer)
    writeFileSync(join(copy.thread, 'src/components.ts'), before)
    const kept = brgv(copy.root, ['item', 'choices', '--json', JSON.stringify({ package: 'thread', component: 'trail', choices: { ...shown.choices, settle: { ...shown.choices.settle, max: 4000 } } })])
    assert.equal(kept.code, 0, JSON.stringify(kept.answer))
    assert.equal(kept.answer.warnings, undefined, 'nothing worked out was lost, so there is nothing to say')
    assert.match(kept.answer.wrote, /time\('settle'\), 200, 4000, 10\)/)
  } finally {
    writeFileSync(join(copy.thread, 'src/components.ts'), before)
  }
})

test('demo write refuses every file but the one demo, and code that reaches past thread', () => {
  const problems = (content, component = 'toggle') => brgv(copy.root, ['demo', 'write', 'thread', component, '--json'], content).answer.problems
  assert.deepEqual(problems(LIVE, '../components'), ['The argument "component" must be lower case words and dashes, such as toggle or button-group.'])
  assert.deepEqual(problems(LIVE, 'specimen'), ['thread has no component "specimen": brgv item list thread lists them, as component/<name>.'])
  assert.deepEqual(problems(`import { readFileSync } from 'node:fs'\n${LIVE}`), ["Toggle's demo imports node:fs (line 1): a demo may not reach Node."])
  assert.deepEqual(problems(`import x from 'left-pad'\nimport y from '../../../../secret.ts'\n${LIVE}`), [
    "Toggle's demo imports left-pad (line 1), which thread does not depend on.",
    "Toggle's demo imports ../../../../secret.ts (line 2), which is outside thread's src.",
  ])
  assert.deepEqual(problems(LIVE.replace('export default function', 'export function')), ["Toggle's demo needs a default export: the demo itself."])
  assert.deepEqual(problems(PLAYED()), [`Toggle's demo exports a Playground (line ${playgroundLine()}), but Toggle has choices: they are its live controls, so a Playground repeats them. Leave it out.`])
  const button = read('src/demos/button.tsx')
  assert.deepEqual(problems(button.slice(0, button.indexOf('/** One Button')), 'button'), ["Button's demo must keep exporting Playground: demos/index.ts loads it."], 'Button has no choices, so it keeps its Playground')
  assert.match(problems('export default function (')[0], /^Toggle's demo does not parse: /)
  assert.match(problems(`${LIVE}\nconst later = () => import('./card.tsx')`)[0], /loads a module while it runs/)
})

test('demo write will not follow a link out of the demos', () => {
  const file = join(copy.thread, 'src', 'demos', 'kbd.tsx')
  renameSync(file, `${file}.real`)
  symlinkSync(join(copy.thread, 'src', 'components.ts'), file)
  try {
    const refused = brgv(copy.root, ['demo', 'write', 'thread', 'kbd', '--json'], LIVE)
    assert.deepEqual(refused.answer.problems, ['packages/thread/src/demos/kbd.tsx is not a plain file, so it is not written.'])
  } finally {
    rmSync(file)
    renameSync(`${file}.real`, file)
  }
})

test("demo write replaces Toggle's demo and remakes docs.json; the same again changes nothing; then check passes", () => {
  const docsBefore = read('src/docs.json')
  const indexBefore = read('src/demos/index.ts')
  assert.ok(indexBefore.includes("  toggle: playground(() => import('./toggle.tsx')),\n"))
  const first = brgv(copy.root, ['demo', 'write', 'thread', 'toggle', '--json'], LIVE)
  assert.deepEqual(first.answer, { ok: true, changed: true, file: 'packages/thread/src/demos/toggle.tsx', playground: 'removed', index: 'packages/thread/src/demos/index.ts', docs: 'remade' })
  assert.equal(read('src/demos/toggle.tsx'), LIVE)
  assert.equal(read('src/demos/index.ts'), indexBefore.replace("  toggle: playground(() => import('./toggle.tsx')),\n", ''), 'only its line in PLAYGROUNDS goes')
  assert.notEqual(read('src/docs.json'), docsBefore)
  const again = brgv(copy.root, ['demo', 'write', '--json', JSON.stringify({ package: 'thread', component: 'toggle', content: LIVE })])
  assert.deepEqual(again.answer, { ok: true, changed: false, file: 'packages/thread/src/demos/toggle.tsx', docs: 'unchanged' })
  assert.ok(!existsSync(join(copy.thread, 'src', 'demos', '.toggle.tsx.brgv')))

  const checked = brgv(copy.root, ['check', 'thread', '--json'])
  assert.equal(checked.code, 0, JSON.stringify(checked.answer, null, 2))
  assert.deepEqual(checked.answer.checks.map(c => [c.name, c.ok]), [['roles', true], ['design', true], ['docs', true], ['contract', true], ['props', true], ['demos', true], ['tests', true], ['typecheck', true]])
  const design = checked.answer.checks.find(c => c.name === 'design')
  assert.equal(design.lines, 'changed')
  assert.equal(design.compared.main, 'main')
  assert.deepEqual(design.allowed, { count: 0, marks: [] })
})

test('check refuses a Playground brought back beside choices, with a sentence saying why', () => {
  const file = join(copy.thread, 'src', 'demos', 'toggle.tsx')
  const demo = read('src/demos/toggle.tsx')
  writeFileSync(file, PLAYED())
  try {
    const checked = brgv(copy.root, ['check', 'thread', '--json'])
    assert.equal(checked.code, 1)
    const demos = checked.answer.checks.find(c => c.name === 'demos')
    assert.deepEqual(demos.problems, [`Toggle: its demo exports a Playground (packages/thread/src/demos/toggle.tsx:${playgroundLine()}), but Toggle has choices. Its choices are its live controls, so a Playground repeats them: leave it out of the demo, and brgv demo write takes it out of PLAYGROUNDS.`])
  } finally {
    writeFileSync(file, demo)
  }
})

test('check fails with sentences, and changes nothing', () => {
  const demo = read('src/demos/toggle.tsx')
  writeFileSync(join(copy.thread, 'src', 'demos', 'toggle.tsx'), demo.replace('<Toggle variant={variant} size={size} defaultPressed', '<Toggle variant="outline" size={size} defaultPressed'))
  const docs = read('src/docs.json')
  const checked = brgv(copy.root, ['check', 'thread', '--json'])
  assert.equal(checked.code, 1)
  const failed = Object.fromEntries(checked.answer.checks.filter(c => !c.ok).map(c => [c.name, c.problems]))
  assert.deepEqual(Object.keys(failed), ['docs', 'demos', 'tests'])
  assert.deepEqual(failed.demos, ['Toggle: its demo sets variant on Toggle to "outline" by hand (packages/thread/src/demos/toggle.tsx:13), a value the variant control already shows.'])
  assert.match(failed.tests[0], /^The test "docs\.json is exactly what the code makes/)
  assert.equal(read('src/docs.json'), docs, 'check wrote nothing')
  const text = brgv(copy.root, ['check', 'thread'])
  assert.match(text.answer, /✗ demos {6}Every demo uses its choices, draws no pictures of them, and has no Playground beside them\.\n {4}Toggle: its demo sets variant/)
  assert.match(text.answer, /thread fails 3 of 8 checks\.$/m)
  writeFileSync(join(copy.thread, 'src', 'demos', 'toggle.tsx'), demo)
})
