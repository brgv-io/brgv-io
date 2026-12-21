/* The plan commands, run as an agent runs them, against a stand-in for brgv.io's server: it keeps each world's plans
   in memory and answers as the menu says. The real server is tried in apps/server's tests. */
import { test, after, before } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CALLER_HEADER, functionNamed, routeOf } from '@brgv/api'

const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url))
const WHEN = '2026-12-18T09:00:00.000Z'

/** brgv.io's server, standing in: worlds_create, and plans_register and plans_show for the world avenue,
 * with what each was sent. */
function standIn() {
  const s = { plans: [], made: [], sent: [], callers: [], approve() { s.plans.at(-1).approvedAt = WHEN } }
  const known = world => (world === 'avenue' ? undefined : [404, { ok: false, problems: [`There is no world ${world}.`] }])
  const answers = {
    worlds_create: ({ name, description }) => (name === 'Taken' ? [409, { ok: false, problems: ['The id taken is taken.'] }]
      : { ok: true, world: { id: 'salt-flats', brief: { name, description, references: [], revision: 1, savedAt: WHEN }, step: 'terrain', madeAt: WHEN, changedAt: WHEN, archived: false } }),
    plans_show: ({ world }) => known(world) ?? { ok: true, plan: s.plans.at(-1) ?? null },
    elements_made: () => (s.older ? [404, { ok: false, problems: ['There is no function at /elements/made.'] }] : { ok: true, made: s.made }),
    plans_register: ({ world, ...draft }, caller) => {
      const refused = known(world)
      if (refused) return refused
      const { world: w, number, registeredBy, registeredAt, approvedAt, ...latest } = s.plans.at(-1) ?? {}
      if (JSON.stringify(latest) !== JSON.stringify(draft)) s.plans.push({ ...draft, world, number: s.plans.length + 1, registeredBy: caller, registeredAt: WHEN, approvedAt: null })
      return { ok: true, plan: s.plans.at(-1) }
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
      assert.ok(functionNamed(name).args.safeParse(args).success, `${name}'s arguments fit the menu: ${body}`)
      const answered = answers[name](args, caller)
      const [status, answer] = Array.isArray(answered) ? answered : [200, answered]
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
  root = mkdtempSync(join(tmpdir(), 'brgv-plan-'))
  stand = standIn()
  await new Promise(done => stand.server.listen(0, '127.0.0.1', done))
  address = `http://127.0.0.1:${stand.server.address().port}`
})
after(() => {
  stand.server.close()
  rmSync(root, { recursive: true, force: true })
})

/** Runs brgv as an agent runs it, and reads its answer: with --json, or as a person reads it when `json` is false.
 * `stdin` is what is written to it. */
function brgv(args, { stdin, json = true, env = {} } = {}) {
  return new Promise(done => {
    const child = spawn(process.execPath, [MAIN, ...args, ...(json ? ['--json'] : [])], { env: { ...process.env, BRGV_ROOT: root, BRGV_SERVER: address, BRGV_CALLER: '', ...env }, stdio: ['pipe', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    child.stdout.on('data', chunk => (out += chunk))
    child.stderr.on('data', chunk => (err += chunk))
    child.on('close', code => done({ code, answer: json && out ? JSON.parse(out) : undefined, out, stderr: err }))
    child.stdin.end(stdin ?? '')
  })
}

const PLAN = {
  said: 'A path with trees on either side.',
  floor: { x: 10, y: 6 },
  elements: [
    { id: 'tile', name: 'Tile', says: 'The floor is made of it.', size: { x: 1, y: 1, steps: 1 } },
    { id: 'path', name: 'Path', says: 'A flat path to walk on, 2 tiles wide.', size: { x: 10, y: 2, steps: 1 } },
    { id: 'tree', name: 'Tree', says: 'One tree on one tile.', size: { x: 1, y: 1, steps: 5 } },
  ],
  places: [{ element: 'path', x: 0, y: 2 }, { element: 'tree', x: 0, y: 1 }, { element: 'tree', x: 0, y: 4 }],
  assumed: ['The path is straight, 2 tiles wide, down the middle.'],
}
const PAGE = '#/world-lab/world/avenue/plan'

test('world create makes a world under the agent\'s name, and says what comes next', async () => {
  const { code, answer, stderr } = await brgv(['world', 'create', 'Salt flats', 'White, to the horizon.'])
  assert.equal(code, 0, JSON.stringify(answer) + stderr)
  assert.deepEqual([answer.world.id, answer.page], ['salt-flats', '#/world-lab/world/salt-flats'])
  assert.deepEqual([stand.s.sent.at(-1), stand.s.callers.at(-1)], [{ name: 'worlds_create', args: { name: 'Salt flats', description: 'White, to the horizon.' } }, 'Claude Code'])
  const byHand = await brgv(['world', 'create', 'Salt flats', 'White, to the horizon.'], { json: false })
  assert.match(byHand.out, /^The world Salt flats \(salt-flats\) is on brgv\.io's server, as given\.\n.*brgv world plan register salt-flats < plan\.json/)
  const taken = await brgv(['world', 'create', 'Taken', 'x'])
  assert.deepEqual([taken.code, taken.answer.problems], [1, ['The id taken is taken.']])
  const sent = stand.s.sent.length
  assert.deepEqual((await brgv(['world', 'create', '?!', 'x'])).answer.problems, ['The argument "name" must hold a letter or a digit, to make the world\'s id from.'])
  assert.equal((await brgv(['world', 'create', 'Mesa'])).code, 2, 'it says what the world is')
  assert.equal((await brgv(['world', 'create', 'Mesa', 'x'], { env: { BRGV_CALLER: 'Bhargav' } })).code, 1, 'an agent never calls as Bhargav')
  assert.equal(stand.s.sent.length, sent, 'nothing reached the server')
})

test('world plan show says when a world has no plan yet', async () => {
  const { code, answer } = await brgv(['world', 'plan', 'show', 'avenue'])
  assert.deepEqual([code, answer], [0, { ok: true, world: 'avenue', plan: null, state: 'none', made: [], toBuild: [], page: PAGE }])
  const byHand = await brgv(['world', 'plan', 'show', 'avenue'], { json: false })
  assert.equal(byHand.out.trim(), 'No plan is registered for avenue yet: brgv world plan register avenue < plan.json registers one.')
})

test('world plan register sends the plan from stdin under the agent\'s name, and answers with what there is to build', async () => {
  const { code, answer, stderr } = await brgv(['world', 'plan', 'register', 'avenue'], { stdin: JSON.stringify(PLAN) })
  assert.equal(code, 0, JSON.stringify(answer) + stderr)
  const plan = { ...PLAN, world: 'avenue', number: 1, registeredBy: 'Claude Code', registeredAt: WHEN, approvedAt: null }
  assert.deepEqual(answer, { ok: true, changed: true, world: 'avenue', plan, state: 'waiting', made: [{ id: 'tile', from: 'kit' }], toBuild: ['path', 'tree'], page: PAGE })
  assert.deepEqual(stand.s.sent.slice(-3), [{ name: 'plans_show', args: { world: 'avenue' } }, { name: 'plans_register', args: { world: 'avenue', ...PLAN } }, { name: 'elements_made', args: {} }])
  assert.equal(stand.s.callers.at(-1), 'Claude Code')
  assert.equal(existsSync(join(root, '.brgv')), false, 'it writes no file')
})

test('world plan register is safe to repeat, and takes every argument as JSON from the gate', async () => {
  const again = await brgv(['world', 'plan', 'register', '--json', JSON.stringify({ world: 'avenue', plan: PLAN })], { json: false, env: { BRGV_CALLER: 'Kino' } })
  const answer = JSON.parse(again.out)
  assert.deepEqual([again.code, answer.changed, answer.plan.number, answer.plan.registeredBy], [0, false, 1, 'Claude Code'])
  assert.equal(stand.s.plans.length, 1)
  const byHand = await brgv(['world', 'plan', 'register', 'avenue'], { stdin: JSON.stringify(PLAN), json: false })
  assert.deepEqual(byHand.out.trim().split('\n'), [
    'This is already plan 1 of avenue, the world\'s latest; nothing was registered: a floor of 10 × 6 tiles, 3 elements standing 3 times.',
    '  Made: tile (kit).',
    '  To build: path, tree. The plan draws each as a plain block of its size.',
    "  It waits for Bhargav's yes, which he gives on the world's page.",
    `Its page in the control center: ${PAGE}.`,
  ])
})

test('a changed plan is the world\'s next plan, and world plan show says when Bhargav approved one', async () => {
  const wider = { ...PLAN, floor: { x: 12, y: 6 } }
  const next = await brgv(['world', 'plan', 'register', 'avenue'], { stdin: JSON.stringify(wider) })
  assert.deepEqual([next.code, next.answer.changed, next.answer.plan.number, next.answer.state], [0, true, 2, 'waiting'])
  stand.s.approve()
  const shown = await brgv(['world', 'plan', 'show', 'avenue'])
  assert.deepEqual([shown.code, shown.answer.state, shown.answer.plan.approvedAt, shown.answer.plan.floor, shown.answer.toBuild], [0, 'approved', WHEN, { x: 12, y: 6 }, ['path', 'tree']])
  const byHand = await brgv(['world', 'plan', 'show', 'avenue'], { json: false })
  assert.match(byHand.out, /^Plan 2 of avenue, registered by Claude Code: a floor of 12 × 6 tiles, 3 elements standing 3 times\.\n  Made: tile \(kit\)\.\n  To build: path, tree\..*\n  Bhargav approved it at 2026-12-18T09:00:00\.000Z\.\n/)
})

test('an element Bhargav approved a build of is made: the plan builds it no more, and says which build', async () => {
  stand.s.made = [{ id: 'tree', name: 'Tree', says: 'One tree on one tile.', build: 4, approvedBy: 'Bhargav', approvedAt: WHEN }]
  const shown = await brgv(['world', 'plan', 'show', 'avenue'])
  assert.deepEqual([shown.answer.made, shown.answer.toBuild], [[{ id: 'tile', from: 'kit' }, { id: 'tree', from: 'build 4' }], ['path']])
  const byHand = await brgv(['world', 'plan', 'show', 'avenue'], { json: false })
  assert.match(byHand.out, /\n  Made: tile \(kit\), tree \(build 4\)\.\n  To build: path\. /)
  stand.s.older = true
  const older = await brgv(['world', 'plan', 'show', 'avenue'])
  assert.deepEqual([older.code, older.answer.toBuild], [0, ['path', 'tree']], 'a server built before made elements has none made but the kit\'s')
  stand.s.older = false
  stand.s.made = []
})

test('a plan that is wrong is refused before anything is sent, in plain sentences', async () => {
  const sent = stand.s.sent.length
  const none = await brgv(['world', 'plan', 'register', 'avenue'])
  assert.deepEqual([none.code, none.answer.problems], [2, ['brgv world plan register needs "plan". Give the plan on stdin, or every argument as JSON after --json.']])
  const notJson = await brgv(['world', 'plan', 'register', 'avenue'], { stdin: 'a path with trees' })
  assert.equal(notJson.code, 2)
  assert.match(notJson.answer.problems[0], /^The plan on stdin are not JSON: /)
  const shape = await brgv(['world', 'plan', 'register', 'avenue'], { stdin: JSON.stringify({ ...PLAN, floor: { x: 0, y: 6.5 }, said: undefined, elements: [{ ...PLAN.elements[0], colour: 'green' }], places: [], assumed: ['One.\nTwo.'] }) })
  assert.deepEqual([shape.code, shape.answer.problems], [2, [
    'The argument "plan.said" is missing.',
    'The argument "plan.floor.x" must be at least 1.',
    'The argument "plan.floor.y" must be a whole number.',
    'brgv world plan register takes no argument "plan.elements.0.colour".',
    'The argument "plan.assumed.0" must be one line, and not empty.',
  ]])
  const beyond = await brgv(['world', 'plan', 'register', 'avenue'], { stdin: JSON.stringify({ ...PLAN, places: [{ element: 'path', x: 1, y: 2 }, { element: 'bench', x: 0, y: 0 }] }) })
  assert.deepEqual([beyond.code, beyond.answer.problems], [1, [
    "Place 0 stands Path past the floor's edge: at 1, 2 it reaches 11, 4, and the floor is 10 by 6 tiles.",
    'Place 1 names the element bench, which the plan does not list: its elements are tile, path, tree.',
  ]])
  assert.equal(stand.s.sent.length, sent, 'nothing reached the server')
})

test('the server\'s refusals and a server that is away are answered as they are', async () => {
  const none = await brgv(['world', 'plan', 'register', 'nowhere'], { stdin: JSON.stringify(PLAN) })
  assert.deepEqual([none.code, none.answer.problems], [1, ['There is no world nowhere.']])
  const shown = await brgv(['world', 'plan', 'show', 'nowhere'])
  assert.deepEqual([shown.code, shown.answer.problems], [1, ['There is no world nowhere.']])
  const away = await brgv(['world', 'plan', 'show', 'avenue'], { env: { BRGV_SERVER: 'http://127.0.0.1:9' } })
  assert.equal(away.code, 1)
  assert.match(away.answer.problems[0], /^brgv\.io's server cannot be reached at http:\/\/127\.0\.0\.1:9/)
  const owner = await brgv(['world', 'plan', 'register', 'avenue'], { stdin: JSON.stringify(PLAN), env: { BRGV_CALLER: 'Bhargav' } })
  assert.deepEqual([owner.code, owner.answer.problems], [1, ["BRGV_CALLER may not be Bhargav: the world commands are an agent's ways in, and call under the agent's own name (W-031)."]])
})
