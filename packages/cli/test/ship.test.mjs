/* world ship, tried safely: on a checkout in a temporary folder (BRGV_ROOT) whose origin is a bare repository in that
   folder too, with stand-ins for gh and for brgv.io's server. Nothing here reaches GitHub: the stand-in gh comes first
   on PATH, and the checkout's only remote is the bare repository. The stand-in checkout is a workspace with nothing in
   it, so pnpm installs it at once, and its brgv check world answers as told, so a test can make it fail. */
import { test, after, before } from 'node:test'
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { delimiter, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { CALLER_HEADER, functionNamed, routeOf } from '@brgv/api'
import { DUNES_V1, SKY_V1 } from '@brgv/motifs'

const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url))
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const PULLS = 'https://github.com/brgv-io/brgv-io/pull/'
const V1 = 'packages/world/shipped/dunes/v1.json'

/** git as no one in particular: no global or system settings, so no hooks or signing of the person running it. */
const GIT = { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'brgv test', GIT_AUTHOR_EMAIL: 'test@brgv.invalid', GIT_COMMITTER_NAME: 'brgv test', GIT_COMMITTER_EMAIL: 'test@brgv.invalid' }
function git(cwd, ...args) {
  const run = spawnSync('git', args, { cwd, env: { ...process.env, ...GIT }, encoding: 'utf8' })
  if (run.status !== 0) throw new Error(`git ${args.join(' ')}: ${run.stderr}`)
  return run.stdout.trim()
}

const recordOf = (height = DUNES_V1.defaults.dunes.height) => ({
  format: 1,
  world: 'dunes',
  terrain: [
    { element: 'dunes', version: 1, settings: { ...structuredClone(DUNES_V1.defaults), dunes: { ...DUNES_V1.defaults.dunes, height } } },
    { element: 'sky', version: 1, settings: structuredClone(SKY_V1.defaults) },
  ],
})
const stillOf = record => Buffer.concat([PNG, createHash('sha256').update(JSON.stringify(record)).digest()])

/** brgv.io's server, standing in: versions_list, worlds_show, rounds_show, world_still and versions_shipping. */
function standIn() {
  const s = { versions: [], rounds: [], sent: [], loseShipping: 0 }
  const at = '2026-12-12T09:00:00.000Z'
  const world = { id: 'dunes', brief: { name: 'Dunes', description: 'Sand under a low sun.\nThe first world.', references: [], revision: 1, savedAt: at }, step: 'terrain', madeAt: at, changedAt: at, archived: false }
  const answers = {
    versions_list: ({ world: id }) => (id === 'dunes' ? { ok: true, versions: s.versions } : [404, { ok: false, problems: [`There is no world ${id}.`] }]),
    worlds_show: () => ({ ok: true, world }),
    rounds_show: ({ round }) => ({ ok: true, round: s.rounds.find(r => r.id === round) }),
    world_still: ({ source }) => ({ ok: true, picture: { type: 'image/png', data: stillOf(s.rounds.find(r => r.id === source.round).record).toString('base64') }, numbers: { triangles: 207016, buildMs: 30.5, frameMs: 0.6 } }),
    versions_shipping: ({ number, shipping, pullRequest }) => {
      const version = s.versions.find(v => v.number === number)
      if (version.shipping === 'shipped' && (shipping !== 'shipped' || pullRequest !== version.pullRequest)) return [409, { ok: false, problems: [`v${number} of dunes is shipped, and a shipped version stays shipped.`] }]
      Object.assign(version, { shipping, pullRequest })
      return { ok: true, version }
    },
  }
  const server = createServer((request, response) => {
    let body = ''
    request.on('data', chunk => (body += chunk))
    request.on('end', () => {
      const name = Object.keys(answers).find(n => routeOf({ name: n }) === request.url)
      const args = JSON.parse(body)
      assert.ok(functionNamed(name).args.safeParse(args).success, `${name}'s arguments fit the menu: ${body}`)
      assert.equal(request.headers[CALLER_HEADER], 'Claude Code')
      if (name === 'versions_shipping' && s.loseShipping > 0) {
        s.loseShipping--
        return response.destroy()
      }
      s.sent.push({ name, args })
      const answered = answers[name](args)
      const [status, answer] = Array.isArray(answered) ? answered : [200, answered]
      response.writeHead(status, { 'content-type': 'application/json' })
      response.end(JSON.stringify(answer))
    })
  })
  /** A version Bhargav made, from a round of its own. */
  s.make = (number, height) => {
    const round = { id: randomUUID(), world: 'dunes', name: `Dunes · ${number}`, step: 'terrain', savedBy: 'Bhargav', savedAt: at, from: null, uses: [{ element: 'dunes', version: 1 }, { element: 'sky', version: 1 }], still: null, check: null, record: recordOf(height) }
    s.rounds.push(round)
    s.versions.push({ world: 'dunes', number, round: round.id, madeAt: at, shipping: 'not shipped', pullRequest: null })
    return round
  }
  s.version = number => s.versions.find(v => v.number === number)
  return { s, server }
}

