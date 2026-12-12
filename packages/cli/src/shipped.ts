/* The shipped world versions, as brgv check world reads them (W-011, W-016, W-021): every file in @brgv/world's
   shipped folder, held to its shape, its place and the library this checkout carries, each with its still beside it;
   and the element versions that can be pruned. It reads only files, so it runs anywhere, CI included. Node only. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { SHIPPED, SHIPPED_FILE, WORLD_ID, checkShipped, convert, isPruned, labelOf, shippedFile, shippedStill, usedBy, versionsOf, type Library, type WorldRecord } from '@brgv/world'

/** One shipped world version that passes its check: where it is, from the repository's top, and its record in
 * today's format. */
export interface ShippedVersion {
  readonly world: string
  readonly version: number
  readonly file: string
  readonly still: string
  readonly record: WorldRecord
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const STILL = /^v([1-9][0-9]*)\.png$/
const numberOf = (name: string) => Number((SHIPPED_FILE.exec(name) ?? STILL.exec(name))?.[1] ?? Infinity)

/** Every shipped version in the checkout at `root` that passes its check, each world's oldest first, and what is
 * wrong in the folder, in sentences: a file that is not a version or its still, a version that fails `checkShipped`
 * (its shape, its place, the format it shipped in, the element versions it names), or one with no still. */
export function readShipped(root: string, library: Library): { problems: string[]; versions: ShippedVersion[] } {
  const problems: string[] = []
  const versions: ShippedVersion[] = []
  const folder = join(root, SHIPPED)
  if (!existsSync(folder)) return { problems: [`${SHIPPED} is missing: it is where shipped world versions live.`], versions }
  for (const entry of readdirSync(folder, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (entry.isFile() && entry.name === 'README.md') continue
    if (!entry.isDirectory() || !WORLD_ID.test(entry.name)) {
      problems.push(`${SHIPPED}/${entry.name} is not a world's folder: the shipped folder holds a folder for each world, named by its id, and its README.`)
      continue
    }
    const world = entry.name
    const names = readdirSync(join(folder, world)).sort((a, b) => numberOf(a) - numberOf(b) || a.localeCompare(b))
    for (const name of names) {
      if (STILL.test(name) && names.includes(name.replace(/\.png$/, '.json'))) continue
      const number = SHIPPED_FILE.exec(name)?.[1]
      if (number === undefined) {
        problems.push(`${SHIPPED}/${world}/${name} is not a shipped version or its still: a world's folder holds v<N>.json, each with v<N>.png beside it.`)
        continue
      }
      const at = { world, version: Number(number) }
      const [file, still] = [shippedFile(world, at.version), shippedStill(world, at.version)]
      let read: unknown
      try {
        read = JSON.parse(readFileSync(join(root, file), 'utf8'))
      } catch {
        problems.push(`${file} is not JSON.`)
        continue
      }
      const checked = checkShipped(read, at, library)
      problems.push(...checked.problems.map(problem => (problem.startsWith(file) ? problem : `${file}: ${problem}`)))
      const pictured = existsSync(join(root, still)) && readFileSync(join(root, still)).subarray(0, PNG.length).equals(PNG)
      if (!pictured) problems.push(`${file} has no still beside it: ${still}, a PNG, which the picture check draws again (W-016).`)
      // Only a version that passed its check is read further: a file that failed it may hold anything, null included.
      const converted = checked.ok ? convert((read as { record?: unknown }).record) : undefined
      if (pictured && converted?.ok) versions.push({ ...at, file, still, record: converted.record })
    }
  }
  return { problems, versions }
}

/** The element versions that can be pruned (W-021), each in a sentence: every whole version that is not its
 * element's latest, and that no shipped world version uses. The next change to that element removes it. */
export function prunable(library: Library, versions: readonly ShippedVersion[]): string[] {
  const used = new Set(versions.flatMap(each => usedBy(each.record)).map(each => `${each.element} v${each.version}`))
  return [...new Set(library.map(each => each.id))].flatMap(id => {
    const all = versionsOf(library, id)
    const latest = all.at(-1)!
    return all
      .filter(each => each !== latest && !isPruned(each) && !used.has(`${each.id} v${each.version}`))
      .map(each => `${labelOf(each)} can be pruned: it is not the latest, ${labelOf(latest)}, and no shipped world uses it.`)
  })
}
