// Saving, opening and promoting rounds, against a stand-in server that keeps rounds as the real one does: a save with
// an id it holds answers with the round saved the first time. Every call goes through the lab's one client, so what is
// sent and what comes back are held to the menu.
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { LIBRARY, SKY_V1 as SKY } from '@brgv/motifs'
import { emptyRecord, placed, usedBy } from '@brgv/world'
import { DraftStore } from '../src/draft-store.ts'
import { sameRecord } from '../src/drafts.ts'
import { Rounds } from '../src/rounds/rounds.ts'
import { clientOf } from '../src/server/client.ts'

const WORLD = 'dunes'
const STILL = { type: 'image/jpeg', data: Buffer.from('a still').toString('base64') }
const STILL_NAME = `${'a'.repeat(64)}.jpg`
const CHECK = { fps: 60, triangles: 207016, device: 'Mac · Chrome' }

/** A server in memory: rounds and versions of one world. `down` makes every call fail to arrive; `lose` lets the next
 * save arrive and be kept, then loses its answer, as a timeout does; `refuse` names functions it says no to, with why;
 * `hold` (below) keeps back the answer to one call. */
function server() {
  const s = { rounds: [], versions: [], down: false, lose: false, refuse: {}, hold: null, sent: [], clock: Date.parse('2026-12-12T10:00:00Z') }
  const summary = ({ record, ...round }) => round
  const handlers = {
    rounds_list: () => ({ ok: true, rounds: s.rounds.map(summary) }),
    rounds_show: ({ round }) => {
      const found = s.rounds.find(each => each.id === round)
      return found ? { ok: true, round: found } : { ok: false, problems: [`The world ${WORLD} has no round ${round}.`] }
    },
    rounds_save: args => {
      const had = s.rounds.find(each => each.id === args.id)
      if (had) return had.name === args.name ? { ok: true, round: summary(had) } : { ok: false, problems: [`The id ${args.id} already holds another round.`] }
      const round = { id: args.id, world: WORLD, name: args.name, step: args.step, savedBy: 'Bhargav', savedAt: new Date((s.clock += 60_000)).toISOString(), from: args.from, uses: usedBy(args.record), still: args.still ? STILL_NAME : null, check: args.check ?? null, record: args.record }
      s.rounds.unshift(round)
      return { ok: true, round: summary(round) }
    },
    rounds_rename: ({ round, name }) => {
      const found = s.rounds.find(each => each.id === round)
      found.name = name
      return { ok: true, round: summary(found) }
    },
    versions_list: () => ({ ok: true, versions: s.versions }),
    versions_make: ({ round, number }) => {
      if (number !== s.versions.length + 1) return { ok: false, problems: [`The next version of ${WORLD} is v${s.versions.length + 1}, not v${number}.`] }
      const version = { world: WORLD, number, round, madeAt: new Date(s.clock).toISOString(), shipping: 'not shipped', pullRequest: null }
      s.versions.push(version)
      return { ok: true, version }
    },
  }
  s.call = clientOf({
    async send(f, args) {
      if (s.down) throw new TypeError('Load failed')
      s.sent.push([f.name, args])
      const answer = s.refuse[f.name] ? { ok: false, problems: s.refuse[f.name] } : handlers[f.name](args)
      if (s.hold?.name === f.name) {
        const { wait } = s.hold
        s.hold = null
        await wait
      }
      if (f.name === 'rounds_save' && s.lose) {
        s.lose = false
        throw new TypeError('The network connection was lost.')
      }
      return answer
    },
  })
  /** A round an agent saves, straight into the server. */
  s.agentSaves = (name, record) => {
    const round = { id: randomUUID(), world: WORLD, name, step: 'terrain', savedBy: 'Claude Code', savedAt: new Date((s.clock += 60_000)).toISOString(), from: null, uses: usedBy(record), still: null, check: null, record }
    s.rounds.unshift(round)
    return round
  }
  return s
}

/** The next call of `name` is worked out when it arrives, as the server would, and its answer kept back until the
 * answer this gives is called. */
function hold(s, name) {
  let release
  s.hold = { name, wait: new Promise(done => (release = done)) }
  return () => release()
}
/** Lets the calls on their way reach the server. */
const tick = () => new Promise(done => setTimeout(done))

const keeper = () => {
  const kept = new Map()
  return { getItem: key => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value) }
}

