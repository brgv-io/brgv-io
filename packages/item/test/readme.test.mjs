import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { firstParagraph, withKindsTable } from '../src/index.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the README opens with the package.json description, and lists every kind as KINDS says it (run `pnpm readmes`)', () => {
  const readme = read('../README.md')
  assert.equal(firstParagraph(readme), JSON.parse(read('../package.json')).description)
  assert.equal(readme, withKindsTable(readme))
})
