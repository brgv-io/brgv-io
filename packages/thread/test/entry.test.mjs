import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const SRC = new URL('../src/', import.meta.url)

/** Every module the file imports or re-exports from, following thread's own files: the files reached and the
 * packages named. */
function graph(path, files = new Set(), packages = new Set()) {
  if (files.has(path)) return { files, packages }
  files.add(path)
  const code = readFileSync(new URL(path, SRC), 'utf8')
  for (const [, from] of code.matchAll(/^(?:import|export)[^'"]*?from\s*['"]([^'"]+)['"]/gm)) {
    if (from.startsWith('./')) graph(from.slice(2), files, packages)
    else packages.add(from)
  }
  return { files, packages }
}

// motifs, cards and tools run in Node import the main entry, so it must stay free of React and DOM code.
test('the main entry reaches no components, no demos and no package but the item contract and zod', () => {
  const { files, packages } = graph('index.ts')
  assert.deepEqual([...packages].sort(), ['@brgv/item', 'zod'])
  assert.deepEqual([...files].filter(file => /^(ui|demos|hooks|lib)\//.test(file)), [])
})