/** gh, standing in: pr list (newest first, with where each comes from) and pr create, kept in a file, each call noted. It opens a pull request only for a
 * branch the bare origin has. */
const GH = `#!/usr/bin/env node
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
const file = process.env.BRGV_TEST_GH
const s = JSON.parse(readFileSync(file, 'utf8'))
const args = process.argv.slice(2)
s.calls.push(args)
const flag = name => args[args.indexOf(name) + 1]
const out = text => { writeFileSync(file, JSON.stringify(s)); process.stdout.write(text) }
const fail = text => { writeFileSync(file, JSON.stringify(s)); process.stderr.write(text); process.exit(1) }
if (s.signedOut) fail('You are not logged into any GitHub hosts. To log in, run: gh auth login\\n')
const [what, verb] = args
if (what === 'pr' && verb === 'list') out(JSON.stringify(s.pulls.filter(p => p.head === flag('--head')).map(p => ({ url: p.url, state: p.state, headRefName: p.head, baseRefName: p.base ?? 'main', isCrossRepository: !!p.fork })).reverse()))
else if (what === 'pr' && verb === 'create') {
  if (s.failCreate) { s.failCreate = false; fail('HTTP 502: Bad Gateway\\n') }
  const head = flag('--head')
  try { execFileSync('git', ['--git-dir', s.origin, 'rev-parse', '--verify', 'refs/heads/' + head], { stdio: 'ignore' }) } catch { fail('Head ref must be a branch.\\n') }
  const url = '${PULLS}' + (101 + s.pulls.length)
  s.pulls.push({ url, state: 'OPEN', head, base: flag('--base'), title: flag('--title'), body: flag('--body') })
  out(url + '\\n')
}
else fail('unknown command ' + args.join(' ') + '\\n')
`

/** The stand-in checkout's brgv check world: it notes what it was run on, and fails when the test says. */
const CHECK = `import { appendFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
const root = process.env.BRGV_ROOT
const shipped = ['v1', 'v2', 'v3', 'v4'].flatMap(v => ['json', 'png'].map(e => \`packages/world/shipped/dunes/\${v}.\${e}\`)).filter(f => existsSync(join(root, f)))
appendFileSync(process.env.BRGV_TEST_CHECKS, JSON.stringify({ args: process.argv.slice(2), root, cwd: process.cwd(), shipped }) + '\\n')
const fails = process.env.BRGV_TEST_CHECK_FAILS
process.stdout.write(JSON.stringify(fails
  ? { ok: false, package: 'world', lines: 'changed', checks: [{ name: 'roles', ok: true }, { name: 'pictures', ok: false, problems: [fails] }] }
  : { ok: true, package: 'world', lines: 'changed', checks: [{ name: 'roles', ok: true }, { name: 'shipped', ok: true }, { name: 'pictures', ok: true }] }))
`

let work, clone, origin, stand, address, ghFile, checks, bin

before(async () => {
  work = mkdtempSync(join(tmpdir(), 'brgv-ship-test-'))
  ;[clone, origin, bin, ghFile, checks] = ['clone', 'origin.git', 'bin', 'gh.json', 'checks.jsonl'].map(name => join(work, name))
  git(work, 'init', '--quiet', '--bare', '-b', 'main', origin)
  const files = {
    'package.json': '{ "name": "stand-in", "private": true, "type": "module" }\n',
    'pnpm-workspace.yaml': 'packages:\n  - "apps/*"\n',
    'pnpm-lock.yaml': "lockfileVersion: '9.0'\n\nsettings:\n  autoInstallPeers: true\n  excludeLinksFromLockfile: false\n\nimporters:\n\n  .: {}\n",
    '.gitignore': 'node_modules\n',
    'packages/cli/src/main.ts': CHECK,
    'packages/world/shipped/README.md': 'Shipped world versions.\n',
  }
  for (const [file, text] of Object.entries(files)) {
    mkdirSync(dirname(join(clone, file)), { recursive: true })
    writeFileSync(join(clone, file), text)
  }
  git(clone, 'init', '--quiet', '-b', 'main')
  git(clone, 'add', '.')
  git(clone, 'commit', '--quiet', '-m', 'The stand-in checkout')
  git(clone, 'remote', 'add', 'origin', origin)
  git(clone, 'push', '--quiet', 'origin', 'main')
  mkdirSync(bin)
  writeFileSync(join(bin, 'gh'), GH)
  chmodSync(join(bin, 'gh'), 0o755)
  writeFileSync(ghFile, JSON.stringify({ origin, pulls: [], calls: [] }))
  stand = standIn()
  await new Promise(done => stand.server.listen(0, '127.0.0.1', done))
  address = `http://127.0.0.1:${stand.server.address().port}`
  for (const [number, height] of [[1, 24], [2, 26], [3, 28], [4, 30]]) stand.s.make(number, height)
})
after(() => {
  stand.server.close()
  rmSync(work, { recursive: true, force: true })
})

