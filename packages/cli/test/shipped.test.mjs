/* check world, the part that reads files: the shipped folder, held to its shape and the library, and the element
   versions that can be pruned; and how two pictures are compared. Drawing a still again needs the Mac's GPU, so it is
   tried by hand (README: "check world"), not here. The checkout's own shipped folder is held to the check here, so a
   pull request naming an element version the code does not carry fails in CI too (W-032). */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DUNES_V1, LIBRARY, SKY_V1 } from '@brgv/motifs'
import { placed } from '@brgv/world'
import { ALIKE, alike, differ, drawAgain } from '../src/pictures.ts'
import { prunable, readShipped } from '../src/shipped.ts'

const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const record = { format: 1, world: 'dunes', terrain: [placed(DUNES_V1), placed(SKY_V1)] }
const file = (world = 'dunes', version = 1) => ({ world, version, name: 'Dunes', description: 'Sand under a low sun.', record: { ...record, world } })

/** A checkout in a temporary folder with only a shipped folder, made of the files given. */
function checkout(files) {
  const root = mkdtempSync(join(tmpdir(), 'brgv-shipped-'))
  mkdirSync(join(root, 'packages/world/shipped'), { recursive: true })
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(root, 'packages/world/shipped', name, '..'), { recursive: true })
    writeFileSync(join(root, 'packages/world/shipped', name), typeof content === 'string' || Buffer.isBuffer(content) ? content : JSON.stringify(content))
  }
  return root
}

test('the shipped folder: each version that passes, in today\'s format, and a sentence for anything else in it', t => {
  const root = checkout({
    'README.md': 'Shipped.\n',
    'dunes/v1.json': file(),
    'dunes/v1.png': PNG,
    'dunes/v2.json': { ...file(), version: 1 },
    'dunes/v2.png': PNG,
    'dunes/v3.json': { ...file('dunes', 3), record: { ...record, terrain: [{ ...placed(DUNES_V1), version: 5 }] } },
    'dunes/v3.png': PNG,
    'dunes/v4.json': file('dunes', 4),
    'dunes/v4.png': 'not a picture',
    'dunes/v5.json': '{ nope',
    'dunes/notes.txt': 'hello',
    'Reef/v1.json': file('reef'),
    'stray.json': '{}',
  })
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { problems, versions } = readShipped(root, LIBRARY)
  assert.deepEqual(versions, [{ world: 'dunes', version: 1, file: 'packages/world/shipped/dunes/v1.json', still: 'packages/world/shipped/dunes/v1.png', record }])
  assert.deepEqual(problems, [
    'packages/world/shipped/dunes/v2.json holds dunes v1: a shipped version lies at the place its world and number give.',
    'packages/world/shipped/dunes/v3.json: Dunes v5 isn\'t merged yet: the library\'s latest is Dunes v1.',
    'packages/world/shipped/dunes/v4.json has no still beside it: packages/world/shipped/dunes/v4.png, a PNG, which the picture check draws again (W-016).',
    'packages/world/shipped/dunes/v5.json is not JSON.',
    'packages/world/shipped/dunes/notes.txt is not a shipped version or its still: a world\'s folder holds v<N>.json, each with v<N>.png beside it.',
    'packages/world/shipped/Reef is not a world\'s folder: the shipped folder holds a folder for each world, named by its id, and its README.',
    'packages/world/shipped/stray.json is not a world\'s folder: the shipped folder holds a folder for each world, named by its id, and its README.',
  ])
  assert.deepEqual(readShipped(join(root, 'nowhere'), LIBRARY).problems, ['packages/world/shipped is missing: it is where shipped world versions live.'])
})

test('a shipped file that holds null is a problem in a sentence, and the rest of the folder is still read', t => {
  const root = checkout({ 'dunes/v1.json': 'null', 'dunes/v1.png': PNG, 'dunes/v2.json': file('dunes', 2), 'dunes/v2.png': PNG })
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const { problems, versions } = readShipped(root, LIBRARY)
  assert.deepEqual(versions.map(each => each.version), [2])
  assert.equal(problems.length > 0 && problems.every(problem => problem.startsWith('packages/world/shipped/dunes/v1.json')), true, JSON.stringify(problems))
})

test('an element version can be pruned when it is not the latest and no shipped world uses it; pruned ones are not listed', () => {
  const library = [
    DUNES_V1,
    { ...DUNES_V1, version: 2 },
    { id: 'dunes', name: 'Dunes', version: 3, pruned: true, from: settings => settings },
    { ...DUNES_V1, version: 4 },
    SKY_V1,
    { ...SKY_V1, version: 2 },
  ]
  const shipped = [{ world: 'dunes', version: 1, file: '', still: '', record }]
  assert.deepEqual(prunable(library, shipped), [
    'Dunes v2 can be pruned: it is not the latest, Dunes v4, and no shipped world uses it.',
  ])
  assert.deepEqual(prunable(library, []), [
    'Dunes v1 can be pruned: it is not the latest, Dunes v4, and no shipped world uses it.',
    'Dunes v2 can be pruned: it is not the latest, Dunes v4, and no shipped world uses it.',
    'Sky v1 can be pruned: it is not the latest, Sky v2, and no shipped world uses it.',
  ])
  assert.deepEqual(prunable(LIBRARY, []), [], 'motifs has one version of each element so far')
})

test('two pictures are alike when at most 100 pixels differ, none by more than 1/255', () => {
  const picture = (width, height, colour) => ({ width, height, at: (x, y) => colour(x, y) })
  const grey = picture(40, 40, () => [128, 128, 128])
  assert.deepEqual(differ(grey, grey), { pixels: 0, most: 0 })
  const noise = picture(40, 40, (x, y) => (y === 0 && x < 100 ? [129, 128, 128] : [128, 128, 128]))
  assert.deepEqual(differ(noise, grey), { pixels: 40, most: 1 })
  assert.ok(alike(differ(noise, grey)))
  const brighter = picture(40, 40, (x, y) => (x === 3 && y === 3 ? [128, 130, 128] : [128, 128, 128]))
  assert.deepEqual(differ(brighter, grey), { pixels: 1, most: 2 })
  assert.equal(alike(differ(brighter, grey)), false, 'one pixel by 2/255 is a change, not noise')
  const speckled = picture(40, 40, (x, y) => (y < 3 ? [127, 128, 128] : [128, 128, 128]))
  assert.deepEqual(differ(speckled, grey), { pixels: 120, most: 1 })
  assert.equal(alike(differ(speckled, grey)), false, `more than ${ALIKE.pixels} pixels`)
})

test('with nothing shipped, the picture check draws nothing and needs nothing', async () => {
  assert.deepEqual(await drawAgain(join(ROOT, 'nowhere'), []), { problems: [], drawn: [] })
})

test("the checkout's own shipped folder passes the check that needs no GPU, with motifs' library", () => {
  assert.deepEqual(readShipped(ROOT, LIBRARY).problems, [])
})