/** `whileDrawing` runs as each still is drawn, as if Bhargav did something meanwhile. */
function lab(s, draft = { record: emptyRecord(WORLD), base: null, seen: null, kept: false }, whileDrawing) {
  const store = new DraftStore(draft, { keeper: keeper() })
  let stills = 0
  const rounds = new Rounds(store, { call: s.call, library: LIBRARY, id: randomUUID, still: async () => (stills++, whileDrawing?.(store), { still: STILL, check: CHECK, problems: [] }) })
  return { store, rounds, stills: () => stills }
}

const addSky = store => store.change(record => ({ ...record, terrain: [...record.terrain, placed(SKY)] }))
const saves = s => s.sent.filter(([name]) => name === 'rounds_save').map(([, args]) => args)

test('a round is named, drawn and measured before it is sent, and the draft then starts from it', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  assert.equal(store.state.changed, true)
  const saved = await rounds.save()
  assert.equal(saved.ok, true)
  const [sent] = saves(s)
  assert.equal(sent.name, 'Sky added')
  assert.equal(sent.from, null)
  assert.deepEqual(sent.still, STILL)
  assert.deepEqual(sent.check, CHECK)
  assert.equal(store.state.changed, false)
  assert.equal(store.state.base.id, sent.id)
  assert.equal(rounds.state.rounds[0].id, sent.id)
  // Its own round is not news to it, and once the server lists it, it is the newest round this device has taken in.
  assert.equal(rounds.newer(), null)
  await rounds.refresh()
  assert.equal(store.state.seen, sent.id)
})

test('a save whose answer was lost is sent again as it was, and makes one round', async () => {
  const s = server()
  const { store, rounds, stills } = lab(s)
  addSky(store)
  s.lose = true
  const failed = await rounds.save()
  assert.deepEqual([failed.ok, failed.unreachable], [false, true])
  assert.equal(store.state.changed, true)
  const again = await rounds.retry()
  assert.equal(again.ok, true)
  const [first, second] = saves(s)
  assert.deepEqual(second, first)
  assert.equal(s.rounds.length, 1)
  assert.equal(stills(), 1, 'the still is drawn once')
  assert.equal(store.state.changed, false)
})

test('pressing Save round again after a failure sends the same round while the draft is unchanged', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  s.down = true
  assert.equal((await rounds.save()).unreachable, true)
  assert.notEqual(rounds.state.pending, null)
  s.down = false
  assert.equal((await rounds.save()).ok, true)
  assert.equal(saves(s).length, 1)
  // A new change after that is a new round.
  addSky(store)
  assert.equal((await rounds.save()).ok, true)
  const [one, two] = saves(s)
  assert.notEqual(one.id, two.id)
  assert.equal(two.from, one.id)
  assert.equal(two.name, 'Sky 2 added')
})

test('a refused save says why in the server’s words, keeps the draft, and is not kept for Try again', async () => {
  const s = server()
  s.call = clientOf({ send: async () => ({ ok: false, problems: ["Dunes v5 isn't merged yet."] }) })
  const { store, rounds } = lab(s)
  addSky(store)
  const answer = await rounds.save()
  assert.deepEqual(answer, { ok: false, unreachable: false, problems: ["Dunes v5 isn't merged yet."] })
  assert.equal(rounds.state.pending, null)
  assert.equal(store.state.changed, true)
})

test('a record the check refuses is never sent', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  store.change(record => ({ ...record, terrain: [{ element: 'dunes', version: 1, settings: { nonsense: true } }] }))
  const answer = await rounds.save()
  assert.equal(answer.ok, false)
  assert.ok(answer.problems.length > 0)
  assert.equal(saves(s).length, 0)
})

test('opening a round keeps the changes as "Before opening …" first, and undo takes the Open back', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  await rounds.save()
  const first = rounds.state.rounds[0]
  addSky(store)
  const draft = structuredClone(store.state.record)
  const opened = await rounds.open(first)
  assert.equal(opened.ok, true)
  assert.equal(opened.value.kept.name, 'Before opening “Sky added”')
  const kept = s.rounds.find(each => each.name === 'Before opening “Sky added”')
  assert.deepEqual(kept.record, draft)
  assert.equal(kept.from, first.id)
  assert.equal(store.state.base.id, first.id)
  assert.equal(store.state.changed, false)
  store.undo()
  assert.deepEqual(store.state.record, draft)
  assert.equal(store.state.base.id, kept.id)
  assert.equal(store.state.changed, false)
})

