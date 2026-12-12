import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { choiceProblems, contractProblems, demoProblems, playgroundProblems, propProblems } from '../src/rules.ts'
import { choicesNow } from '../src/commands/choices.ts'
import { COMPONENTS } from '../../thread/src/components.ts'
import { TOGGLE_BEFORE } from './copy.mjs'

const docs = JSON.parse(readFileSync(new URL('../../thread/src/docs.json', import.meta.url), 'utf8'))
const demoOf = name => readFileSync(new URL(`../../thread/src/demos/${name}.tsx`, import.meta.url), 'utf8')
const variant = { title: 'Variant', says: 'How it looks.', options: ['default', 'outline'] }
const size = { title: 'Size', says: 'How big it is.', options: ['default', 'icon'] }

test("rule 1: every choice thread has today is a real prop of its component", () => {
  for (const [name, entry] of Object.entries(COMPONENTS)) assert.deepEqual(propProblems(entry.name, choicesNow(entry), docs[`component/${name}`]), [], name)
})

test('rule 1: a choice must name a prop, and fit it', () => {
  const toggle = docs['component/toggle']
  assert.deepEqual(propProblems('Toggle', { colour: variant }, toggle), ['Toggle has no prop "colour": its props are asChild, defaultPressed, onPressedChange, pressed, size, variant.'])
  assert.deepEqual(propProblems('Toggle', { variant: { ...variant, options: ['default', 'ghost', 'loud'] } }, toggle), ['Toggle\'s variant takes "default", "outline"; "ghost" and "loud" are not one of them.'])
  assert.deepEqual(propProblems('Toggle', { size: { title: 'Size', says: 'How big.', value: 1, min: 0, max: 2, step: 1 } }, toggle), ['Toggle\'s size is "default" | "icon", not a number, so it cannot be a range.'])
  assert.deepEqual(propProblems('Toggle', { onPressedChange: { title: 'On press', says: 'What it calls.', options: ['a', 'b'] } }, toggle), ["Toggle's onPressedChange is (pressed: boolean) => void, so it cannot be a pick."])
  assert.deepEqual(propProblems('Toggle', { pressed: { title: 'Pressed', says: 'On or off.', options: ['off', 'on'] }, variant: { ...variant, options: ['outline', 'default'] } }, toggle), [], 'a pick on a yes-and-no prop names its own options; any order of real values')
})

test("rule 1 also holds the item contract: a title, a says of one or two sentences, a default that fits", () => {
  assert.deepEqual(contractProblems('Progress', { value: { title: 'value', says: 'One. Two. Three.', value: 7, min: 0, max: 100, step: 5 } }), [
    'Progress: the default of "value" does not fit its control.',
    'Progress: the control "value" needs a title.',
    'Progress: the control "value" needs a says of one or two sentences.',
  ])
  assert.deepEqual(choiceProblems('Toggle', { variant, size }, docs['component/toggle']), [])
})

const toggle = code => demoProblems({ name: 'Toggle', file: 'demos/toggle.tsx', code, choices: { variant, size }, parts: docs['component/toggle'].parts })
const live = `import { Toggle } from '@brgv/thread/ui/toggle'
export default function ToggleDemo({ variant, size }: { variant: 'default' | 'outline'; size: 'default' | 'icon' }) {
  return <div><Toggle variant={variant} size={size}>Off</Toggle><Toggle variant={variant} size={size} defaultPressed>On</Toggle><Toggle variant={variant} size={size} disabled>Off</Toggle></div>
}`

test("rule 2: a demo that draws live specimens from its choices passes, and so does every demo thread has today", () => {
  assert.deepEqual(toggle(live), [])
  for (const [name, entry] of Object.entries(COMPONENTS)) {
    assert.deepEqual(demoProblems({ name: entry.name, file: name, code: demoOf(name), choices: choicesNow(entry), parts: docs[`component/${name}`].parts }), [], name)
  }
})

