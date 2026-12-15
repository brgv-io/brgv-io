import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

// brgv's cursor (`src/lib/cursor.ts`): its page's controls start at the settled look, each is a prop, and fields and
// touch screens keep what the system gives them.

test("the cursor's controls start at the settled look", async () => {
  const { COMPONENTS } = await import('../src/components.ts')
  const { CURSOR } = await import('../src/lib/cursor.ts')
  const start = Object.fromEntries(Object.entries(COMPONENTS.cursor.choices).map(([name, choice]) => [name, choice.value]))
  assert.deepEqual(start, { ...CURSOR })
})

test("each of the cursor's controls is a prop of Cursor", async () => {
  const { COMPONENTS } = await import('../src/components.ts')
  const { default: docs } = await import('../src/docs.json', { with: { type: 'json' } })
  const props = docs['component/cursor'].parts.flatMap(part => part.props.map(prop => prop.name))
  for (const choice of Object.keys(COMPONENTS.cursor.choices)) assert.ok(props.includes(choice), `${choice} is not a prop`)
})

test('fields keep the system cursor, and touch draws nothing', () => {
  const lib = readFileSync(new URL('../src/lib/cursor.ts', import.meta.url), 'utf8')
  const css = readFileSync(new URL('../src/cursor.css', import.meta.url), 'utf8')
  for (const field of ['input', 'textarea', 'select', 'contenteditable']) {
    assert.ok(lib.includes(field), `lib: ${field}`)
    assert.ok(css.includes(field), `css: ${field}`)
  }
  assert.match(css, /cursor: auto !important/)
  for (const part of ["pointerType === 'touch'", '(any-pointer: fine)', '(forced-colors: active)', '(prefers-reduced-motion: reduce)']) assert.ok(lib.includes(part), part)
})

test('a Cursor inside another draws its own part, and the outer one leaves it', () => {
  const lib = readFileSync(new URL('../src/lib/cursor.ts', import.meta.url), 'utf8')
  assert.match(lib, /closest\(`\[data-slot="cursor"\]`\) !== scope\) return void \(\(kind = 'out'\)/)
})

test("the I-beam has a cap at each end, not two at the top", () => {
  const lib = readFileSync(new URL('../src/lib/cursor.ts', import.meta.url), 'utf8')
  // `div` writes `top:0` into every part, so a cap given only `bottom:0` would sit at the top with the other.
  assert.match(lib, /\['top:0', 'top:auto;bottom:0'\]/)
})

test('over white the dot turns black: a stack of surfaces reads light only where a white dot would go missing', async () => {
  const { light } = await import('../src/lib/cursor.ts')
  const white = [1, 1, 1, 1]
  const black = [0, 0, 0, 1]
  const card = [0x14 / 255, 0x14 / 255, 0x14 / 255, 1]
  assert.equal(light([]), false, 'nothing solid under it: the page is black')
  assert.equal(light([white]), true, 'an ink card or the white pill')
  assert.equal(light([black]), false)
  assert.equal(light([card]), false, 'a ground card')
  assert.equal(light([[0, 0, 0, 0], white]), true, 'a clear layer over white is still white')
  assert.equal(light([[1, 1, 1, 0.1], black]), false, 'a faint white wash over black stays dark')
  assert.equal(light([[1, 1, 1, 0.9], black]), true, 'a strong white wash over black is white')
  assert.equal(light([white, black]), true, 'only the topmost solid surface counts')
  assert.equal(light([[0.24, 0.44, 1, 1]]), false, 'blue, as a dragged slider, keeps the white dot')
})
