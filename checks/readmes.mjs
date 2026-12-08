// Writes the tables READMEs take from the code, so each sentence is written in one place: the kinds in the item
// contract's README, from KINDS, and the sections in the README of every package swatch shows, from the package's own
// `sections`. `pnpm readmes`; the packages' tests fail when a table is out of step.
import { readFileSync, writeFileSync } from 'node:fs'
import { withKindsTable, withSectionsTable } from '../packages/item/src/index.ts'
import { PACKAGES } from '../apps/swatch/packages.ts'

function write(name, folder, make) {
  const readme = new URL(`../packages/${folder}/README.md`, import.meta.url)
  const before = readFileSync(readme, 'utf8')
  const after = make(before)
  if (after !== before) writeFileSync(readme, after)
  console.log(`${after === before ? 'unchanged' : 'written  '} ${name}`)
}

write('@brgv/item', 'item', withKindsTable)
for (const pkg of PACKAGES) write(pkg.name, pkg.name.split('/').pop(), readme => withSectionsTable(readme, pkg))
