/* The world commands, run as an agent runs them, on a checkout in a temporary folder (BRGV_ROOT), against a stand-in
   for brgv.io's server: it keeps rounds in memory, answers as the menu says, and draws a "picture" of what it is
   asked. The real server is tried in apps/server's tests, and the two together by hand (README: "World commands"). */
import { test, after, before } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CALLER_HEADER, functionNamed, routeOf } from '@brgv/api'
import { DUNES_V1, SKY_V1 } from '@brgv/motifs'
import { nameFor } from '../src/commands/world.ts'

const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url))
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

const recordOf = (height = DUNES_V1.defaults.dunes.height) => ({
  format: 1,
  world: 'dunes',
  terrain: [
    { element: 'dunes', version: 1, settings: { ...structuredClone(DUNES_V1.defaults), dunes: { ...DUNES_V1.defaults.dunes, height } } },
    { element: 'sky', version: 1, settings: structuredClone(SKY_V1.defaults) },
  ],
})

/** brgv.io's server, standing in: rounds_list, rounds_show, rounds_save and world_still, with what each was sent. */
function standIn() {
  const s = { rounds: [], sent: [], callers: [], loseNext: false, refuseNext: undefined, refuseWith: 422, drawing: true }
  const answers = {
    rounds_list: ({ world }) => (world === 'dunes' ? { ok: true, rounds: s.rounds.map(({ record, ...summary }) => summary) } : [404, { ok: false, problems: [`There is no world ${world}.`] }]),
    rounds_show: ({ world, round }) => {
      const found = s.rounds.find(r => r.id === round && r.world === world)
      return found ? { ok: true, round: found } : [404, { ok: false, problems: [`The world ${world} has no round ${round}.`] }]
    },
    rounds_save: (args, caller) => {
      if (s.refuseNext) return [s.refuseWith, { ok: false, problems: [s.refuseNext] }]
      const saved = s.rounds.find(r => r.id === args.id)
      // The same round again is answered with the one saved; another round under its id is refused, as the server does.
      if (saved && (saved.name !== args.name || JSON.stringify(saved.record) !== JSON.stringify(args.record))) return [409, { ok: false, problems: [`The id ${args.id} already holds another round: a new round needs a new id.`] }]
      if (saved) return { ok: true, round: (({ record, ...summary }) => summary)(saved) }
      const round = { id: args.id, world: args.world, name: args.name, step: args.step, savedBy: caller, savedAt: new Date(Date.parse('2026-12-12T09:00:00Z') + s.rounds.length * 1000).toISOString(), from: args.from, uses: [{ element: 'dunes', version: 1 }, { element: 'sky', version: 1 }], still: null, check: null, record: args.record }
      s.rounds.unshift(round)
      return { ok: true, round: (({ record, ...summary }) => summary)(round) }
    },
    world_still: ({ source, view }) => {
      if (!s.drawing) return [503, { ok: false, problems: ['The still renderer cannot be reached.'] }]
      const record = source.kind === 'record' ? source.record : s.rounds.find(r => r.id === source.round).record
      const bytes = Buffer.concat([PNG, createHash('sha256').update(JSON.stringify([record, view])).digest()])
      return { ok: true, picture: { type: 'image/png', data: bytes.toString('base64') }, numbers: { triangles: 207016, buildMs: 30.5, frameMs: 0.6 } }
    },
  }
  const server = createServer((request, response) => {
    let body = ''
    request.on('data', chunk => (body += chunk))
    request.on('end', () => {
      const name = Object.keys(answers).find(n => routeOf({ name: n }) === request.url)
      const args = JSON.parse(body)
      const caller = request.headers[CALLER_HEADER]
      s.sent.push({ name, args })
      s.callers.push(caller)
      const f = functionNamed(name)
      assert.ok(f.args.safeParse(args).success, `${name}'s arguments fit the menu: ${body}`)
      const answered = answers[name](args, caller)
      const [status, answer] = Array.isArray(answered) ? answered : [200, answered]
      if (name === 'rounds_save' && s.loseNext) {
        s.loseNext = false
        return response.destroy()
      }
      if (name === 'rounds_save') [s.refuseNext, s.refuseWith] = [undefined, 422]
      response.writeHead(status, { 'content-type': 'application/json' })
      response.end(JSON.stringify(answer))
    })
  })
  return { s, server }
}

