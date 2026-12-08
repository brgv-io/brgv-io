import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { ROLES, packagesOf, readmeProblems, roleOf, roleProblems } from '../src/roles.ts'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const packages = packagesOf(ROOT)

test('every package of the workspace, the top included, declares one of the three roles', () => {
  assert.deepEqual(Object.keys(ROLES), ['design-system', 'rules', 'app'])
  assert.deepEqual(roleProblems(packages), [])
  const paths = packages.map(p => p.path)
  for (const path of ['.', 'packages/thread', 'packages/item', 'packages/cli', 'apps/swatch', 'apps/web', 'apps/me']) assert.ok(paths.includes(path), path)
})

test('tokens, components and the 3D world are the design system; the contract and the command are rules; the sites are apps', () => {
  const role = Object.fromEntries(packages.map(p => [p.path, p.declared]))
  for (const path of ['packages/thread', 'packages/logo', 'packages/agents', 'packages/motifs', 'packages/cards', 'packages/loom', 'apps/swatch']) assert.equal(role[path], 'design-system', path)
  for (const path of ['.', 'packages/item', 'packages/cli']) assert.equal(role[path], 'rules', path)
  for (const path of ['apps/web', 'apps/me']) assert.equal(role[path], 'app', path)
})

test('every package has a README that opens with its one sentence and says its role', () => {
  assert.deepEqual(readmeProblems(ROOT, packages), [])
  for (const p of packages) assert.ok(p.description && !/\.\s+[A-Z]/.test(p.description), `${p.name}: its description is one sentence`)
})

test("a file takes its innermost package's role", () => {
  assert.equal(roleOf(packages, 'packages/thread/src/tokens.ts'), 'design-system')
  assert.equal(roleOf(packages, 'apps/web/app/page.tsx'), 'app')
  assert.equal(roleOf(packages, 'packages/cli/src/rules.ts'), 'rules')
  assert.equal(roleOf(packages, 'checks/swatch.mjs'), 'rules')
  assert.equal(roleOf(packages, 'apps/webby/page.tsx'), 'rules', 'a folder that only starts like a package is not in it')
})

test('a package with no role, or an unknown one, fails the check and holds its files as rules', () => {
  const made = [
    { name: 'top', path: '.', declared: 'rules' },
    { name: 'site', path: 'apps/site', declared: undefined },
    { name: 'odd', path: 'apps/odd', declared: 'free' },
  ]
  assert.deepEqual(roleProblems(made), [
    'site (apps/site) declares no role: give its package.json "brgv": { "role": … }, one of design-system, rules, app.',
    'odd (apps/odd) declares the role "free", which is not one of design-system, rules, app.',
  ])
  assert.equal(roleOf(made, 'apps/site/page.tsx'), 'rules')
  assert.equal(roleOf(made, 'apps/odd/page.tsx'), 'rules')
})
