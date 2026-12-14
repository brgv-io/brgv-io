/* The world versions shipped to brgv.io (W-011): read from @brgv/world's shipped folder in git when the site is built,
   never from brgv.io's server. Each file is held to the same check `brgv check world` holds it to, through the
   conversion steps from the format it shipped in, so a broken one fails the build rather than drawing wrong. Server
   only: it reads files. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { LIBRARY } from '@brgv/motifs'
import { SHIPPED, SHIPPED_FILE, WORLD_ID, checkShipped, convert, type WorldRecord } from '@brgv/world'

/** One shipped world version, its record in today's format. */
export interface ShippedWorld {
  readonly world: string
  readonly version: number
  readonly name: string
  readonly description: string
  readonly record: WorldRecord
}

/** @brgv/world's shipped folder (SHIPPED), from this app's folder, where Next.js runs. It is spelled out so the build
 * can tell which files the page reads, and takes those along, not the whole repository. */
const FOLDER = join(process.cwd(), '..', '..', 'packages', 'world', 'shipped')

/** Each world's newest shipped version, by world id. */
export function shippedWorlds(): ShippedWorld[] {
  if (!FOLDER.endsWith(SHIPPED) || !existsSync(FOLDER)) throw new Error(`${SHIPPED} is not at ${FOLDER}: Next.js runs in apps/web.`)
  return readdirSync(FOLDER, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && WORLD_ID.test(entry.name))
    .flatMap(entry => {
      const numbers = readdirSync(join(FOLDER, entry.name)).map(name => Number(SHIPPED_FILE.exec(name)?.[1] ?? 0)).filter(Boolean)
      if (!numbers.length) return []
      const version = Math.max(...numbers)
      const file: unknown = JSON.parse(readFileSync(join(FOLDER, entry.name, `v${version}.json`), 'utf8'))
      const checked = checkShipped(file, { world: entry.name, version }, LIBRARY)
      if (!checked.ok) throw new Error(checked.problems.join(' '))
      const shipped = file as Omit<ShippedWorld, 'record'> & { record: unknown }
      const converted = convert(shipped.record)
      if (!converted.ok) throw new Error(converted.problems.join(' '))
      return [{ world: shipped.world, version: shipped.version, name: shipped.name, description: shipped.description, record: converted.record }]
    })
    .sort((a, b) => a.world.localeCompare(b.world))
}

export const shippedWorld = (world: string): ShippedWorld | undefined => shippedWorlds().find(each => each.world === world)