test('rule 2: a demo must take every choice and use it', () => {
  assert.deepEqual(toggle(TOGGLE_BEFORE), ['Toggle: its demo takes no props, so its choices (variant, size) change nothing.'])
  assert.equal(toggle(live.replace('{ variant, size }', '{ variant }'))[0], 'Toggle: its demo does not take size, so the size control changes nothing.')
  assert.ok(toggle(live.replace('{ variant, size }', '{ variant, size: unused }').replaceAll('size={size}', '')).includes('Toggle: its demo takes size but never uses it, so the size control changes nothing.'))
  assert.deepEqual(toggle(live.replace('export default function ToggleDemo', 'export function ToggleDemo')), ['Toggle: its demo has no default export.'])
})

test('rule 2: no row of pictures for a value a choice controls', () => {
  const rows = live.replace('return <div>', "return <div>{(['default', 'outline'] as const).map(variant => <Toggle key={variant} variant={variant} size={size}>On</Toggle>)}")
  assert.deepEqual(toggle(rows), ['Toggle: its demo sets variant on Toggle from variant (demos/toggle.tsx:3), not from the variant choice, so it can draw pictures of values the variant control already shows.'])
  const byHand = live.replace('<Toggle variant={variant} size={size} disabled>', '<Toggle variant="outline" size={size} disabled>')
  assert.deepEqual(toggle(byHand), ['Toggle: its demo sets variant on Toggle to "outline" by hand (demos/toggle.tsx:3), a value the variant control already shows.'])
  const forgot = live.replace('<Toggle variant={variant} size={size} disabled>', '<Toggle size={size} disabled>')
  assert.deepEqual(toggle(forgot), ['Toggle: its demo draws a Toggle without variant (demos/toggle.tsx:3), so that one does not follow the variant control.'])
})

test('rule 2: follows a helper to where it is used, lets through what the control cannot reach, and leaves Playground alone', () => {
  const progress = code => demoProblems({ name: 'Progress', file: 'progress.tsx', code, choices: choicesNow(COMPONENTS.progress), parts: docs['component/progress'].parts })
  const helper = `import { Progress } from '@brgv/thread/ui/progress'
function Bar({ value }: { value: number }) { return <Progress value={value} /> }
export default function ProgressDemo({ value }: { value: number }) {
  return <div><Bar value={value} /><Bar value={25} /><Progress value={null} /></div>
}`
  assert.deepEqual(progress(helper), ['Progress: its demo sets value on Progress through Bar to 25 by hand (progress.tsx:4), a value the value control already shows.'])
  assert.deepEqual(progress(helper.replace('<Bar value={25} />', '')), [])
  const played = `${live}\nexport function Playground(props: object) { return <Toggle variant="outline" {...props} /> }`
  assert.deepEqual(toggle(played), [])
})

test('a component with choices has no Playground, because its choices are its live controls; one without may keep its own', () => {
  const choices = choicesNow(COMPONENTS.toggle)
  const played = `${live}\nexport function Playground(props: object) { return <Toggle {...props} /> }`
  const line = played.split('\n').length
  assert.deepEqual(playgroundProblems({ name: 'Toggle', file: 'demos/toggle.tsx', code: played, choices }), [
    `Toggle: its demo exports a Playground (demos/toggle.tsx:${line}), but Toggle has choices. Its choices are its live controls, so a Playground repeats them: leave it out of the demo, and brgv demo write takes it out of PLAYGROUNDS.`,
  ])
  assert.deepEqual(playgroundProblems({ name: 'Toggle', file: 'demos/toggle.tsx', code: live, choices }), [])
  const button = readFileSync(new URL('../../thread/src/demos/button.tsx', import.meta.url), 'utf8')
  assert.ok(button.includes('export function Playground'))
  assert.deepEqual(playgroundProblems({ name: 'Button', file: 'demos/button.tsx', code: button, choices: choicesNow(COMPONENTS.button) }), [], 'Button has no choices, so it keeps its Playground')
})
