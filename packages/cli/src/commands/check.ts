/* check: a package's checks, in order, each passing or failing with sentences. Every package first: the roles; thread
   and the apps then the design rules on their code. thread then: its docs, contract, choices, demos, tests and
   typecheck. world: its shipped versions, and their pictures drawn again. It writes nothing. */
import { spawnSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { problems } from '@brgv/item'
import { LIBRARY } from '@brgv/motifs'
import { changesSince, type Changes } from '../changed.ts'
import { checksFor, type CheckName, type CheckedName, type Lines } from '../declaration.ts'
import { isChecked, judge, systemOf, type Allowed } from '../design.ts'
import { fromTop, loadComponents, loadFresh, loadThread, readDocs, type Garden } from '../garden.ts'
import { drawAgain, type Drawn } from '../pictures.ts'
import { packagesOf, roleProblems } from '../roles.ts'
import { demoProblems, playgroundProblems, propProblems } from '../rules.ts'
import { prunable, readShipped } from '../shipped.ts'
import { choicesNow } from './choices.ts'
import { docsMade } from './demo.ts'

export interface Check {
  readonly name: string
  readonly says: string
  readonly ok: boolean
  readonly problems?: readonly string[]
  /** How many tests ran, for the tests. */
  readonly ran?: number
  /** For the design rules: which lines they read, what they compared with, how many files, and every brgv-allow mark. */
  readonly lines?: Lines
  readonly compared?: { readonly main: string; readonly base: string }
  readonly files?: number
  readonly allowed?: { readonly count: number; readonly marks: readonly Allowed[] }
  /** For the shipped versions: each one that passes, as "dunes v1", and the element versions that can be pruned, a
   * sentence each (W-021). Pruning is flagged, never failed. */
  readonly shipped?: readonly string[]
  readonly prunable?: readonly string[]
  /** For the pictures: each shipped still, drawn again and compared. */
  readonly drawn?: readonly Drawn[]
}

type Found = { problems: string[] } & Omit<Check, 'name' | 'says' | 'ok' | 'problems'>

/** Folders the design rules never read: what is installed, built or hidden. */
const SKIP = /^(node_modules|\.next|out|dist|build|coverage|\..*)$/

/** The code the design rules hold to the design system in a package: thread's component demos (its rule demos show
 * what is refused, on purpose), and all of an app's code. Paths from the checkout's top. */
export function scopeOf(name: CheckedName, garden: Garden): { folder: string; files: string[] } | undefined {
  if (name === 'thread') return { folder: fromTop(garden, garden.demos), files: readdirSync(garden.demos, { withFileTypes: true }).filter(d => d.isFile() && isChecked(d.name)).map(d => fromTop(garden, join(garden.demos, d.name))).sort() }
  const app = packagesOf(garden.root).find(p => p.declared === 'app' && basename(p.path) === name)
  if (!app) return undefined
  const walk = (folder: string): string[] =>
    readdirSync(join(garden.root, folder), { withFileTypes: true }).flatMap(d => (d.isDirectory() ? (SKIP.test(d.name) ? [] : walk(`${folder}/${d.name}`)) : isChecked(d.name) ? [`${folder}/${d.name}`] : []))
  return { folder: app.path, files: walk(app.path).sort() }
}

/** D-056's rules on a package's code: only on the lines the branch changes since main, unless all are asked for. */
export async function design(name: CheckedName, lines: Lines, garden: Garden): Promise<Found> {
  const scope = scopeOf(name, garden)
  if (!scope) return { problems: [`No package of the workspace is the app ${name}: give its package.json "brgv": { "role": "app" }.`] }
  let changes: Changes | undefined
  if (lines === 'changed') {
    const found = changesSince(garden.root, [scope.folder])
    if ('problem' in found) return { problems: [found.problem], lines }
    changes = found
  }
  const system = await systemOf(garden.src, loadFresh)
  const files = scope.files.map(file => {
    const changed = changes ? (changes.files.get(file) ?? new Set<number>()) : undefined
    return { file, code: readFileSync(join(garden.root, file), 'utf8'), lines: changed ?? ('all' as const), ...(changed ? { changed } : {}) }
  })
  const { problems: found, allowed } = judge(files, system)
  return { problems: found, lines, ...(changes ? { compared: { main: changes.main, base: changes.base } } : {}), files: files.length, allowed: { count: allowed.length, marks: allowed } }
}

export async function check(args: { package: CheckedName; lines?: Lines }, garden: Garden) {
  const lines = args.lines ?? 'changed'
  const runs: Record<CheckName, () => Promise<Found> | Found> = {
    roles: () => ({ problems: roleProblems(packagesOf(garden.root)) }),
    design: () => design(args.package, lines, garden),
    docs: async () => ({ problems: readFileSync(garden.docs, 'utf8') === (await docsMade(garden)) ? [] : ['docs.json is not what the code makes: remake it with pnpm --filter @brgv/thread docs (brgv demo write remakes it after a demo).'] }),
    contract: async () => ({ problems: problems(await loadThread(garden)) }),
    props: async () => {
      const docs = readDocs(garden)
      return { problems: Object.entries(await loadComponents(garden.components)).flatMap(([file, entry]) => propProblems(entry.name, choicesNow(entry), docs[`component/${file}`])) }
    },
    demos: async () => {
      const docs = readDocs(garden)
      return {
        problems: Object.entries(await loadComponents(garden.components)).flatMap(([file, entry]) => {
          const demo = join(garden.demos, `${file}.tsx`)
          const shown = { name: entry.name, file: fromTop(garden, demo), code: readFileSync(demo, 'utf8'), choices: choicesNow(entry), parts: docs[`component/${file}`]?.parts ?? [] }
          return [...demoProblems(shown), ...playgroundProblems(shown)]
        }),
      }
    },
    tests: () => tests(garden.thread),
    typecheck: () => typecheck(garden.thread),
    shipped: () => {
      const read = readShipped(garden.root, LIBRARY)
      return { problems: read.problems, shipped: read.versions.map(each => `${each.world} v${each.version}`), prunable: prunable(LIBRARY, read.versions) }
    },
    pictures: () => drawAgain(garden.root, readShipped(garden.root, LIBRARY).versions),
  }
  const checks: Check[] = []
  for (const { name, says } of checksFor(args.package)) {
    let found: Found
    try {
      found = await runs[name]()
    } catch (error) {
      found = { problems: [`The ${name} check could not run: ${(error as Error).message.split('\n')[0]}`] }
    }
    const { problems: failed, ...rest } = found
    checks.push({ name, says, ok: failed.length === 0, ...(failed.length ? { problems: failed } : {}), ...rest })
  }
  return { ok: checks.every(c => c.ok), package: args.package, lines, checks }
}

/** The package's tests, as its own `test` script runs them, read from their TAP report. */
export function tests(dir: string): Found {
  // A test runner above this one (the command's own tests) must not make this run report to it instead of here.
  const { NODE_TEST_CONTEXT: _, ...env } = process.env
  const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'test/*.test.mjs'], { cwd: dir, env, encoding: 'utf8', timeout: 5 * 60_000, maxBuffer: 64 * 1024 * 1024 })
  if (run.error) return { problems: [`The tests could not run: ${run.error.message}`] }
  const { failed, ran } = readTap(run.stdout)
  if (ran === 0) return { problems: [`No tests ran: ${(run.stderr || run.stdout).trim().split('\n').slice(-3).join(' ') || 'the runner reported nothing'}.`], ran }
  if (run.status !== 0 && failed.length === 0) return { problems: [`The tests failed before reporting: ${(run.stderr || run.stdout).trim().split('\n').slice(-3).join(' ')}`], ran }
  return { problems: failed, ran }
}

