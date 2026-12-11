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
  assert.deepEqual(Object.keys(pkg.dependencies).sort(), ['@brgv/item', '@brgv/loom', 'zod'])
})

test('reading a record, checking one and reading the contract load no drawing: loom is only ever reached from the drawing\'s own entry', () => {
  const pkg = JSON.parse(read('../package.json'))
  assert.deepEqual(pkg.exports, { '.': './src/index.ts', './draw': './src/draw.ts' })
  const loads = file => [...read(`../src/${file}`).matchAll(/^(import|export)(?! type)[^\n]*from '([^']+)'/gm)].map(found => found[2])
  const seen = new Set()
  const reach = file => {
    if (seen.has(file)) return
    seen.add(file)
    for (const from of loads(file)) if (from.startsWith('./')) reach(from.slice(2))
  }
  reach('index.ts')
  assert.ok(seen.has('stack.ts') && seen.has('check.ts') && seen.has('element.ts'))
  assert.equal(seen.has('draw.ts'), false)
  for (const file of seen) for (const from of loads(file)) assert.ok(from.startsWith('./') || ['zod', '@brgv/item'].includes(from), `${file} loads ${from}`)
  assert.ok(loads('draw.ts').includes('@brgv/loom'))
})
