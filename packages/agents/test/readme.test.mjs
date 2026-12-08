import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { firstParagraph, withSectionsTable } from '@brgv/item'
import * as pkg from '../src/package.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the package says what it is in one sentence, the one its package.json and its README open with', () => {
  assert.equal(pkg.says, JSON.parse(read('../package.json')).description)
  assert.equal(firstParagraph(read('../README.md')), pkg.says)
})

test('its README lists its sections as the package says them (run `pnpm readmes`)', () => {
  const readme = read('../README.md')
  assert.equal(readme, withSectionsTable(readme, pkg))
})
