import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { entryText, quote, writeChoices } from '../src/choices.ts'
import { choicesNow } from '../src/commands/choices.ts'
import { COMPONENTS } from '../../thread/src/components.ts'

const source = readFileSync(new URL('../../thread/src/components.ts', import.meta.url), 'utf8')
const now = name => choicesNow(COMPONENTS[name])
const lineOf = text => text.split('\n').find(l => l.startsWith('  toggle:'))

test("every component's choices, written again as they are, leave components.ts byte for byte the same", () => {
  for (const name of Object.keys(COMPONENTS)) assert.equal(writeChoices(source, name, now(name), now(name)).source, source, name)
})

test("written fresh from JSON, a line reads as Bhargav wrote it, a shared choice by its name", () => {
  // As if neither had choices before: nothing is kept, everything is written.
  assert.equal(writeChoices(source, 'progress', now('progress'), {}).source, source)
  assert.equal(writeChoices(source, 'button-group', now('button-group'), {}).source, source)
  assert.equal(writeChoices(source, 'bubble', now('bubble'), {}).source, source)
  assert.equal(writeChoices(source, 'item', now('item'), {}).source, source)
})

test("Toggle's choices go on its one line, with pick", () => {
  const choices = {
    variant: { title: 'Variant', says: 'How it looks: plain, or with a border.', options: ['default', 'outline'] },
    size: { title: 'Size', says: "Default for words; icon for a square that holds only an icon.", options: ['default', 'icon'] },
  }
  // Toggle as it was before it had choices, whatever it has now.
  const bare = writeChoices(source, 'toggle', {}, now('toggle')).source
  assert.equal(lineOf(bare), "  toggle: { name: 'Toggle', group: 'Actions', says: 'A button that stays on or off.' },")
  const { source: after, entry } = writeChoices(bare, 'toggle', choices, {})
  const expected = "toggle: { name: 'Toggle', group: 'Actions', says: 'A button that stays on or off.', choices: { variant: pick('Variant', 'How it looks: plain, or with a border.', 'default', 'outline'), size: pick('Size', 'Default for words; icon for a square that holds only an icon.', 'default', 'icon') } }"
  assert.equal(entry, expected)
  assert.equal(lineOf(after), `  ${expected},`)
  assert.equal(after.replace(`  ${expected},`, lineOf(bare)), bare, 'nothing else changed')
  assert.equal(writeChoices(after, 'toggle', {}, choices).source, bare, '{} takes them away again')
})

test('three or more choices go in a block, one a line, as scroll-area has them', () => {
  const choices = {
    variant: { title: 'Variant', says: 'How it looks.', options: ['default', 'outline'] },
    size: { title: 'Size', says: 'How big it is.', options: ['default', 'icon'] },
    pressed: { title: 'Pressed', says: "Whether it's on.", options: ['off', 'on'] },
  }
  assert.equal(writeChoices(source, 'toggle', choices, {}).entry, [
    'toggle: {',
    "    name: 'Toggle',",
    "    group: 'Actions',",
    "    says: 'A button that stays on or off.',",
    '    choices: {',
    "      variant: pick('Variant', 'How it looks.', 'default', 'outline'),",
    "      size: pick('Size', 'How big it is.', 'default', 'icon'),",
    `      pressed: pick('Pressed', "Whether it's on.", 'off', 'on'),`,
    '    },',
    '  }',
  ].join('\n'))
})

test("a choice that stays keeps its text, worked-out values included; a spread stays while its choices do", () => {
  const trail = now('trail')
  const moved = { ...trail, taper: { ...trail.taper, step: 0.1 } }
  const { entry, warnings } = writeChoices(source, 'trail', moved, trail)
  assert.doesNotMatch(entry, /\.\.\.echoes/, 'one of the smear\'s changed, so each is written out')
  assert.ok(entry.includes("length: range('Smear (ms)', `How long its far end takes to catch it up: the longer, the further it trails. The brand's is ${motion.time.chase}.`, time('chase'), 20, 400, 10)"), 'length is as it was, its worked-out text and value too')
  assert.match(entry, /colour: pick\('Colour', "Its own is its fill's colour, or its edge's if it is only outlined\.", 'its own', 'grey', 'white', 'blue'\)/, 'one that stays keeps its text, as echoes has it')
  assert.match(entry, /taper: range\('Taper', 'How much narrower its far end is than the thing: 0 the same, 1 down to a point\.', 0, 0, 1, 0\.1\)/)
  assert.deepEqual(warnings, ["trail's choices no longer take ...echoes: strength, taper and colour are written out on its line, so a change to echoes no longer reaches them."])
})

test('a changed choice keeps the text of each value that stays: raising only max keeps time(\'chase\')', () => {
  const trail = now('trail')
  const { entry, warnings } = writeChoices(source, 'trail', { ...trail, length: { ...trail.length, max: 500 } }, trail)
  assert.match(entry, /\.\.\.echoes,\n/, 'the smear\'s are unchanged, so ...echoes stays')
  const before = entryText(source, 'trail').split('\n').find(l => l.includes('length:'))
  const after = entry.split('\n').find(l => l.includes('length:'))
  assert.equal(after, before.replace(', 400, 10)', ', 500, 10)'), 'only max is new')
  assert.deepEqual(warnings, [])
})

test('a worked-out value given a new one is written as the number, and said in a sentence', () => {
  const trail = now('trail')
  const { entry, warnings } = writeChoices(source, 'trail', { ...trail, length: { ...trail.length, value: 150 } }, trail)
  assert.ok(entry.includes("The brand's is ${motion.time.chase}.`, 150, 20, 400, 10)"), entry)
  assert.deepEqual(warnings, ["The length choice's value was time('chase'); it is now the number 150, so a change to time('chase') no longer reaches it."])
  const arrive = now('arrive')
  const moved = writeChoices(source, 'arrive', { ...arrive, distance: { ...arrive.distance, value: 120 } }, arrive)
  assert.match(moved.entry, /distance: range\('Travel \(px\)', 'How far it travels\.', 120, 0, 240, 4\)/)
  assert.match(moved.entry, /time: range\('Travel time \(ms\)', 'How long it travels\.', time\('arrive'\), 100, 2000, 10\)/, 'the other choices are as they were')
  assert.deepEqual(moved.warnings, ["The distance choice's value was parseFloat(motion.distance.travel); it is now the number 120, so a change to parseFloat(motion.distance.travel) no longer reaches it."])
})

test('a worked-out text given new words is said too, by what it was worked out from', () => {
  const trail = now('trail')
  const { entry, warnings } = writeChoices(source, 'trail', { ...trail, length: { ...trail.length, says: 'How long it trails.' } }, trail)
  assert.match(entry, /length: range\('Smear \(ms\)', 'How long it trails\.', time\('chase'\), 20, 400, 10\)/)
  assert.equal(warnings[0], "The length choice's says was worked out from motion.time.chase; it is now plain text, so a change to motion.time.chase no longer reaches it.")
})

test('strings are quoted as components.ts quotes them', () => {
  assert.equal(quote('Plain.'), "'Plain.'")
  assert.equal(quote("The thumb's outline."), `"The thumb's outline."`)
  assert.equal(quote(`It's "on".`), `'It\\'s "on".'`)
  assert.equal(quote('a\\b'), "'a\\\\b'")
})

test("a component's line is found by its key, quoted or not", () => {
  assert.match(entryText(source, 'scroll-area'), /^'scroll-area': \{\n/)
  assert.match(entryText(source, 'toggle'), /^toggle: \{ name: 'Toggle'/)
  assert.throws(() => entryText(source, 'nope'), /components\.ts has no line for "nope"/)
})
