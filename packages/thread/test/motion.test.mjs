import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

// The brand's motion (`src/rules.ts`, "arrival"): a layer that takes over part of the screen arrives with echoes through
// `useArrive`; quick answers to a press only fade. Components copied from shadcn come zooming and sliding in. The
// motion components hand that motion to anything: `Arrive` and `Stagger` the arrival, `Trail` the echoes of a shape
// that is moved about.
const UI = new URL('../src/ui/', import.meta.url)
const files = Object.fromEntries(readdirSync(UI).filter(file => file.endsWith('.tsx')).map(file => [file, readFileSync(new URL(file, UI), 'utf8')]))

test('nothing zooms in or slides in by itself', () => {
  for (const [file, text] of Object.entries(files)) {
    assert.deepEqual(text.match(/[^\s"'`]*(zoom-(in|out)-\d+|slide-in-from-[a-z]+-\d+)/g) ?? [], [], file)
  }
})

test('dialogs and sheets arrive with echoes', () => {
  for (const file of ['dialog.tsx', 'alert-dialog.tsx', 'sheet.tsx']) {
    assert.match(files[file], /useArrive\(/, file)
    assert.match(files[file], /ref=\{arrived\}/, file)
  }
})

test('the motion components play the brand\'s motion and keep none of their own', () => {
  assert.match(files['arrive.tsx'], /\barrive\(/, 'arrive.tsx')
  assert.match(files['arrive.tsx'], /ms\("--time-stagger"\)/, 'arrive.tsx')
  assert.match(files['trail.tsx'], /useTrail\(/, 'trail.tsx')
  for (const file of ['arrive.tsx', 'trail.tsx']) {
    assert.deepEqual(files[file].match(/\.animate\(|@keyframes|\b(duration|ease|delay|animate)-[a-z0-9[(]|\d+ms\b/g) ?? [], [], file)
  }
})

test('each knob of the motion components is a prop and a control on its page', async () => {
  const { COMPONENTS } = await import('../src/components.ts')
  const { default: docs } = await import('../src/docs.json', { with: { type: 'json' } })
  // What a page offers that is not a prop: the speed slows the whole page.
  const PAGE = ['speed']
  for (const file of ['arrive', 'trail']) {
    const props = docs[`component/${file}`].parts.flatMap(part => part.props.map(prop => prop.name))
    const choices = Object.keys(COMPONENTS[file].choices)
    for (const choice of choices) assert.ok(PAGE.includes(choice) || props.includes(choice), `${file}: ${choice} is not a prop`)
    for (const knob of ['echoes', 'spacing', 'taper', 'blur', 'line', 'colour', 'settle']) assert.ok(choices.includes(knob), `${file}: no control for ${knob}`)
  }
})

test("the echo controls start at the design system's values", async () => {
  const { COMPONENTS } = await import('../src/components.ts')
  const { feel } = await import('../src/lib/echo.ts')
  for (const file of ['arrive', 'trail']) {
    const start = Object.fromEntries(Object.entries(COMPONENTS[file].choices).map(([name, choice]) => [name, choice.value]))
    const { echoes, spacing, taper, blur, line } = start
    assert.deepEqual({ echoes, spacing, taper, blur, line }, { echoes: feel.count, spacing: feel.stretch, taper: feel.taper, blur: feel.blur, line: feel.line }, file)
  }
})

test('a shape that is moved about trails the same echoes as one that arrives', () => {
  const trail = readFileSync(new URL('../src/lib/trail.ts', import.meta.url), 'utf8')
  for (const part of ['follow(', 'outline(', 'strength(', 'calm()', "ms('--time-settle')", '--echo-step']) assert.ok(trail.includes(part), part)
})
