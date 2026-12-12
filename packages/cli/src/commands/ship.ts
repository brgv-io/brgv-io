/* world ship (W-010, W-011): the one command that crosses from data to code on purpose. It reads a world version
   Bhargav made in the lab from brgv.io's server, writes it into @brgv/world's shipped folder with its still, holds it
   to brgv check world, and opens a pull request that he merges; then it tells the server the version is shipping,
   with the pull request's link. It never merges.

   It works in a checkout of its own: a temporary git worktree of main, fresh from origin, so the pull request changes
   the two shipped files and nothing else, is checked as it will merge, and the checkout it is run from is never
   changed. Its branch is named by the version, so a run finds what an earlier one did: an open pull request is not
   opened again, the server is told what it was not told, and once the pull request has merged and the version's file
   is on main, the version is marked shipped. Only a pull request from this repository's own branch into main counts:
   the repository is public, and anyone can open one from a fork on a branch of the same name. Node only. */
import { spawnSync, type SpawnSyncReturns } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import * as rounds from '@brgv/api/rounds'
import { still } from '@brgv/api/stills'
import * as versions from '@brgv/api/versions'
import * as worlds from '@brgv/api/worlds'
import { LIBRARY } from '@brgv/motifs'
import { checkShipped, find, labelOf, shippedFile, shippedStill, usedBy, type Shipped } from '@brgv/world'
import { shipBranch } from '../declaration.ts'
import type { Garden } from '../garden.ts'
import { call, serverOf, type Server } from '../server.ts'
import type { Answer } from './index.ts'

const no = (...problems: string[]) => ({ ok: false as const, problems })
/** "Dunes v1 and Sky v1", "A, B and C". */
const and = (words: readonly string[]) => (words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : (words[0] ?? ''))

/** Runs git, gh or another program in `cwd`, and gives what it said; never through a shell. */
function exec(program: string, args: readonly string[], cwd: string, { seconds = 60, env = process.env } = {}): SpawnSyncReturns<string> {
  return spawnSync(program, args, { cwd, env, encoding: 'utf8', timeout: seconds * 1000, maxBuffer: 64 * 1024 * 1024 })
}
const said = (run: SpawnSyncReturns<string>) => (run.error?.message ?? (run.stderr || run.stdout)).trim().split('\n').slice(-3).join(' ')
const worked = (run: SpawnSyncReturns<string>) => !run.error && run.status === 0

/** The repository brgv.io ships from: the server takes pull requests of it only. */
const REPOSITORY = 'brgv-io/brgv-io'

/** gh, GitHub's command, on brgv.io's repository, with its questions off: it answers or fails. */
const gh = (args: readonly string[], cwd: string) => exec('gh', [...args, '--repo', REPOSITORY], cwd, { env: { ...process.env, GH_PROMPT_DISABLED: '1', NO_COLOR: '1' } })

type Pull = { readonly url: string; readonly state: 'OPEN' | 'CLOSED' | 'MERGED' }
/** A pull request as gh lists it, with where it comes from and where it goes. */
type Listed = Pull & { readonly headRefName?: unknown; readonly baseRefName?: unknown; readonly isCrossRepository?: unknown }

/** The pull requests of a version, opened, closed or merged, newest first: those from the version's branch in
 * brgv.io's own repository, into main. gh finds pull requests by the branch's name alone, a fork's included, so one
 * from a fork, or into another branch, is left out here: it is not the version's. Or why gh could not say. */
function pullsOf(root: string, branch: string): { readonly ok: true; readonly pulls: readonly Pull[] } | ReturnType<typeof no> {
  const what = `the pull requests of ${branch}`
  const run = gh(['pr', 'list', '--head', branch, '--state', 'all', '--json', 'url,state,headRefName,baseRefName,isCrossRepository', '--limit', '50'], root)
  if (!worked(run)) return no(`gh, GitHub's command, could not read ${what} (${said(run)}): it is how world ship opens a pull request, and it must be signed in (gh auth status).`)
  try {
    const pulls = ([] as Listed[])
      .concat(JSON.parse(run.stdout))
      .filter(pull => versions.PULL_REQUEST.test(pull.url) && pull.isCrossRepository === false && pull.headRefName === branch && pull.baseRefName === 'main')
      .map(({ url, state }) => ({ url, state }))
    return { ok: true, pulls }
  } catch {
    return no(`gh answered with something that is not JSON when asked for ${what}.`)
  }
}

/** main as origin has it now: its commit, or why git could not say. */
function mainOf(root: string): { readonly ok: true; readonly base: string } | ReturnType<typeof no> {
  const fetched = exec('git', ['fetch', '--quiet', 'origin', 'main'], root)
  if (!worked(fetched)) return no(`git could not fetch main from origin: ${said(fetched)}`)
  const base = exec('git', ['rev-parse', '--verify', 'FETCH_HEAD^{commit}'], root).stdout.trim()
  return base ? { ok: true, base } : no('git fetched main from origin, and could not read which commit it is.')
}
/** Whether `file` is in the commit `base`. */
const holds = (root: string, base: string, file: string) => worked(exec('git', ['cat-file', '-e', `${base}:${file}`], root))

