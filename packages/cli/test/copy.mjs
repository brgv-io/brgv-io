// A copy of the checkout's thread, for the tests that write: the command runs on it through BRGV_ROOT and the real
// thread is never touched. Its node_modules is the real one, linked, so it resolves, builds docs and typechecks as
// thread does.
import { spawnSync } from 'node:child_process'
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = fileURLToPath(new URL('../../../', import.meta.url))
const MAIN = fileURLToPath(new URL('../src/main.ts', import.meta.url))

export function copyOfThread() {
  const root = mkdtempSync(join(tmpdir(), 'brgv-'))
  cpSync(join(ROOT, 'tsconfig.base.json'), join(root, 'tsconfig.base.json'))
  mkdirSync(join(root, 'apps', 'swatch'), { recursive: true })
  cpSync(join(ROOT, 'apps', 'swatch', 'package.json'), join(root, 'apps', 'swatch', 'package.json'))
  const thread = join(ROOT, 'packages', 'thread')
  cpSync(thread, join(root, 'packages', 'thread'), { recursive: true, filter: from => !from.startsWith(join(thread, 'node_modules')) })
  symlinkSync(join(thread, 'node_modules'), join(root, 'packages', 'thread', 'node_modules'))
  return { root, thread: join(root, 'packages', 'thread'), remove: () => rmSync(root, { recursive: true, force: true }) }
}

/** Runs the command on a checkout, with its stdin, and reads its answer. */
export function brgv(root, args, input) {
  const run = spawnSync(process.execPath, [MAIN, ...args], { env: { ...process.env, BRGV_ROOT: root }, input: input ?? '', encoding: 'utf8', timeout: 5 * 60_000 })
  let answer
  try {
    answer = JSON.parse(run.stdout)
  } catch {
    answer = run.stdout
  }
  return { code: run.status, answer, stderr: run.stderr }
}
