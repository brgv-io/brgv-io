import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { ICONS, LOGOS, colourOf, colours, name, toHex } from '../src/index.ts'
import { css } from '../src/css.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

// The approved brand colours, as the brand kit writes them.
const BRAND = {
  blue: '#3d70ff', red: '#ff3b1f', green: '#4df590', violet: '#dea2fd', overlap: '#ffffff',
  ground: '#000000', raised: '#141414', line: '#757575',
  text: '#ffffff', 'text-muted': '#c4c4c4', 'text-blue': '#8fb0ff', 'text-red': '#ff7a63', 'on-bright': '#000000',
}

// shadcn/ui's theme colour variables (CLI 4.23.1).
const SHADCN = [
  'background', 'foreground', 'card', 'card-foreground', 'popover', 'popover-foreground',
  'primary', 'primary-foreground', 'secondary', 'secondary-foreground', 'muted', 'muted-foreground',
  'accent', 'accent-foreground', 'destructive', 'border', 'input', 'ring',
  'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5',
  'sidebar', 'sidebar-foreground', 'sidebar-primary', 'sidebar-primary-foreground',
  'sidebar-accent', 'sidebar-accent-foreground', 'sidebar-border', 'sidebar-ring',
]

test('the package knows its name', () => {
  assert.equal(name, '@brgv/thread')
})

test('tokens.css is exactly what tokens.ts makes (run `pnpm --filter @brgv/thread build` after changing tokens.ts)', () => {
  assert.equal(read('../src/tokens.css'), css())
})

test('the one control size is in the CSS and the button reads it', () => {
  for (const line of ['--control-height: 40px;', '--control-padding: 16px;', '--control-radius: 20px;']) assert.ok(css().includes(line), line)
  const button = read('../src/ui/button.tsx')
  for (const name of ['height', 'padding', 'radius']) assert.ok(button.includes(`(--control-${name})`), name)
})

// The things people press take the control size; the rows of menus and lists take the row size.
const CONTROLS = ['button', 'button-group', 'combobox', 'input', 'input-group', 'input-otp', 'menubar', 'native-select', 'navigation-menu', 'pagination', 'questionnaire', 'select', 'tabs', 'textarea', 'toggle', 'toggle-group']
const ROWS = ['calendar', 'combobox', 'command', 'context-menu', 'dropdown-menu', 'menubar', 'navigation-menu', 'select', 'sidebar']

test('the row size and the base corner are in the CSS; corners follow the control', () => {
  for (const line of ['--row-height: 32px;', '--row-padding: 12px;', '--row-radius: 16px;', '--radius: 20px;']) assert.ok(css().includes(line), line)
})

test('controls read the control size and rows the row size', () => {
  for (const file of CONTROLS) assert.ok(read(`../src/ui/${file}.tsx`).includes('(--control-'), file)
  for (const file of ROWS) assert.ok(read(`../src/ui/${file}.tsx`).includes('--row-'), file)
})

test('every shadcn theme colour is defined, then brgv\'s own, then the 3D roles', () => {
  assert.deepEqual(Object.keys(colours), [
    ...SHADCN,
    'blue', 'red', 'green', 'violet', 'overlap', 'line', 'text-blue', 'text-red', 'on-bright', 'selected', 'selected-foreground',
    'world-ground', 'tile-surface', 'tile-edge',
  ])
})

test('every brgv colour is its approved brand value', () => {
  for (const [role, c] of Object.entries(colours).filter(([, c]) => c.source === 'brgv')) {
    assert.ok(c.brand in BRAND, `${role} names a brand colour`)
    assert.equal(c.value, BRAND[c.brand], role)
  }
})

test('brgv fills the roles it has values for', () => {
  const brand = Object.fromEntries(Object.entries(colours).map(([role, c]) => [role, c.brand]))
  assert.deepEqual(
    ['background', 'foreground', 'card', 'popover', 'muted-foreground', 'destructive', 'chart-1', 'chart-2', 'chart-3', 'chart-4'].map(r => brand[r]),
    ['ground', 'text', 'raised', 'raised', 'text-muted', 'red', 'blue', 'red', 'green', 'violet'],
  )
})

test('colours brgv has no value for are shadcn\'s dark neutral defaults', () => {
  const shadcn = Object.fromEntries(Object.entries(colours).filter(([, c]) => c.source === 'shadcn default').map(([r, c]) => [r, c.value]))
  assert.deepEqual(shadcn, {
    primary: 'oklch(0.922 0 0)',
    'primary-foreground': 'oklch(0.205 0 0)',
    secondary: 'oklch(0.269 0 0)',
    muted: 'oklch(0.269 0 0)',
    accent: 'oklch(0.269 0 0)',
    border: 'oklch(1 0 0 / 10%)',
    input: 'oklch(1 0 0 / 15%)',
    'sidebar-accent': 'oklch(0.269 0 0)',
    'sidebar-border': 'oklch(1 0 0 / 10%)',
    'tile-edge': 'oklch(1 0 0 / 10%)',
  })
})

test('blue is the one colour of state: focus and what is chosen', () => {
  for (const role of ['ring', 'sidebar-ring', 'selected', 'sidebar-primary']) assert.equal(colours[role].value, colours.blue.value, role)
  assert.equal(colours['selected-foreground'].value, colours['on-bright'].value)
})

test('the world is black and the tile shows only by its edge', () => {
  assert.equal(colours['world-ground'], colours.background)
  assert.equal(colours['tile-surface'], colours.background)
  assert.equal(colours['tile-edge'], colours.border)
})

test('colourOf gives an opaque hex for every role, translucent ones as they look on the background', () => {
  for (const role of Object.keys(colours)) assert.match(colourOf(role), /^#[0-9a-f]{6}$/, role)
  assert.equal(colourOf('background'), '#000000')
  assert.equal(colourOf('blue'), '#3d70ff')
  assert.equal(colourOf('primary'), '#e5e5e5')
  assert.equal(colourOf('secondary'), '#262626')
  assert.equal(colourOf('ring'), '#3d70ff')
  assert.equal(colourOf('tile-edge'), '#191919')
  assert.equal(colourOf('input'), '#262626')
  assert.equal(toHex('oklch(0.985 0 0)'), '#fafafa')
})

test('colourOf refuses roles it does not have', () => {
  for (const role of ['ground', 'raised', 'toString', '']) assert.throws(() => colourOf(role), /No colour for the role/)
})

test('the README lists every colour with its exact value and source', () => {
  const rows = [...read('../README.md').matchAll(/^\| `([a-z0-9-]+)` \| `([^`]+)` \| (brgv|shadcn default) \|/gm)].map(m => m.slice(1, 4))
  assert.deepEqual(rows, Object.entries(colours).map(([role, c]) => [role, c.value, c.source]))
})

test('the logo and icon files are all in assets/, and nothing else is', () => {
  const files = readdirSync(new URL('../assets/', import.meta.url)).sort()
  assert.deepEqual(files, [...Object.keys(LOGOS), ...Object.keys(ICONS)].sort())
  for (const f of files) assert.match(read(`../assets/${f}`), /^<svg[\s>]/, f)
  for (const [f, { url }] of Object.entries({ ...LOGOS, ...ICONS })) assert.ok(url.endsWith(`/assets/${f}`), f)
})