test('opening with no changes keeps no round, and nothing opens when the changes can’t be kept', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  await rounds.save()
  const first = rounds.state.rounds[0]
  const agents = s.agentSaves('Sky · Daylight', { ...emptyRecord(WORLD), terrain: [{ ...placed(SKY), settings: { ...SKY.defaults, light: { ...SKY.defaults.light, day: 0.9 } } }] })
  await rounds.refresh()
  assert.equal(rounds.newer().newest.id, agents.id)
  assert.equal((await rounds.open(rounds.newer().newest)).value.kept, null)
  assert.equal(store.state.base.id, agents.id)
  assert.equal(rounds.newer(), null)
  // Changes, then the server goes away: the Open waits, and the draft stays as it is.
  addSky(store)
  const draft = store.state.record
  s.down = true
  const failed = await rounds.open(first)
  assert.deepEqual([failed.ok, failed.unreachable], [false, true])
  assert.equal(store.state.record, draft)
})

test('a newer round is told until it is opened or passed over', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  await rounds.save()
  await rounds.refresh()
  assert.equal(rounds.newer(), null)
  s.agentSaves('Sky · Sun height', store.state.record)
  s.agentSaves('Sky · Daylight', store.state.record)
  await rounds.refresh()
  assert.deepEqual([rounds.newer().newest.name, rounds.newer().count], ['Sky · Daylight', 2])
  rounds.keepWorking()
  assert.equal(rounds.newer(), null)
  s.down = true
  await rounds.refresh()
  assert.equal(rounds.state.reachable, false)
  assert.equal(rounds.state.rounds.length, 3, 'the last list stays')
})

test('"Make this vN" makes the next version, and a rename reaches the draft', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  await rounds.save()
  const round = rounds.state.rounds[0]
  assert.equal(rounds.nextVersion(), 1)
  const made = await rounds.makeVersion(round.id)
  assert.equal(made.ok, true)
  assert.equal(made.value.number, 1)
  assert.equal(rounds.nextVersion(), 2)
  // Another device made v2 meanwhile: the server refuses this v2, and the list is asked for again.
  s.versions.push({ world: WORLD, number: 2, round: round.id, madeAt: '2026-12-12T10:00:00.000Z', shipping: 'not shipped', pullRequest: null })
  const late = await rounds.makeVersion(round.id)
  assert.equal(late.ok, false)
  assert.equal(rounds.nextVersion(), 3)
  const renamed = await rounds.rename(round.id, 'First sky')
  assert.equal(renamed.ok, true)
  assert.equal(store.state.base.name, 'First sky')
  assert.equal(rounds.state.rounds[0].name, 'First sky')
})

test('Try again on an Open whose "Before opening" answer was lost sends that round again, and makes one', async () => {
  const s = server()
  const { store, rounds, stills } = lab(s)
  addSky(store)
  await rounds.save()
  const first = rounds.state.rounds[0]
  addSky(store)
  s.lose = true
  const failed = await rounds.open(first)
  assert.deepEqual([failed.ok, failed.unreachable], [false, true])
  const again = await rounds.open(first) // the toast's Try again
  assert.equal(again.ok, true)
  const [, keep, keptAgain] = saves(s)
  assert.deepEqual(keptAgain, keep)
  assert.equal(again.value.kept.id, keep.id)
  assert.equal(s.rounds.filter(round => round.name.startsWith('Before opening')).length, 1)
  assert.equal(stills(), 2, 'its still is drawn once')
})

test('a save whose answer was lost is saved once the server lists it, and is no one’s newer round', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  await rounds.save()
  const first = rounds.state.rounds[0]
  addSky(store)
  s.lose = true
  assert.equal((await rounds.save()).unreachable, true)
  const [, lost] = saves(s)
  await rounds.refresh()
  assert.equal(rounds.state.pending, null)
  assert.equal(store.state.base.id, lost.id)
  assert.equal(store.state.changed, false)
  assert.equal(rounds.newer(), null)
  // The toast's Try again answers that it was saved, and sends nothing.
  const again = await rounds.retry(lost.id)
  assert.deepEqual([again.ok, again.value.id], [true, lost.id])
  assert.equal(saves(s).length, 2)
  // Opening another round keeps nothing first: no round holds the same record twice.
  assert.equal((await rounds.open(first)).value.kept, null)
  assert.equal(s.rounds.filter(round => sameRecord(round.record, lost.record)).length, 1)
})

test('a save whose answer was lost and that was renamed since is saved, not refused', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  s.lose = true
  assert.equal((await rounds.save()).unreachable, true)
  s.rounds[0].name = 'Renamed on the phone'
  const again = await rounds.retry()
  assert.deepEqual([again.ok, again.value.name], [true, 'Renamed on the phone'])
  assert.equal(rounds.state.pending, null)
  assert.equal(store.state.base.name, 'Renamed on the phone')
  assert.equal(store.state.changed, false)
  assert.equal(s.rounds.length, 1)
})

