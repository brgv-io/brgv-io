import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

// The brand's motion (`src/rules.ts`, "arrival"): a layer that takes over part of the screen arrives smearing through
// `useArrive`; quick answers to a press only fade. Components as the CLI adds them come zooming and sliding in. The
// motion components hand that motion to anything: `Arrive` and `Stagger` the arrival, `Trail` the smear of a shape
// that is moved about.
const UI = new URL('../src/ui/', import.meta.url)
const files = Object.fromEntries(readdirSync(UI).filter(file => file.endsWith('.tsx')).map(file => [file, readFileSync(new URL(file, UI), 'utf8')]))

test('nothing zooms in or slides in by itself', () => {
  for (const [file, text] of Object.entries(files)) {
    assert.deepEqual(text.match(/[^\s"'`]*(zoom-(in|out)-\d+|slide-in-from-[a-z]+-\d+)/g) ?? [], [], file)
  }
})

test('dialogs and sheets arrive with a smear', () => {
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
  for (const file of ['arrive', 'trail']) {
    const props = docs[`component/${file}`].parts.flatMap(part => part.props.map(prop => prop.name))
    const choices = Object.keys(COMPONENTS[file].choices)
    for (const choice of choices) assert.ok(props.includes(choice), `${file}: ${choice} is not a prop`)
    for (const knob of ['length', 'strength', 'taper', 'colour']) assert.ok(choices.includes(knob), `${file}: no control for ${knob}`)
  }
})

test("the smear's controls start at the design system's values", async () => {
  const { COMPONENTS } = await import('../src/components.ts')
  const { feel } = await import('../src/lib/echo.ts')
  const { motion } = await import('../src/tokens.ts')
  for (const file of ['arrive', 'trail']) {
    const start = Object.fromEntries(Object.entries(COMPONENTS[file].choices).map(([name, choice]) => [name, choice.value]))
    const { length, strength, taper, colour } = start
    assert.deepEqual({ length, strength, taper, colour }, { length: parseFloat(motion.time.chase), strength: feel.peak, taper: feel.taper, colour: 'its own' }, file)
  }
})

test('a shape that is moved about smears as one that arrives does', () => {
  const trail = readFileSync(new URL('../src/lib/trail.ts', import.meta.url), 'utf8')
  const arrive = readFileSync(new URL('../src/lib/arrive.ts', import.meta.url), 'utf8')
  for (const part of ['chaser(', 'paint(', 'streak(', 'showing(', 'calm()', "ms('--time-chase')"]) assert.ok(trail.includes(part), part)
  for (const part of ['smear(', 'echo(', 'calm()', "ms('--time-chase')"]) assert.ok(arrive.includes(part), part)
})
