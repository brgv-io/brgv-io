import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

// One Muted (`src/rules.ts`, "one-muted"): quiet words and icons take `muted-foreground`, never a faded copy of another
// colour, and the one fade is half strength, for what cannot be used yet. Components as the CLI adds them come with
// grey at 60, 70 and 90 per cent; these catch them.
const UI = new URL('../src/ui/', import.meta.url)
const files = readdirSync(UI).filter(file => file.endsWith('.tsx')).map(file => [file, readFileSync(new URL(file, UI), 'utf8')])
const classes = text => text.match(/[^\s"'`{}()]+/g) ?? []

test('words and icons are never a faded colour', () => {
  for (const [file, text] of files) {
    const wrong = classes(text).filter(c => /(^|:)(text|placeholder|fill|stroke|caret|decoration)-(?!border|input|ring)[a-z-]+\/\d+$/.test(c))
    assert.deepEqual(wrong, [], file)
  }
})

test('the one fade is half strength', () => {
  for (const [file, text] of files) {
    assert.deepEqual(classes(text).filter(c => /(^|:)opacity-\d+$/.test(c) && !/opacity-(0|50|100)$/.test(c)), [], file)
  }
})