/** The failed tests in a TAP report, each with the first line of its error, and how many ran. */
export function readTap(tap: string): { failed: string[]; ran: number } {
  const lines = tap.split('\n')
  const failed: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const name = lines[i].match(/^not ok \d+ - (.*)$/)?.[1]
    if (!name) continue
    let why = ''
    for (let j = i + 1; j < lines.length && lines[j].startsWith('  '); j++) {
      const error = lines[j].match(/^ {2}error: (.*)$/)?.[1]
      if (error === undefined) continue
      why = /^[|>]-?$/.test(error) ? (lines.slice(j + 1).find(l => l.trim()) ?? '').trim() : error.replace(/^'(.*)'$/, '$1')
      break
    }
    failed.push(`The test "${name}" fails${why ? `: ${why}` : '.'}`)
  }
  return { failed, ran: Number(tap.match(/^# tests (\d+)$/m)?.[1] ?? 0) }
}

/** The package's typecheck, as its own `typecheck` script runs it: one sentence per error. */
export function typecheck(dir: string): Found {
  const run = spawnSync(join(dir, 'node_modules', '.bin', 'tsc'), ['--noEmit', '--pretty', 'false'], { cwd: dir, encoding: 'utf8', timeout: 5 * 60_000, maxBuffer: 64 * 1024 * 1024 })
  if (run.error) return { problems: [`The typecheck could not run: ${run.error.message}`] }
  if (run.status === 0) return { problems: [] }
  const errors = [...run.stdout.matchAll(/^(.+?)\((\d+),\d+\): error TS\d+: (.*)$/gm)].map(([, file, line, message]) => `${file} line ${line}: ${message}`)
  return { problems: errors.length ? errors : [`The typecheck failed: ${(run.stdout || run.stderr).trim().split('\n').slice(-3).join(' ')}`] }
}
