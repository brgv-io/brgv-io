/* check: six checks on thread, in order, each passing or failing with sentences. It writes nothing. */
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { problems } from '@brgv/item'
import { fromTop, loadComponents, loadThread, readDocs, type Garden } from '../garden.ts'
import { demoProblems, propProblems } from '../rules.ts'
import { choicesNow } from './choices.ts'
import { docsMade } from './demo.ts'

export interface Check {
  readonly name: string
  readonly says: string
  readonly ok: boolean
  readonly problems?: readonly string[]
  /** How many tests ran, for the tests. */
  readonly ran?: number
}

/** What each check holds, in the order they run. */
export const CHECKS = [
  { name: 'docs', says: 'docs.json is what the code makes.' },
  { name: 'contract', says: 'Every item keeps the item contract.' },
  { name: 'props', says: 'Every choice is a real prop of its component.' },
  { name: 'demos', says: 'Every demo uses its choices and draws no pictures of them.' },
  { name: 'tests', says: "thread's tests pass." },
  { name: 'typecheck', says: 'thread typechecks.' },
] as const

type Found = { problems: string[]; ran?: number }

export async function check(_args: { package: 'thread' }, garden: Garden) {
  const runs: Record<(typeof CHECKS)[number]['name'], () => Promise<Found> | Found> = {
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
          return demoProblems({ name: entry.name, file: fromTop(garden, demo), code: readFileSync(demo, 'utf8'), choices: choicesNow(entry), parts: docs[`component/${file}`]?.parts ?? [] })
        }),
      }
    },
    tests: () => tests(garden.thread),
    typecheck: () => typecheck(garden.thread),
  }
  const checks: Check[] = []
  for (const { name, says } of CHECKS) {
    let found: Found
    try {
      found = await runs[name]()
    } catch (error) {
      found = { problems: [`The ${name} check could not run: ${(error as Error).message.split('\n')[0]}`] }
    }
    checks.push({ name, says, ok: found.problems.length === 0, ...(found.problems.length ? { problems: found.problems } : {}), ...(found.ran !== undefined ? { ran: found.ran } : {}) })
  }
  return { ok: checks.every(c => c.ok), package: 'thread', checks }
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