/** Tells the server where the version's pull request stands, unless it knows. Answers whether that changed anything,
 * or why it could not be told. */
async function tell(server: Server, made: versions.Version, shipping: versions.Shipping, pullRequest: string) {
  if (made.shipping === shipping && made.pullRequest === pullRequest) return { ok: true as const, changed: false }
  const told = await call(server, versions.shipping, { world: made.world, number: made.number, shipping, pullRequest })
  if (!told.answered) return no(...told.problems)
  if (!told.answer.ok) return told.answer
  return { ok: true as const, changed: true }
}

export async function ship({ world, version: number }: { world: string; version: number }, garden: Garden): Promise<Answer> {
  const reached = serverOf()
  if (!reached.ok) return reached
  const { server } = reached
  const branch = shipBranch(world, number)
  const files = [shippedFile(world, number), shippedStill(world, number)] as const
  const label = `${world} v${number}`

  // 1. The version, as Bhargav made it. A shipped one is left as it is.
  const listed = await call(server, versions.list, { world })
  if (!listed.answered) return no(...listed.problems)
  if (!listed.answer.ok) return listed.answer
  const made = listed.answer.versions.find(each => each.number === number)
  if (!made) return no(`${world} has no v${number} on brgv.io's server${listed.answer.versions.length ? ` (it has ${listed.answer.versions.map(each => `v${each.number}`).join(', ')})` : ''}: Bhargav makes a version in the lab, with "Make this vN" on a round.`)
  if (made.shipping === 'shipped') return { ok: true, changed: false, world, version: number, shipping: 'shipped', pullRequest: made.pullRequest }

  // 2. What an earlier run did, by its branch: a merged pull request ships the version once its file is on main
  //    (shipped cannot be taken back on the server, so it is said only of what main holds), an open one is shipping
  //    it, and none is opened twice.
  const found = pullsOf(garden.root, branch)
  if (!found.ok) return found
  const merged = found.pulls.find(pull => pull.state === 'MERGED')
  let shippedBy: Pull | undefined
  if (merged) {
    const main = mainOf(garden.root)
    if (!main.ok) return main
    if (holds(garden.root, main.base, files[0])) shippedBy = merged
  }
  const done = shippedBy ?? found.pulls.find(pull => pull.state === 'OPEN')
  if (done) {
    const shipping = done.state === 'MERGED' ? 'shipped' : 'shipping'
    const told = await tell(server, made, shipping, done.url)
    if (!told.ok) return no(`The pull request of ${label} is ${done.state === 'MERGED' ? 'merged' : 'open'}: ${done.url}. brgv.io's server could not be told so:`, ...told.problems, `Run brgv world ship ${world} ${number} again to tell it.`)
    return { ok: true, changed: told.changed, world, version: number, shipping, pullRequest: done.url, branch }
  }
  // The pull request the server has is not shipping it: it was closed without merging, its merge was taken back off
  // main, or it is not this version's. It is a version, not shipped, until this run opens another.
  if (made.shipping === 'shipping' && made.pullRequest) {
    const told = await tell(server, made, 'not shipped', made.pullRequest)
    if (!told.ok) return no(`The pull request brgv.io's server has for ${label}, ${made.pullRequest}, is not shipping it (it was closed without merging, its merge is no longer on main, or it is not from ${branch}), and the server could not be told so:`, ...told.problems)
  }

  // 3. What ships: the world's name and description, the round's record, and the still the server's renderer draws.
  const shown = await call(server, worlds.show, { world })
  if (!shown.answered) return no(...shown.problems)
  if (!shown.answer.ok) return shown.answer
  const round = await call(server, rounds.show, { world, round: made.round })
  if (!round.answered) return no(...round.problems)
  if (!round.answer.ok) return round.answer
  const drawn = await call(server, still, { source: { kind: 'round', world, round: made.round }, view: { kind: 'top' } }, { seconds: 120 })
  if (!drawn.answered) return no(`The still of ${label} could not be drawn:`, ...drawn.problems)
  if (!drawn.answer.ok) return no(`The still of ${label} could not be drawn:`, ...drawn.answer.problems)
  if (drawn.answer.picture.type !== 'image/png') return no(`brgv.io's server drew the still of ${label} as ${drawn.answer.picture.type}, and a shipped still is a PNG.`)
  const { name, description } = shown.answer.world.brief
  const shipped: Shipped = { world, version: number, name, description, record: round.answer.round.record }
  const checked = checkShipped(shipped, { world, version: number }, LIBRARY)
  if (!checked.ok) return no(`${label} cannot ship from this checkout:`, ...checked.problems)
  const uses = usedBy(shipped.record).map(used => labelOf(find(LIBRARY, used.element, used.version) ?? { name: used.element, version: used.version }))

  // 4. A checkout of its own, from main as origin has it now.
  const main = mainOf(garden.root)
  if (!main.ok) return main
  const { base } = main
  if (holds(garden.root, base, files[0])) return no(`${files[0]} is on main already: a version ships once, and ${label} has, by another branch than ${branch}.`)
  const remote = exec('git', ['ls-remote', 'origin', `refs/heads/${branch}`], garden.root)
  if (!worked(remote)) return no(`git could not read origin's branches: ${said(remote)}`)
  const tip = remote.stdout.split(/\s/)[0] ?? ''

  const place = mkdtempSync(join(tmpdir(), 'brgv-ship-'))
  const added = exec('git', ['worktree', 'add', '--quiet', '--detach', place, base], garden.root)
  try {
    if (!worked(added)) return no(`git could not make a checkout of main to ship from: ${said(added)}`)
    const bytes = Buffer.from(drawn.answer.picture.data, 'base64')
    for (const [file, data] of [[files[0], `${JSON.stringify(shipped, null, 2)}\n`], [files[1], bytes]] as const) {
      mkdirSync(dirname(join(place, file)), { recursive: true })
      writeFileSync(join(place, file), data)
    }

    // brgv check world, as the pull request will merge: main's own code, with the two files.
    const installed = exec('pnpm', ['install', '--frozen-lockfile', '--prefer-offline'], place, { seconds: 300 })
    if (!worked(installed)) return no(`pnpm could not install main's packages to check ${label} with: ${said(installed)}`)
    const ran = exec(process.execPath, [join(place, 'packages', 'cli', 'src', 'main.ts'), 'check', 'world', '--json'], place, { seconds: 300, env: { ...process.env, BRGV_ROOT: place } })
    let result: { ok?: boolean; checks?: { name: string; ok: boolean; problems?: string[] }[] } = {}
    try {
      result = JSON.parse(ran.stdout)
    } catch {
      return no(`brgv check world could not run on ${label}: ${said(ran)}`)
    }
    if (!result.ok) return no(`brgv check world fails with ${label} shipped, so nothing was pushed:`, ...(result.checks ?? []).flatMap(c => (c.ok ? [] : (c.problems ?? [`The ${c.name} check fails.`]))))

    // The branch, from main, with the two files and nothing else; pushed over only what this run saw there.
    const message = [
      `Ship ${name} v${number}`,
      '',
      `The world version ${label}, as Bhargav made it in the lab on ${made.madeAt.slice(0, 10)}: its record, and its top-view still as brgv.io's still renderer drew it. It uses ${and(uses)}.`,
      '',
      `Shipped with brgv world ship ${world} ${number}, by ${server.caller}. brgv check world passes with it.`,
    ].join('\n')
    const committed = [exec('git', ['add', '--', ...files], place), exec('git', ['commit', '--quiet', '-m', message], place)]
    const failed = committed.find(run => !worked(run))
    if (failed) return no(`git could not commit ${label}: ${said(failed)}`)
    const pushed = exec('git', ['push', '--quiet', `--force-with-lease=refs/heads/${branch}:${tip}`, 'origin', `HEAD:refs/heads/${branch}`], place)
    if (!worked(pushed)) return no(`git could not push ${branch} to origin: ${said(pushed)}`)

    // The pull request. One opened in between by another run is taken, not opened twice.
    const body = [
      `Ships the world version **${label}** to brgv.io: \`${files[0]}\` and its still, \`${files[1]}\`. Nothing else changes.`,
      '',
      `- Made by Bhargav in the lab on ${made.madeAt.slice(0, 10)}; it uses ${and(uses)}.`,
      `- brgv.io draws it from git on the unlisted page \`/worlds/${world}\` once this merges.`,
      "- `brgv check world` passes with it: its shape, the element versions it names, and its still drawn again on the Mac mini's GPU.",
      '',
      `Opened by \`brgv world ship ${world} ${number}\`, run by ${server.caller}. It never merges: Bhargav does. After merging, \`brgv world ship ${world} ${number}\` again marks it shipped on brgv.io's server.`,
    ].join('\n')
    const opened = gh(['pr', 'create', '--base', 'main', '--head', branch, '--title', `Ship ${name} v${number}`, '--body', body], place)
    let url = opened.stdout.split(/\s+/).find(word => versions.PULL_REQUEST.test(word))
    if (!url) {
      const again = pullsOf(garden.root, branch)
      url = again.ok ? again.pulls.find(pull => pull.state === 'OPEN')?.url : undefined
    }
    if (!url) return no(`${branch} is pushed, and gh could not open its pull request (${said(opened)}). Run brgv world ship ${world} ${number} again, which opens it.`)

    const told = await tell(server, { ...made, shipping: 'not shipped' }, 'shipping', url)
    if (!told.ok) return no(`The pull request of ${label} is open: ${url}. brgv.io's server could not be told it is shipping:`, ...told.problems, `Run brgv world ship ${world} ${number} again, which finds the pull request and tells it.`)
    return { ok: true, changed: true, world, version: number, shipping: 'shipping', pullRequest: url, branch, base, files: [...files], uses }
  } finally {
    exec('git', ['worktree', 'remove', '--force', place], garden.root)
    rmSync(place, { recursive: true, force: true })
  }
}
