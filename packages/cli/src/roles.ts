/* Each package's role: what an agent may do to it. A package says its own in its package.json
   ("brgv": { "role": … }). One that says none, or one not listed here, is held as rules: the check fails, and until it
   passes the package is as protected as anything is. Node only. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const ROLES = {
  'design-system': 'What everything is built with, tokens included. Agents build with it; a change to it is a proposal Bhargav merges (D-053).',
  rules: 'What judges the work: the item contract, the brgv command and its checks. Agents never change it.',
  app: 'What is built with the design system. Agents change it freely (D-052).',
} as const

export type Role = keyof typeof ROLES

/** A package of the workspace: its name, its folder from the repository's top ('.' for the top itself), and the role
 * its package.json declares, as written. */
export interface Placed {
  readonly name: string
  readonly path: string
  readonly declared: unknown
}

export const isRole = (role: unknown): role is Role => typeof role === 'string' && Object.hasOwn(ROLES, role)

/** The folders pnpm-workspace.yaml makes packages of, such as `packages/*`. */
function globsOf(root: string): string[] {
  const yaml = readFileSync(join(root, 'pnpm-workspace.yaml'), 'utf8')
  return [...yaml.matchAll(/^\s*-\s*["']?([^"'\s]+)["']?\s*$/gm)].map(m => m[1]!)
}

/** Every package of the workspace, the top included, with the role each declares. */
export function packagesOf(root: string): Placed[] {
  const folders = ['.', ...globsOf(root).flatMap(glob => {
    if (!glob.endsWith('/*')) return [glob]
    const parent = glob.slice(0, -2)
    return readdirSync(join(root, parent), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => `${parent}/${d.name}`)
  })]
  return folders
    .filter(path => existsSync(join(root, path, 'package.json')))
    .map(path => {
      const json = JSON.parse(readFileSync(join(root, path, 'package.json'), 'utf8')) as { name?: string; brgv?: { role?: unknown } }
      return { name: json.name ?? path, path, declared: json.brgv?.role }
    })
}

/** What is wrong with the roles, in sentences: a package with no role, or one that is not design-system, rules or app. */
export function roleProblems(packages: readonly Placed[]): string[] {
  const roles = Object.keys(ROLES).join(', ')
  return packages.flatMap(({ name, path, declared }) => {
    if (declared === undefined) return [`${name} (${path}) declares no role: give its package.json "brgv": { "role": … }, one of ${roles}.`]
    if (!isRole(declared)) return [`${name} (${path}) declares the role ${JSON.stringify(declared)}, which is not one of ${roles}.`]
    return []
  })
}

/** The role that holds a file, by its path from the repository's top: the role of the innermost package it is in.
 * A package with no role, or an unknown one, holds its files as rules. */
export function roleOf(packages: readonly Placed[], file: string): Role {
  const inside = packages.filter(p => p.path === '.' || file === p.path || file.startsWith(`${p.path}/`))
  const innermost = inside.sort((a, b) => (b.path === '.' ? 0 : b.path.length) - (a.path === '.' ? 0 : a.path.length))[0]
  return innermost && isRole(innermost.declared) ? innermost.declared : 'rules'
}
