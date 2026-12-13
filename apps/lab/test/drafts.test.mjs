// The draft on the device: what it keeps with the record, and how undo takes back an Open.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SKY_V1 as SKY } from '@brgv/motifs'
import { emptyRecord, placed } from '@brgv/world'
import { DraftStore } from '../src/draft-store.ts'
import { hasChanges, readDraft, sameRecord, writeDraft } from '../src/drafts.ts'

const keeper = () => {
  const kept = new Map()
  return { kept, getItem: key => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) }
}
const withSky = world => ({ ...emptyRecord(world), terrain: [placed(SKY)] })
const round = (id, name, record) => ({ id, name, record })

test('a draft keeps the round it started from and the newest round seen', () => {
  const k = keeper()
  const base = round('a1', 'Sky added', withSky('dunes'))
  assert.equal(writeDraft({ record: withSky('dunes'), base, seen: 'a1' }, undefined, k), true)
  const read = readDraft('dunes', k)
  assert.equal(read.kept, true)
  assert.deepEqual(read.base, base)
  assert.equal(read.seen, 'a1')
  assert.equal(hasChanges(read), false)
})

test('a draft stored before rounds existed still opens, with no round to start from', () => {
  const k = keeper()
  k.setItem('brgv-lab:draft:dunes', JSON.stringify({ record: withSky('dunes'), changedAt: '2026-12-11T09:00:00.000Z' }))
  const read = readDraft('dunes', k)
  assert.equal(read.kept, true)
  assert.equal(read.base, null)
  assert.equal(read.seen, null)
  assert.equal(hasChanges(read), true)
})

test('a device that keeps nothing says so', () => {
  const read = readDraft('dunes', keeper())
  assert.equal(read.kept, false)
  assert.deepEqual(read.record, emptyRecord('dunes'))
})

test('records are the same whatever order their keys are in', () => {
  assert.equal(sameRecord({ a: 1, b: { c: [1, 2] } }, { b: { c: [1, 2] }, a: 1 }), true)
  assert.equal(sameRecord({ a: 1 }, { a: 1, b: 2 }), false)
  assert.equal(sameRecord([1, 2], [2, 1]), false)
})

test('undo takes back an Open, and the draft starts from the round that kept it', () => {
  const k = keeper()
  const first = round('a1', 'Sky added', withSky('dunes'))
  const store = new DraftStore({ record: first.record, base: first, seen: 'a1', kept: true }, { keeper: k })
  store.change(record => ({ ...record, terrain: [...record.terrain, placed(SKY)] }))
  assert.equal(store.state.changed, true)
  const draftBefore = store.state.record
  // The changes were saved as "Before opening …", then an older round was opened.
  const kept = round('b2', 'Before opening “Old”', draftBefore)
  store.saved(kept)
  assert.equal(store.state.changed, false)
  const old = round('o0', 'Old', emptyRecord('dunes'))
  store.open(old, store.state.base, null)
  assert.deepEqual(store.state.record, old.record)
  assert.equal(store.state.base.id, 'o0')
  // Saving is not taking in rounds saved elsewhere, and this Open names none: the newest round seen stays.
  assert.equal(store.state.seen, 'a1')
  store.undo()
  assert.ok(sameRecord(store.state.record, draftBefore))
  assert.equal(store.state.base.id, 'b2')
  assert.equal(store.state.changed, false)
  store.redo()
  assert.equal(store.state.base.id, 'o0')
  // Every step was written to the device.
  assert.equal(readDraft('dunes', k).base.id, 'o0')
})

test('a renamed round is renamed where the draft keeps it, in its steps too', () => {
  const first = round('a1', 'Sky added', withSky('dunes'))
  const store = new DraftStore({ record: first.record, base: first, seen: 'a1', kept: true }, { keeper: keeper() })
  store.open(round('o0', 'Old', emptyRecord('dunes')), first, 'o0')
  store.renamed('a1', 'First sky')
  store.undo()
  assert.equal(store.state.base.name, 'First sky')
})

test('a stored draft that can’t be read stays until the first change, even when a round is seen', () => {
  const k = keeper()
  const unreadable = JSON.stringify({ record: { world: 'dunes', format: 999 } })
  k.setItem('brgv-lab:draft:dunes', unreadable)
  const store = new DraftStore(readDraft('dunes', k), { keeper: k })
  assert.ok(store.state.problems)
  store.see('a1')
  assert.equal(store.state.seen, 'a1')
  assert.equal(k.kept.get('brgv-lab:draft:dunes'), unreadable)
  assert.ok(store.state.problems)
  store.change(record => ({ ...record, terrain: [placed(SKY)] }))
  assert.equal(store.state.problems, undefined)
  assert.equal(readDraft('dunes', k).seen, 'a1')
})

test('an Open’s own step is told from the last step, through undo, redo and the most steps kept', () => {
  const addSky = record => ({ ...record, terrain: [...record.terrain, placed(SKY)] })
  const store = new DraftStore({ record: emptyRecord('dunes'), base: null, seen: null, kept: false }, { keeper: keeper() })
  store.change(addSky)
  const opened = store.open(round('o0', 'Old', emptyRecord('dunes')), null, null)
  assert.equal(store.isLast(opened), true)
  store.undo()
  assert.equal(store.isLast(opened), false)
  store.redo()
  assert.equal(store.isLast(opened), true)
  // Undone, then a change: as many steps back as when it was opened, and none of them the Open.
  const steps = store.state.past.length
  store.undo()
  store.change(addSky)
  assert.equal(store.state.past.length, steps)
  assert.equal(store.isLast(opened), false)
  // With as many steps back as are kept, a change after the Open keeps the count as it was.
  const full = new DraftStore({ record: emptyRecord('dunes'), base: null, seen: null, kept: false }, { keeper: keeper() })
  for (let i = 0; i < 200; i++) full.change(addSky)
  const last = full.open(round('o0', 'Old', emptyRecord('dunes')), null, null)
  full.change(addSky)
  assert.equal(full.state.past.length, 200)
  assert.equal(full.isLast(last), false)
})
