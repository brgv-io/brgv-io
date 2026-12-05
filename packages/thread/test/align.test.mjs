import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

// Reading text starts at the left (`src/rules.ts`, "reading-left"). Components as the CLI adds them centre
// their titles, descriptions and empty messages, and balance their lines as centred headings do; these catch them.
const UI = new URL('../src/ui/', import.meta.url)
const files = readdirSync(UI).filter(file => file.endsWith('.tsx')).map(file => [file, readFileSync(new URL(file, UI), 'utf8')])
const classes = text => text.match(/[^\s"'`{}()]+/g) ?? []

// A label inside a shape is not reading text: it centres on the shape.
const LABELS = {
  'calendar.tsx': 'a day and a week number centre in their cell',
  'wheel-menu.tsx': 'an entry centres on the wheel',
  'marker.tsx': 'a separator label centres between its lines',
}

test('reading text is never centred', () => {
  for (const [file, text] of files) {
    if (LABELS[file]) continue
    assert.deepEqual(classes(text).filter(c => /(^|:)text-center$/.test(c)), [], file)
  }
})

test('the labels that centre are still only labels', () => {
  const marker = files.find(([file]) => file === 'marker.tsx')[1]
  assert.deepEqual(classes(marker).filter(c => /(^|:)text-center$/.test(c) && !c.includes('variant=separator')), [])
})

test('lines are never balanced like a centred heading', () => {
  for (const [file, text] of files) {
    assert.deepEqual(classes(text).filter(c => /(^|:)text-balance$/.test(c)), [], file)
  }
})
