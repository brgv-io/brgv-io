import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

// The brand's motion (`src/rules.ts`, "arrival"): a layer that takes over part of the screen arrives with echoes through
// `useArrive`; quick answers to a press only fade. Components copied from shadcn come zooming and sliding in.
const UI = new URL('../src/ui/', import.meta.url)
const files = Object.fromEntries(readdirSync(UI).filter(file => file.endsWith('.tsx')).map(file => [file, readFileSync(new URL(file, UI), 'utf8')]))

test('nothing zooms in or slides in by itself', () => {
  for (const [file, text] of Object.entries(files)) {
    assert.deepEqual(text.match(/[^\s"'`]*(zoom-(in|out)-\d+|slide-in-from-[a-z]+-\d+)/g) ?? [], [], file)
  }
})

test('dialogs and sheets arrive with echoes', () => {
  for (const file of ['dialog.tsx', 'alert-dialog.tsx', 'sheet.tsx']) {
    assert.match(files[file], /useArrive\(/, file)
    assert.match(files[file], /ref=\{arrived\}/, file)
  }
})
