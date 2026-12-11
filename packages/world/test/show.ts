/* Shows the record's check at work, on a made-up library: `node packages/world/test/show.ts` from the repository's
   top. One record passes; the others each fail in one of the ways the check names. */
import { check, emptyRecord, placed, type WorldRecord } from '../src/index.ts'
import { DUNES, LIBRARY, SAND, SKY } from './library.ts'

const good: WorldRecord = { ...emptyRecord('dunes'), terrain: [placed(DUNES), placed(SAND), placed(SKY)] }

const records: readonly (readonly [string, unknown])[] = [
  ['Dunes v4, then Sand, then Sky', good],
  ['Sand before Dunes', { ...good, terrain: [placed(SAND), placed(DUNES)] }],
  ['Dunes v5, which no one has merged', { ...good, terrain: [{ ...placed(DUNES), version: 5 }] }],
  ['Dunes v2, which was pruned', { ...good, terrain: [{ ...placed(DUNES), version: 2 }] }],
  ['seven blobs, where Dunes takes six', { ...good, terrain: [{ ...placed(DUNES), settings: { ...DUNES.defaults, blobs: { count: 7, seed: 1 } } }] }],
]

for (const [says, record] of records) {
  const { ok, problems } = check(record, LIBRARY)
  console.log(`${ok ? '✓' : '✗'} ${says}`)
  for (const problem of problems) console.log(`    ${problem}`)
}
