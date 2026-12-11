import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FUNCTIONS } from '../src/index.ts'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const firstParagraph = readme => readme.replace(/^#[^\n]*\n+/, '').split(/\n\s*\n/)[0].replace(/\s*\n\s*/g, ' ').trim()

test('the README opens with the one sentence package.json says, and says the role', () => {
  const pkg = JSON.parse(read('../package.json'))
  assert.equal(firstParagraph(read('../README.md')), pkg.description)
  assert.ok(read('../README.md').includes(`Role: \`${pkg.brgv.role}\``))
  assert.equal(pkg.brgv.role, 'design-system')
})

test('the README lists every function with who may call it and whether it is safe to repeat', () => {
  const readme = read('../README.md')
  for (const f of FUNCTIONS) {
    const row = readme.split('\n').find(line => line.startsWith(`| \`${f.name}\` |`))
    assert.ok(row, `${f.name} has a row`)
    const cells = row.split('|').map(cell => cell.trim())
    assert.equal(cells[3], f.callers.includes('agent') ? 'owner, agent' : 'owner', `${f.name}: who may call it`)
    assert.equal(cells[4], f.writes.length ? f.writes.join(', ') : 'nothing', `${f.name}: what it writes`)
    assert.ok(cells[5].startsWith(f.safeToRepeat ? 'yes' : 'no'), `${f.name}: safe to repeat`)
  }
})

test('it needs only Zod and @brgv/world: no server, no database client, no keys', () => {
  assert.deepEqual(Object.keys(JSON.parse(read('../package.json')).dependencies).sort(), ['@brgv/world', 'zod'])
})