let root
let stand
let address
before(async () => {
  root = mkdtempSync(join(tmpdir(), 'brgv-world-'))
  stand = standIn()
  await new Promise(done => stand.server.listen(0, '127.0.0.1', done))
  address = `http://127.0.0.1:${stand.server.address().port}`
  stand.s.rounds.push({ id: randomUUID(), world: 'dunes', name: 'Dunes · Blobs', step: 'terrain', savedBy: 'Bhargav', savedAt: '2026-12-11T09:00:00.000Z', from: null, uses: [{ element: 'dunes', version: 1 }, { element: 'sky', version: 1 }], still: null, check: null, record: recordOf() })
})
after(() => {
  stand.server.close()
  rmSync(root, { recursive: true, force: true })
})

/** Runs brgv as an agent runs it, with --json, and reads its answer. Not spawnSync: the stand-in answers in this process. */
function brgv(args, env = {}) {
  return new Promise(done => {
    const child = spawn(process.execPath, [MAIN, ...args, '--json'], { env: { ...process.env, BRGV_ROOT: root, BRGV_SERVER: address, BRGV_CALLER: '', ...env }, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    child.stdout.on('data', chunk => (out += chunk))
    child.stderr.on('data', chunk => (err += chunk))
    child.on('close', code => done({ code, answer: out ? JSON.parse(out) : undefined, stderr: err }))
  })
}

const draft = () => JSON.parse(readFileSync(join(root, '.brgv/worlds/dunes.json'), 'utf8'))

test('world open starts a draft from the newest round, notes which, and git ignores the folder it is in', async () => {
  const { code, answer } = await brgv(['world', 'open', 'dunes'])
  assert.equal(code, 0, JSON.stringify(answer))
  const [newest] = stand.s.rounds
  assert.deepEqual(answer.from, { id: newest.id, name: 'Dunes · Blobs', savedBy: 'Bhargav', savedAt: newest.savedAt })
  assert.deepEqual([answer.changed, answer.file, answer.uses], [true, '.brgv/worlds/dunes.json', ['Dunes v1', 'Sky v1']])
  assert.deepEqual(draft(), { world: 'dunes', from: newest.id, opened: newest.record, record: newest.record })
  assert.match(readFileSync(join(root, '.brgv/.gitignore'), 'utf8'), /^\*$/m)
  assert.equal((await brgv(['world', 'open', 'dunes'])).answer.changed, false, 'the same round again changes nothing')
  assert.deepEqual(stand.s.callers.at(-1), 'Claude Code', 'an agent calls under its own name: Claude Code unless BRGV_CALLER says')
  const nowhere = await brgv(['world', 'open', 'reef'])
  assert.deepEqual([nowhere.code, nowhere.answer.problems], [1, ['There is no world reef.']])
})

test('world set changes one value, held to the check, and nothing is written when it fails', async () => {
  const set = await brgv(['world', 'set', 'dunes', 'terrain.0.settings.dunes.height', '30'])
  assert.equal(set.code, 0, JSON.stringify(set.answer))
  assert.deepEqual([set.answer.changed, set.answer.was, set.answer.now], [true, DUNES_V1.defaults.dunes.height, 30])
  assert.equal(draft().record.terrain[0].settings.dunes.height, 30)
  assert.equal((await brgv(['world', 'set', 'dunes', 'terrain.0.settings.dunes.height', '30'])).answer.changed, false)
  const before = readFileSync(join(root, '.brgv/worlds/dunes.json'), 'utf8')
  const refusals = {
    'terrain.0.settings.dunes.height=400': 'Dunes v1: the setting "dunes.height" must be at most 40.',
    'terrain.0.settings.dunes.height=tall': 'Dunes v1: the setting "dunes.height" must be a number.',
    'terrain.5.settings.dunes.height=3': 'The record has no "terrain.5": its "terrain" holds 2, counted from 0.',
    'terrain.0.settings.waves=3': 'Dunes v1 has no setting called "waves".',
    'terrain.0.version=2': "Dunes v2 isn't merged yet: the library's latest is Dunes v1.",
    'world=reef': 'A draft\'s record stays its world\'s: its "world" is dunes.',
    'terrain.dunes=1': 'The record\'s "terrain" is a list: give a place in it, counted from 0, not "dunes".',
  }
  for (const [given, says] of Object.entries(refusals)) {
    const [path, value] = given.split('=')
    const { code, answer } = await brgv(['world', 'set', 'dunes', path, value])
    assert.equal(code, 1, given)
    assert.ok(answer.problems.includes(says), `${given}: ${JSON.stringify(answer.problems)}`)
  }
  assert.equal(readFileSync(join(root, '.brgv/worlds/dunes.json'), 'utf8'), before, 'nothing written')
  const reopen = await brgv(['world', 'open', 'dunes'])
  assert.deepEqual(reopen.answer.problems, ['The draft of dunes has changes not saved as a round: save them with brgv world round save dunes, or remove .brgv/worlds/dunes.json to start again.'])
})

test('world set takes a negative number typed by hand as a value, and a value given as JSON as it is', async () => {
  const turned = await brgv(['world', 'set', 'dunes', 'terrain.1.settings.light.turn', '-45'])
  assert.equal(turned.code, 0, JSON.stringify(turned.answer))
  assert.equal(draft().record.terrain[1].settings.light.turn, -45)
  const height = (value) => brgv(['world', 'set', '--json', JSON.stringify({ world: 'dunes', path: 'terrain.0.settings.dunes.height', value })])
  const text = await height('12')
  assert.equal(text.code, 1)
  assert.ok(text.answer.problems.includes('Dunes v1: the setting "dunes.height" must be a number.'), JSON.stringify(text.answer.problems))
  assert.deepEqual([(await height(12)).answer.now, draft().record.terrain[0].settings.dunes.height], [12, 12])
  // As the tests after this one found it.
  assert.equal((await height(30)).code, 0)
  assert.equal((await brgv(['world', 'set', 'dunes', 'terrain.1.settings.light.turn', String(SKY_V1.defaults.light.turn)])).code, 0)
})

test('world still has the server draw the draft, from the top or one element at a stage, and saves the PNG', async () => {
  const top = await brgv(['world', 'still', 'dunes', '--view', 'top'])
  assert.equal(top.code, 0, JSON.stringify(top.answer))
  assert.match(top.answer.file, /^\.brgv\/stills\/dunes-top-[0-9a-f]{12}\.png$/)
  assert.deepEqual(readFileSync(join(root, top.answer.file)).subarray(0, 8), PNG)
  assert.deepEqual(top.answer.numbers, { triangles: 207016, buildMs: 30.5, frameMs: 0.6 })
  assert.deepEqual(stand.s.sent.at(-1), { name: 'world_still', args: { source: { kind: 'record', record: draft().record }, view: { kind: 'top' } } })
  const crests = await brgv(['world', 'still', 'dunes', '--view', 'element', 'dunes', '--stage', 'crests'])
  assert.equal(crests.code, 0, JSON.stringify(crests.answer))
  assert.deepEqual(crests.answer.view, { kind: 'element', at: 0, stage: 'crests' })
  assert.match(crests.answer.file, /^\.brgv\/stills\/dunes-0-crests-[0-9a-f]{12}\.png$/)
  assert.deepEqual((await brgv(['world', 'still', 'dunes', '--view', 'element', '1', '--stage', 'haze'])).answer.view, { kind: 'element', at: 1, stage: 'haze' })
  assert.deepEqual((await brgv(['world', 'still', 'dunes', '--view', 'element', 'sand', '--stage', 'grains'])).answer.problems, ['The draft of dunes has no sand in Terrain: it holds dunes, sky.'])
  assert.deepEqual((await brgv(['world', 'still', 'dunes', '--view', 'element', 'dunes'])).answer.problems, ['The argument "stage" must be given for the element view: the stage to draw it at, such as crests.'])
  stand.s.drawing = false
  const down = await brgv(['world', 'still', 'dunes'])
  stand.s.drawing = true
  assert.deepEqual([down.code, down.answer.problems], [1, ['The still renderer cannot be reached.']])
})

test('world round save sends the draft as a round under the agent\'s name, named from what changed, with its still', async () => {
  const sent = stand.s.sent.length
  const from = draft().from
  const { code, answer } = await brgv(['world', 'round', 'save', 'dunes'])
  assert.equal(code, 0, JSON.stringify(answer))
  assert.equal(answer.saved, true)
  assert.deepEqual([answer.round.name, answer.round.savedBy, answer.round.from], ['Dunes · Dunes', 'Claude Code', from])
  const [save, drawn] = stand.s.sent.slice(sent)
  assert.deepEqual(save.args, { world: 'dunes', id: answer.round.id, name: 'Dunes · Dunes', step: 'terrain', from, record: draft().record })
  assert.deepEqual(drawn.args, { source: { kind: 'round', world: 'dunes', round: answer.round.id }, view: { kind: 'top' } })
  assert.match(answer.still, /^\.brgv\/stills\/dunes-top-[0-9a-f]{12}\.png$/)
  assert.deepEqual([draft().from, draft().saving], [answer.round.id, undefined], 'the draft now starts from the round it was saved as')
  const again = await brgv(['world', 'round', 'save', 'dunes'])
  assert.deepEqual([again.code, again.answer.saved], [0, false], 'nothing changed since: nothing is saved')
})

test('a round whose answer was lost is sent again with the same id, so a retry never makes two', async () => {
  assert.equal((await brgv(['world', 'set', 'dunes', 'terrain.1.settings.light.day', '0.5'])).code, 0)
  const count = stand.s.rounds.length
  stand.s.loseNext = true
  const lost = await brgv(['world', 'round', 'save', 'dunes', 'Brighter'])
  assert.equal(lost.code, 1)
  const id = draft().saving.id
  assert.match(lost.answer.problems.at(-1), new RegExp(`^The draft keeps the round's id, ${id}: brgv world round save dunes again sends the same round, and never makes two\\.$`))
  assert.equal(stand.s.rounds.length, count + 1, 'the server saved it; only its answer was lost')
  assert.match((await brgv(['world', 'set', 'dunes', 'terrain.0.settings.dunes.height', '5'])).answer.problems[0], /^A round of dunes was being saved from this draft and is not known to be saved/)
  assert.match((await brgv(['world', 'round', 'save', 'dunes', 'Another name'])).answer.problems[0], /is being saved from this draft as "Brighter"/)
  const retry = await brgv(['world', 'round', 'save', 'dunes'])
  assert.equal(retry.code, 0, JSON.stringify(retry.answer))
  assert.deepEqual([retry.answer.round.id, retry.answer.round.name], [id, 'Brighter'])
  assert.equal(stand.s.rounds.length, count + 1, 'one round, not two')
})

test('a refused round leaves the draft to change and save again; a still that cannot be drawn does not stop a round', async () => {
  await brgv(['world', 'set', 'dunes', 'terrain.0.settings.crests.rise', '3'])
  stand.s.refuseNext = 'The world dunes is archived.'
  const refused = await brgv(['world', 'round', 'save', 'dunes'])
  assert.deepEqual([refused.code, refused.answer.problems], [1, ['The world dunes is archived.']])
  assert.equal(draft().saving, undefined)
  stand.s.drawing = false
  const saved = await brgv(['world', 'round', 'save', 'dunes'])
  stand.s.drawing = true
  assert.equal(saved.code, 0)
  assert.deepEqual([saved.answer.round.name, saved.answer.still], ['Dunes · Crests and troughs', null])
  assert.deepEqual(saved.answer.warnings, ['The round is saved, and its still could not be drawn now: The still renderer cannot be reached. The server draws it once its renderer can.'])
})

test('a round the server cannot save now keeps its id; a retry of a round renamed in the lab since is that round', async () => {
  assert.equal((await brgv(['world', 'set', 'dunes', 'terrain.1.settings.light.day', '0.6'])).code, 0)
  const count = stand.s.rounds.length
  Object.assign(stand.s, { refuseNext: 'The database cannot be reached right now, so nothing was read or saved.', refuseWith: 503 })
  const down = await brgv(['world', 'round', 'save', 'dunes', 'Later'])
  const { id } = draft().saving
  assert.deepEqual([down.code, down.answer.problems], [1, ['The database cannot be reached right now, so nothing was read or saved.', `The draft keeps the round's id, ${id}: brgv world round save dunes again sends the same round, and never makes two.`]])
  assert.equal(stand.s.rounds.length, count, 'nothing is saved yet')
  stand.s.loseNext = true
  assert.equal((await brgv(['world', 'round', 'save', 'dunes'])).code, 1)
  assert.equal(draft().saving.id, id, 'the answer was lost: the id is kept')
  stand.s.rounds.find(round => round.id === id).name = 'Renamed in the lab'
  const retry = await brgv(['world', 'round', 'save', 'dunes'])
  assert.equal(retry.code, 0, JSON.stringify(retry.answer))
  assert.deepEqual([retry.answer.saved, retry.answer.round.id, retry.answer.round.name], [true, id, 'Renamed in the lab'])
  assert.deepEqual(stand.s.sent.slice(-3).map(sent => sent.name), ['rounds_save', 'rounds_show', 'world_still'], 'the round under the taken id is looked at')
  assert.deepEqual([draft().from, draft().saving], [id, undefined])
  assert.equal(stand.s.rounds.length, count + 1, 'one round, not two')

  // An id that holds another record is not this round: the draft lets the id go, and the next save makes a new one.
  assert.equal((await brgv(['world', 'set', 'dunes', 'terrain.1.settings.light.day', '0.7'])).code, 0)
  stand.s.loseNext = true
  await brgv(['world', 'round', 'save', 'dunes'])
  const other = draft().saving.id
  stand.s.rounds.find(round => round.id === other).record = recordOf(5)
  const taken = await brgv(['world', 'round', 'save', 'dunes'])
  assert.deepEqual([taken.code, taken.answer.problems], [1, [`The id ${other} already holds another round: a new round needs a new id.`]])
  assert.equal(draft().saving, undefined)
})

test("an agent calls under its own name, never the owner's, and a server out of reach is said plainly", async () => {
  const owner = await brgv(['world', 'still', 'dunes'], { BRGV_CALLER: 'Bhargav' })
  assert.deepEqual(owner.answer.problems, ['BRGV_CALLER may not be Bhargav: the world commands are an agent\'s ways in, and call under the agent\'s own name (W-031).'])
  await brgv(['world', 'still', 'dunes'], { BRGV_CALLER: 'Codex' })
  assert.equal(stand.s.callers.at(-1), 'Codex')
  const closed = createServer()
  await new Promise(done => closed.listen(0, '127.0.0.1', done))
  const gone = `http://127.0.0.1:${closed.address().port}`
  await new Promise(done => closed.close(done))
  const away = await brgv(['world', 'still', 'dunes'], { BRGV_SERVER: gone })
  assert.deepEqual(away.answer.problems, [`brgv.io's server cannot be reached at ${gone} (ECONNREFUSED). It runs on the Mac mini; BRGV_SERVER points the command at another.`])
  rmSync(join(root, '.brgv/worlds/dunes.json'))
  assert.deepEqual((await brgv(['world', 'set', 'dunes', 'terrain.0.version', '1'])).answer.problems, ['There is no draft of dunes here: start one with brgv world open dunes.'])
  writeFileSync(join(root, '.brgv/worlds/dunes.json'), '{"world":')
  assert.deepEqual((await brgv(['world', 'still', 'dunes'])).answer.problems, ['.brgv/worlds/dunes.json is not a draft brgv can read: remove it, and start again with brgv world open dunes.'])
  assert.ok(readdirSync(join(root, '.brgv/stills')).every(file => /^dunes-(top|\d+-[a-z]+)-[0-9a-f]{12}\.png$/.test(file)))
  assert.equal(existsSync(join(root, '.brgv/worlds')), true)
})

test("a round's name says what changed: each element and stage, or Terrain when elements came, went or moved", () => {
  const before = recordOf()
  const after = structuredClone(before)
  after.terrain[0].settings.blobs.count = 3
  after.terrain[0].settings.crests.rise = 2
  assert.equal(nameFor(before, after), 'Dunes · Blobs, Dunes · Crests and troughs')
  assert.equal(nameFor(before, { ...before, terrain: [before.terrain[1], before.terrain[0]] }), 'Terrain')
  assert.equal(nameFor(before, before), 'Terrain')
})
