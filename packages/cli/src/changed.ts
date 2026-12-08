/* The lines a branch changes, so the design rules hold new work to the design system and leave old code be (D-056).
   Compared with where the branch left main: what is committed since, staged, unstaged, and new files not yet added.
   Deleted lines change nothing; a moved file counts only where it changed. */
import { spawnSync } from 'node:child_process'

/** Each changed file, by its path from the checkout's top, and its lines that are new or changed; `all` for a new file. */
export type Changed = ReadonlyMap<string, ReadonlySet<number> | 'all'>

export interface Changes {
  /** What it compares with: the commit where the branch left main, and the main it found. */
  readonly base: string
  readonly main: string
  readonly files: Changed
}

/** The mains it looks for, in order. */
export const MAINS = ['main', 'origin/main'] as const

const git = (root: string, args: readonly string[]) => spawnSync('git', ['-C', root, '-c', 'core.quotePath=false', ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

/** The lines each file gains in a diff with no context (`git diff -U0`), by the file's new path. */
export function addedLines(diff: string): Map<string, Set<number>> {
  const files = new Map<string, Set<number>>()
  let file: string | undefined
  for (const line of diff.split('\n')) {
    const to = /^\+\+\+ (?:b\/(.*)|\/dev\/null)$/.exec(line)
    if (to) {
      file = to[1]?.replace(/^"(.*)"$/, '$1')
      if (file && !files.has(file)) files.set(file, new Set())
      continue
    }
    const hunk = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(line)
    if (hunk && file) {
      const start = Number(hunk[1])
      const count = hunk[2] === undefined ? 1 : Number(hunk[2])
      for (let n = start; n < start + count; n++) files.get(file)!.add(n)
    }
  }
  return files
}

/** What the branch changes under the given folders (paths from the checkout's top), or a sentence saying why it
 * cannot tell: no git, or no main to compare with. */
export function changesSince(root: string, folders: readonly string[]): Changes | { readonly problem: string } {
  const top = git(root, ['rev-parse', '--show-toplevel'])
  if (top.status !== 0) return { problem: `The checkout at ${root} is not a git repository, so the lines this branch changes cannot be found: check every line with --all-lines.` }
  const main = MAINS.find(ref => git(root, ['rev-parse', '--verify', '--quiet', `${ref}^{commit}`]).status === 0)
  if (!main) return { problem: `There is no ${MAINS.join(' or ')} to compare this branch with, so the lines it changes cannot be found: fetch main, or check every line with --all-lines.` }
  const base = git(root, ['merge-base', 'HEAD', main]).stdout.trim()
  if (!base) return { problem: `This branch shares no history with ${main}, so the lines it changes cannot be found: check every line with --all-lines.` }
  const diff = git(root, ['diff', '-U0', '--no-color', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/', '-M', '--relative', base, '--', ...folders])
  if (diff.status !== 0) return { problem: `git diff could not run: ${diff.stderr.trim().split('\n')[0]}` }
  const files: Map<string, Set<number> | 'all'> = addedLines(diff.stdout)
  const untracked = git(root, ['ls-files', '--others', '--exclude-standard', '--', ...folders]).stdout.split('\n').filter(Boolean)
  for (const file of untracked) files.set(file, 'all')
  return { base, main, files }
}