test('a draft changed while a round opens is not replaced, and what was kept first stays kept', async () => {
  const s = server()
  let meanwhile = false
  const { store, rounds } = lab(s, undefined, draft => {
    if (!meanwhile) return
    meanwhile = false
    addSky(draft)
  })
  addSky(store)
  await rounds.save()
  const first = rounds.state.rounds[0]
  addSky(store)
  meanwhile = true // a sky is added while the "Before opening" still is drawn
  const opened = await rounds.open(first)
  assert.deepEqual([opened.ok, opened.unreachable], [false, false])
  assert.match(opened.problems.join(' '), /The draft changed while “Sky added” was opening, so nothing was opened\./)
  assert.equal(store.state.record.terrain.length, 3)
  assert.equal(store.state.changed, true)
  assert.ok(s.rounds.some(round => round.name === 'Before opening “Sky added”' && round.record.terrain.length === 2))
  // Open again keeps the rest first, then opens it.
  assert.equal((await rounds.open(first)).ok, true)
  assert.ok(s.rounds.some(round => round.record.terrain.length === 3))
  assert.deepEqual(store.state.record, s.rounds.find(round => round.id === first.id).record)
})

test('a draft changed while a round with nothing to keep first opens is not replaced either', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  await rounds.save()
  s.agentSaves('Empty again', emptyRecord(WORLD))
  await rounds.refresh()
  const release = hold(s, 'rounds_show')
  const opening = rounds.open(rounds.newer().newest)
  await tick()
  addSky(store) // while Opening…
  release()
  const opened = await opening
  assert.deepEqual([opened.ok, opened.unreachable], [false, false])
  assert.equal(store.state.record.terrain.length, 2)
  assert.equal(store.state.changed, true)
  assert.equal(s.rounds.length, 2, 'no round was kept')
})

test('a round saved elsewhere between two lists is told, even when this device saved one since', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  await rounds.save()
  await rounds.refresh()
  s.agentSaves('Sky · Daylight', store.state.record)
  addSky(store)
  await rounds.save()
  await rounds.refresh()
  assert.deepEqual([rounds.newer().newest.name, rounds.newer().count], ['Sky · Daylight', 1])
  rounds.keepWorking()
  assert.equal(rounds.newer(), null)
  // Its own round above the one passed over is taken in as well, once listed.
  await rounds.refresh()
  assert.equal(store.state.seen, rounds.state.rounds[0].id)
})

test('a list asked for before a save, or before a newer list, and answered after it, is let go', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  await rounds.save()
  await rounds.refresh()
  addSky(store)
  // The poll's lists are made before the save, and its answer comes after it.
  let release = hold(s, 'versions_list')
  let poll = rounds.refresh()
  await tick()
  const saved = await rounds.save()
  release()
  await poll
  assert.equal(rounds.state.rounds[0].id, saved.value.id)
  assert.equal(rounds.newer(), null)
  // Of two polls, the later one's list stays when the earlier one answers last.
  release = hold(s, 'versions_list')
  poll = rounds.refresh()
  await tick()
  s.agentSaves('Sky · Daylight', store.state.record)
  await rounds.refresh()
  release()
  await poll
  assert.equal(rounds.newer().newest.name, 'Sky · Daylight')
})

test('a list asked for before a version is made, and answered after it, is let go', async () => {
  const s = server()
  const { store, rounds } = lab(s)
  addSky(store)
  await rounds.save()
  const release = hold(s, 'versions_list')
  const poll = rounds.refresh()
  await tick()
  assert.equal((await rounds.makeVersion(rounds.state.rounds[0].id)).ok, true)
  release()
  await poll
  assert.equal(rounds.nextVersion(), 2)
})

test('a refused list says why until the server gives it', async () => {
  const s = server()
  const { rounds } = lab(s)
  s.refuse = { rounds_list: ["The rounds of dunes can't be read now."] }
  await rounds.refresh()
  assert.equal(rounds.state.reachable, true)
  assert.equal(rounds.state.rounds, null)
  assert.deepEqual(rounds.state.refused, { rounds: ["The rounds of dunes can't be read now."], versions: null })
  s.refuse = { versions_list: ["The versions of dunes can't be read now."] }
  await rounds.refresh()
  assert.deepEqual(rounds.state.rounds, [])
  assert.deepEqual(rounds.state.refused, { rounds: null, versions: ["The versions of dunes can't be read now."] })
  s.refuse = {}
  await rounds.refresh()
  assert.deepEqual(rounds.state.refused, { rounds: null, versions: null })
})
