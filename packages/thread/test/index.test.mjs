import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { ELEMENT_COLOURS, TILE_SWATCHES, colourOf, colours, control, motion, name, row, toHex, typography } from '../src/index.ts'
import { css } from '../src/css.ts'
import { withColourTable } from '../src/readme.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

// The approved brand colours, as the brand kit writes them.
const BRAND = {
  blue: '#3d70ff', red: '#ff3b1f', green: '#4df590', violet: '#dea2fd', overlap: '#ffffff',
  ground: '#000000', raised: '#141414', line: '#757575',
  text: '#ffffff', 'text-muted': '#c4c4c4', 'text-blue': '#8fb0ff', 'text-red': '#ff7a63', 'on-bright': '#000000',
}

// The interface roles the components read, by the names the CLI's components use.
const INTERFACE_ROLES = [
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

test('every interface role is defined, then the brand\'s own colours, then the 3D roles', () => {
  assert.deepEqual(Object.keys(colours), [
    ...INTERFACE_ROLES,
    'blue', 'red', 'green', 'violet', 'overlap', 'line', 'text-blue', 'text-red', 'on-bright', 'selected', 'selected-foreground',
    'world-ground', 'tile-black', 'tile-white', 'tile-blue', 'tile-red', 'tile-green', 'tile-violet',
    ...ELEMENT_COLOURS,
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

test('colours brgv has no value for yet are interim neutrals', () => {
  const interim = Object.fromEntries(Object.entries(colours).filter(([, c]) => c.source === 'interim').map(([r, c]) => [r, c.value]))
  assert.deepEqual(interim, {
    primary: 'oklch(0.922 0 0)',
    'primary-foreground': 'oklch(0.205 0 0)',
    secondary: 'oklch(0.269 0 0)',
    muted: 'oklch(0.269 0 0)',
    accent: 'oklch(0.269 0 0)',
    border: 'oklch(1 0 0 / 10%)',
    input: 'oklch(1 0 0 / 15%)',
    'sidebar-accent': 'oklch(0.269 0 0)',
    'sidebar-border': 'oklch(1 0 0 / 10%)',
  })
})

test('blue is the one colour of state: focus and what is chosen', () => {
  for (const role of ['ring', 'sidebar-ring', 'selected', 'sidebar-primary']) assert.equal(colours[role].value, colours.blue.value, role)
  assert.equal(colours['selected-foreground'].value, colours['on-bright'].value)
})

test('the world is black, and a tile is one of the brand\'s swatches, no grays', () => {
  assert.equal(colours['world-ground'], colours.background)
  assert.deepEqual(TILE_SWATCHES, ['tile-black', 'tile-white', 'tile-blue', 'tile-red', 'tile-green', 'tile-violet'])
  assert.deepEqual(TILE_SWATCHES.map(colourOf), ['#000000', '#ffffff', '#3d70ff', '#ff3b1f', '#4df590', '#dea2fd'])
  for (const role of TILE_SWATCHES) assert.equal(colours[role].source, 'brgv', role)
})

test('the element palette is ten colours named by colour, for 3D elements only (W-046)', () => {
  assert.deepEqual(ELEMENT_COLOURS, [
    'element-olive', 'element-light-green', 'element-brown', 'element-sand', 'element-cream',
    'element-grey', 'element-teal', 'element-sky-blue', 'element-orange', 'element-pink',
  ])
  assert.deepEqual(ELEMENT_COLOURS.map(colourOf), ['#749237', '#98b960', '#8f613d', '#ccb66c', '#d0cab4', '#98969c', '#5fa3b8', '#76b8d2', '#e48d07', '#e2a0a7'])
  for (const role of ELEMENT_COLOURS) {
    assert.equal(colours[role].source, 'element', role)
    assert.ok(colours[role].usually, `${role} says what it usually paints`)
  }
  // Pages never get them: no CSS variable and no Tailwind colour.
  for (const role of ELEMENT_COLOURS) assert.ok(!css().includes(`--${role}`), role)
})

test('colourOf gives an opaque hex for every role, translucent ones as they look on the background', () => {
  for (const role of Object.keys(colours)) assert.match(colourOf(role), /^#[0-9a-f]{6}$/, role)
  assert.equal(colourOf('background'), '#000000')
  assert.equal(colourOf('blue'), '#3d70ff')
  assert.equal(colourOf('primary'), '#e5e5e5')
  assert.equal(colourOf('secondary'), '#262626')
  assert.equal(colourOf('ring'), '#3d70ff')
  assert.equal(colourOf('input'), '#262626')
  assert.equal(toHex('oklch(0.985 0 0)'), '#fafafa')
})

test('colourOf refuses roles it does not have', () => {
  for (const role of ['ground', 'raised', 'toString', '']) assert.throws(() => colourOf(role), /No colour for the role/)
})

test('the README\'s colour table is exactly what tokens.ts makes (run `pnpm --filter @brgv/thread build`)', () => {
  const readme = read('../README.md')
  assert.equal(readme, withColourTable(readme))
})

test('the README\'s control, row, type and motion tables give each token its value', () => {
  const readme = read('../README.md')
  const family = { display: 'display', title: 'title', text: 'text', label: 'label' }
  const want = {
    ...Object.fromEntries(Object.entries(control).map(([k, v]) => [`--control-${k}`, v])),
    ...Object.fromEntries(Object.entries(row).map(([k, v]) => [`--row-${k}`, v])),
    ...Object.fromEntries(Object.entries(typography.styles).map(([k, s]) => [`--type-${k}`, `${s.weight} ${s.size}/${s.lineHeight} ${family[s.family]}`])),
    ...Object.fromEntries(Object.entries(motion.time).map(([k, v]) => [`--time-${k}`, v])),
    ...Object.fromEntries(Object.entries(motion.ease).map(([k, v]) => [`--ease-${k}`, v])),
    ...Object.fromEntries(Object.entries(motion.distance).map(([k, v]) => [`--${k}`, v])),
  }
  for (const [token, value] of Object.entries(want)) {
    const line = readme.split('\n').find(l => l.startsWith(`| \`${token}\` |`))
    assert.ok(line, `${token} has a row`)
    assert.ok(line.slice(token.length + 6).trimStart().startsWith(value), `${token} is ${value}: ${line}`)
  }
})

// ui.css brings what the components' classes need, so an app needs only tokens.css and ui.css. It never defines
// colours: those are tokens.css's alone, and the CLI must not slip a theme of its own in here.
test('ui.css brings the animations and variants, and defines no theme of its own', () => {
  const ui = read('../src/ui.css')
  for (const need of ['@import "tw-animate-css";', '@import "shadcn/tailwind.css";']) assert.ok(ui.includes(need), need)
  assert.doesNotMatch(ui, /--[a-z0-9-]+\s*:/, 'ui.css declares a CSS variable')
  assert.doesNotMatch(ui, /:root|\.dark|@theme/, 'ui.css has a theme block')
})

test('thread\'s CSS comes from the same version of the CLI that adds the components', () => {
  const thread = JSON.parse(read('../package.json'))
  const swatch = JSON.parse(read('../../../apps/swatch/package.json'))
  assert.equal(thread.dependencies.shadcn, swatch.devDependencies.shadcn)
})

test('thread ships no brand files: the logo and the icon are @brgv/logo\'s', () => {
  assert.equal(existsSync(new URL('../assets/', import.meta.url)), false)
  assert.equal(Object.hasOwn(JSON.parse(read('../package.json')).exports, './assets/*'), false)
})