const gh = () => JSON.parse(readFileSync(ghFile, 'utf8'))
const setGh = change => writeFileSync(ghFile, JSON.stringify({ ...gh(), ...change }))
const opened = () => gh().calls.filter(args => args[1] === 'create').length
const ran = () => readFileSync(checks, 'utf8').trim().split('\n').map(line => JSON.parse(line))

/** Runs brgv world ship as an agent runs it, with --json, on the stand-in checkout, with the stand-in gh first on PATH. */
function ship(number, env = {}) {
  return new Promise(done => {
    const child = spawn(process.execPath, [MAIN, 'world', 'ship', 'dunes', String(number), '--json'], {
      env: { ...process.env, ...GIT, PATH: `${bin}${delimiter}${process.env.PATH}`, BRGV_ROOT: clone, BRGV_SERVER: address, BRGV_CALLER: '', BRGV_TEST_GH: ghFile, BRGV_TEST_CHECKS: checks, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let out = ''
    let err = ''
    child.stdout.on('data', chunk => (out += chunk))
    child.stderr.on('data', chunk => (err += chunk))
    child.on('close', code => done({ code, answer: out ? JSON.parse(out) : undefined, stderr: err }))
  })
}

/** The caller's checkout is as it was: on main, nothing changed, no checkout of the command's left behind. */
function untouched() {
  assert.equal(git(clone, 'status', '--porcelain'), '')
  assert.equal(git(clone, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main')
  assert.equal(git(clone, 'worktree', 'list', '--porcelain').split('\n').filter(line => line.startsWith('worktree ')).length, 1)
}

test('world ship opens a pull request from main with the version and its still, once check world passes, and tells the server', async () => {
  const { code, answer, stderr } = await ship(1)
  assert.equal(code, 0, JSON.stringify(answer) + stderr)
  assert.deepEqual(
    [answer.changed, answer.shipping, answer.pullRequest, answer.branch, answer.files, answer.uses],
    [true, 'shipping', `${PULLS}101`, 'ship/dunes-v1', [V1, 'packages/world/shipped/dunes/v1.png'], ['Dunes v1', 'Sky v1']],
  )
  // The branch is main and the two files, and nothing else.
  assert.equal(git(work, '--git-dir', origin, 'rev-parse', 'ship/dunes-v1^'), git(clone, 'rev-parse', 'main'))
  assert.deepEqual(git(work, '--git-dir', origin, 'diff', '--name-only', 'main', 'ship/dunes-v1').split('\n'), [V1, 'packages/world/shipped/dunes/v1.png'])
  const [round] = stand.s.rounds
  assert.deepEqual(JSON.parse(git(work, '--git-dir', origin, 'show', `ship/dunes-v1:${V1}`)), { world: 'dunes', version: 1, name: 'Dunes', description: 'Sand under a low sun.\nThe first world.', record: round.record })
  const still = spawnSync('git', ['--git-dir', origin, 'show', 'ship/dunes-v1:packages/world/shipped/dunes/v1.png'], { env: { ...process.env, ...GIT } }).stdout
  assert.ok(still.equals(stillOf(round.record)), "the still is the server's renderer's picture, byte for byte")
  assert.match(git(work, '--git-dir', origin, 'log', '-1', '--format=%B', 'ship/dunes-v1'), /^Ship Dunes v1\n\nThe world version dunes v1, as Bhargav made it in the lab on 2026-12-12: .* It uses Dunes v1 and Sky v1\.\n\nShipped with brgv world ship dunes 1, by Claude Code\./s)
  // check world ran on the checkout as it will merge, with the two files in it, before anything was pushed.
  const [checked] = ran()
  assert.deepEqual(checked.args, ['check', 'world', '--json'])
  assert.notEqual(checked.root, clone)
  assert.ok(checked.cwd.endsWith(checked.root), 'run in that checkout (the temporary folder may be named through /private)')
  assert.deepEqual(checked.shipped, [V1, 'packages/world/shipped/dunes/v1.png'])
  // The pull request, on brgv-io/brgv-io, from the branch to main.
  const [pull] = gh().pulls
  assert.deepEqual([pull.head, pull.base, pull.title], ['ship/dunes-v1', 'main', 'Ship Dunes v1'])
  assert.match(pull.body, /`packages\/world\/shipped\/dunes\/v1\.json` and its still/)
  assert.ok(gh().calls.every(args => args.at(-2) === '--repo' && args.at(-1) === 'brgv-io/brgv-io'), 'gh is always on brgv.io\'s repository')
  assert.deepEqual(stand.s.version(1), { ...stand.s.version(1), shipping: 'shipping', pullRequest: `${PULLS}101` })
  untouched()
})

test('run again, it opens nothing twice and tells the server nothing new', async () => {
  const told = stand.s.sent.filter(each => each.name === 'versions_shipping').length
  const { code, answer } = await ship(1)
  assert.equal(code, 0, JSON.stringify(answer))
  assert.deepEqual([answer.changed, answer.shipping, answer.pullRequest], [false, 'shipping', `${PULLS}101`])
  assert.equal(opened(), 1)
  assert.equal(stand.s.sent.filter(each => each.name === 'versions_shipping').length, told)
  assert.equal(ran().length, 1, 'nothing is checked or pushed again')
})

test('a pull request opened when the server could not be told: the answer says so, and the next run tells it', async () => {
  stand.s.loseShipping = 1
  const lost = await ship(2)
  assert.equal(lost.code, 1)
  assert.equal(lost.answer.problems[0], `The pull request of dunes v2 is open: ${PULLS}102. brgv.io's server could not be told it is shipping:`)
  assert.equal(lost.answer.problems.at(-1), 'Run brgv world ship dunes 2 again, which finds the pull request and tells it.')
  assert.equal(stand.s.version(2).shipping, 'not shipped')
  const again = await ship(2)
  assert.equal(again.code, 0, JSON.stringify(again.answer))
  assert.deepEqual([again.answer.changed, again.answer.shipping, again.answer.pullRequest], [true, 'shipping', `${PULLS}102`])
  assert.deepEqual([stand.s.version(2).shipping, opened()], ['shipping', 2])
  untouched()
})

test('when check world fails, nothing is pushed; when gh cannot open the pull request, the next run opens it', async () => {
  const failed = await ship(3, { BRGV_TEST_CHECK_FAILS: 'dunes v3 draws differently from its still.' })
  assert.equal(failed.code, 1)
  assert.deepEqual(failed.answer.problems, ['brgv check world fails with dunes v3 shipped, so nothing was pushed:', 'dunes v3 draws differently from its still.'])
  assert.equal(spawnSync('git', ['--git-dir', origin, 'rev-parse', '--verify', 'refs/heads/ship/dunes-v3']).status, 128, 'no branch')
  assert.equal(opened(), 2)

  setGh({ failCreate: true })
  const pushed = await ship(3)
  assert.equal(pushed.code, 1)
  assert.match(pushed.answer.problems[0], /^ship\/dunes-v3 is pushed, and gh could not open its pull request \(HTTP 502: Bad Gateway\)\. Run brgv world ship dunes 3 again, which opens it\.$/)
  const first = git(work, '--git-dir', origin, 'rev-parse', 'ship/dunes-v3')
  const again = await ship(3)
  assert.equal(again.code, 0, JSON.stringify(again.answer))
  assert.equal(again.answer.pullRequest, `${PULLS}103`)
  assert.notEqual(git(work, '--git-dir', origin, 'rev-parse', 'ship/dunes-v3'), first, 'pushed over the tip it saw')
  assert.deepEqual(git(work, '--git-dir', origin, 'diff', '--name-only', 'main', 'ship/dunes-v3').split('\n'), ['packages/world/shipped/dunes/v3.json', 'packages/world/shipped/dunes/v3.png'])
  untouched()
})

test('a pull request from a fork on the version\'s branch name, or into another branch, is not the version\'s', async () => {
  const before = gh().pulls
  const sent = stand.s.sent.length
  // Anyone can open these on a public repository; gh lists them by the branch's name alone, newest first.
  setGh({ pulls: [...before, { url: `${PULLS}901`, state: 'OPEN', head: 'ship/dunes-v1', base: 'main', fork: true }, { url: `${PULLS}902`, state: 'MERGED', head: 'ship/dunes-v1', base: 'main', fork: true }, { url: `${PULLS}903`, state: 'MERGED', head: 'ship/dunes-v1', base: 'elsewhere' }] })
  const { code, answer } = await ship(1)
  assert.equal(code, 0, JSON.stringify(answer))
  assert.deepEqual([answer.changed, answer.shipping, answer.pullRequest], [false, 'shipping', `${PULLS}101`])
  assert.equal(stand.s.sent.filter(each => each.name === 'versions_shipping').length, stand.s.sent.slice(0, sent).filter(each => each.name === 'versions_shipping').length, 'the server is told nothing')
  setGh({ pulls: before })
})

test('once its pull request merges and its file is on main, a run marks the version shipped; a shipped version is left as it is', async () => {
  setGh({ pulls: gh().pulls.map(pull => (pull.head === 'ship/dunes-v1' ? { ...pull, state: 'MERGED' } : pull)) })
  // Merged on GitHub, and the file not on main (the merge was taken back): it is not shipped, and ships again.
  const back = await ship(1)
  assert.equal(back.code, 0, JSON.stringify(back.answer))
  assert.deepEqual([back.answer.changed, back.answer.shipping], [true, 'shipping'])
  assert.notEqual(back.answer.pullRequest, `${PULLS}101`, 'a new pull request, since the merged one left nothing on main')
  assert.equal(stand.s.version(1).shipping, 'shipping')
  // Now the new one merges for real: main holds the two files.
  const again1 = back.answer.pullRequest
  git(clone, 'fetch', '--quiet', 'origin', 'ship/dunes-v1')
  git(clone, 'merge', '--quiet', '--ff-only', 'FETCH_HEAD')
  git(clone, 'push', '--quiet', 'origin', 'main')
  setGh({ pulls: gh().pulls.map(pull => (pull.url === again1 ? { ...pull, state: 'MERGED' } : pull)) })
  const merged = await ship(1)
  assert.equal(merged.code, 0, JSON.stringify(merged.answer))
  assert.deepEqual([merged.answer.changed, merged.answer.shipping, merged.answer.pullRequest], [true, 'shipped', again1])
  assert.deepEqual(stand.s.version(1), { ...stand.s.version(1), shipping: 'shipped', pullRequest: again1 })
  const calls = gh().calls.length
  const again = await ship(1)
  assert.deepEqual([again.code, again.answer.changed, again.answer.shipping], [0, false, 'shipped'])
  assert.equal(gh().calls.length, calls, 'gh is not asked about a shipped version')
})

test('a pull request closed unmerged: the server is told, and a new one is opened', async () => {
  setGh({ pulls: gh().pulls.map(pull => (pull.head === 'ship/dunes-v2' ? { ...pull, state: 'CLOSED' } : pull)) })
  const { code, answer } = await ship(2)
  assert.equal(code, 0, JSON.stringify(answer))
  assert.deepEqual([answer.changed, answer.shipping, answer.pullRequest], [true, 'shipping', `${PULLS}105`])
  const told = stand.s.sent.filter(each => each.name === 'versions_shipping' && each.args.number === 2).map(each => each.args.shipping)
  assert.deepEqual(told.slice(-2), ['not shipped', 'shipping'])
})

test('a version already on main, a version not made, and gh signed out are refused in sentences', async () => {
  // dunes v4 reached main by another branch: it ships once.
  mkdirSync(join(clone, 'packages/world/shipped/dunes'), { recursive: true })
  writeFileSync(join(clone, 'packages/world/shipped/dunes/v4.json'), '{}\n')
  git(clone, 'add', '.')
  git(clone, 'commit', '--quiet', '-m', 'dunes v4 by hand')
  git(clone, 'push', '--quiet', 'origin', 'main')
  const twice = await ship(4)
  assert.deepEqual([twice.code, twice.answer.problems], [1, ['packages/world/shipped/dunes/v4.json is on main already: a version ships once, and dunes v4 has, by another branch than ship/dunes-v4.']])

  const none = await ship(9)
  assert.deepEqual([none.code, none.answer.problems], [1, ['dunes has no v9 on brgv.io\'s server (it has v1, v2, v3, v4): Bhargav makes a version in the lab, with "Make this vN" on a round.']])

  setGh({ signedOut: true })
  const out = await ship(4)
  assert.equal(out.code, 1)
  assert.match(out.answer.problems[0], /^gh, GitHub's command, could not read the pull requests of ship\/dunes-v4 \(.*gh auth login\): it is how world ship opens a pull request, and it must be signed in \(gh auth status\)\.$/)
  setGh({ signedOut: false })
  untouched()
})
