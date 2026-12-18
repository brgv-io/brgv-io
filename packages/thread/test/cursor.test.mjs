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

test('the ring is a pill around everything, a circle around an icon', async () => {
  const { corner, CURSOR } = await import('../src/lib/cursor.ts')
  assert.equal(CURSOR.shape, 'pill')
  assert.equal(corner(120, 46, 23, 'pill'), 23, 'a button')
  assert.equal(corner(46, 46, 23, 'pill'), 23, 'an icon button: a circle')
  assert.equal(corner(400, 70, 15, 'pill'), 35, 'a row whose own corners are smaller')
  assert.equal(corner(93, 27, 7, 'pill'), 13.5, 'a link in a line')
  assert.equal(corner(400, 70, 15, 'its own'), 15, "'its own' keeps the corners of what it wraps")
  assert.equal(corner(120, 20, 30, 'its own'), 10, 'never rounder than a pill')
  const lib = readFileSync(new URL('../src/lib/cursor.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(lib, /data-cursor="box"/, 'nothing is drawn as a box')
})

test('on a card the ring keeps the card\'s own corners, not a circle', async () => {
  const { corner, CARD } = await import('../src/lib/cursor.ts')
  assert.equal(corner(486, 526, 39, 'pill', true), 39, 'a tall world card: its 36 px corners, 3 px out')
  assert.equal(corner(486, 526, 39, 'pill'), 243, 'the same box as a pill would be a circle')
  assert.equal(corner(390, 88, 39, 'pill', true), 39, 'a card that is a row in a list')
  assert.equal(corner(120, 20, 30, 'pill', true), 10, 'never rounder than a pill')
  assert.match(CARD, /data-slot="card"/)
  assert.match(CARD, /data-slot="metal-card"/)
})
