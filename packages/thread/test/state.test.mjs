import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

// Blue is the one colour of state (`src/rules.ts`, "blue-is-state"). Components as the CLI adds them come
// with a faded grey halo for focus and white or grey for what is chosen; these catch them.
const UI = new URL('../src/ui/', import.meta.url)
const files = readdirSync(UI).filter(file => file.endsWith('.tsx')).map(file => [file, readFileSync(new URL(file, UI), 'utf8')])
const classes = text => text.match(/[^\s"'`{}()]+/g) ?? []

test('focus is a blue edge at full strength, never a faded halo', () => {
  for (const [file, text] of files) {
    const wrong = classes(text).filter(c => /(^|:)ring-ring\/\d+$/.test(c) || (/(focus|focused|active=true)/.test(c) && /:ring-(3|\[3px\])$/.test(c)))
    assert.deepEqual(wrong, [], file)
  }
})

test('what is chosen is filled with the selected colour, not primary, muted or accent', () => {
  const chosen = /(checked|data-active|aria-pressed|state=on|selected-single|range-start|range-end)[^:]*:(bg|text|border)-(primary|muted|accent|background|sidebar-accent)\b/
  for (const [file, text] of files) {
    assert.deepEqual(classes(text).filter(c => chosen.test(c) && !c.includes('variant=line')), [], file)
  }
})
