import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { firstParagraph } from '@brgv/item'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')

test('the README opens with the one sentence package.json says, and says the role', () => {
  const pkg = JSON.parse(read('../package.json'))
  assert.equal(firstParagraph(read('../README.md')), pkg.description)
  assert.ok(read('../README.md').includes(`Role: \`${pkg.brgv.role}\``))
  assert.equal(pkg.brgv.role, 'design-system')
})

test('it does not import the library: motifs imports this package, never the other way round', () => {
  const pkg = JSON.parse(read('../package.json'))
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), ['@brgv/item', 'zod'])
})
