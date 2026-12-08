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
  const changed = { ...trail, settle: { ...trail.settle, max: 4000 } }
  const entry = writeChoices(source, 'trail', changed, trail).entry
  assert.match(entry, /\.\.\.echoes,\n/, 'the echoes are unchanged, so ...echoes stays')
  assert.match(entry, /settle: range\('Merged by \(ms\)', 'How long after it stops its last echo has merged into it\.', 900, 200, 4000, 10\)/, 'a changed choice is written out')
  const moved = { ...trail, blur: { ...trail.blur, step: 1 } }
  const out = writeChoices(source, 'trail', moved, trail).entry
  assert.doesNotMatch(out, /\.\.\.echoes/, 'one echo changed, so each is written out')
  assert.match(out, /settle: range\('Merged by \(ms\)', 'How long after it stops its last echo has merged into it\.', time\('settle'\), 200, 3000, 10\)/, 'settle is as it was')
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
