/* Shipped world versions (W-011, W-018): what brgv.io draws, from git and never from the server. Each is one file,
   `packages/world/shipped/<world>/v<N>.json`, with its still beside it as `v<N>.png` for the picture check (W-016).
   They live in this package so that shipping is a proposal Bhargav merges (W-022). Nothing is shipped yet. */
import { z } from 'zod'
import { check, type Checked } from './check.ts'
import type { Library } from './library.ts'
import { CONVERSIONS, WorldRecord, convert, type Conversion } from './record.ts'
import { sentencesOf } from './sentences.ts'
import { Brief, WorldId } from './world.ts'

/** The folder shipped versions live in, from the repository's top. */
export const SHIPPED = 'packages/world/shipped'

/** Where one shipped version is, from the repository's top, and where its still is. */
export const shippedFile = (world: string, version: number): string => `${SHIPPED}/${world}/v${version}.json`
export const shippedStill = (world: string, version: number): string => `${SHIPPED}/${world}/v${version}.png`

/** A shipped version's file name, in its world's folder: v1.json. */
export const SHIPPED_FILE = /^v([1-9][0-9]*)\.json$/

/** One shipped world version. It carries the world's name and description as they were when it shipped, so the site
 * can say what it shows without asking the server; reference pictures are private and never ship. */
export const Shipped = z.strictObject({
  world: WorldId,
  version: z.number().int().min(1).meta({ description: "The world version's number: 1 for v1." }),
  name: Brief.shape.name,
  description: Brief.shape.description,
  record: WorldRecord,
}).meta({ title: 'Shipped world version', description: 'A world version as brgv.io draws it: the record, and what the world is called and is for.' })
export type Shipped = z.infer<typeof Shipped>

/** A shipped file as it lies in git: its record in the format it shipped in. A version never changes, so a file
 * shipped in format 1 stays in format 1 after format 2 comes, and is read through `convert`. */
const AsShipped = Shipped.extend({ record: z.record(z.string(), z.unknown()) })

/** Checks one shipped file: its shape, that it is the world and the version its place in the folder says, and its
 * record against the library, so a shipped world naming an element version the code does not carry fails (W-032).
 * The record is first taken through the conversion steps from the format it shipped in, then checked in today's. */
export function checkShipped(file: unknown, at: { readonly world: string; readonly version: number }, library: Library, conversions: readonly Conversion[] = CONVERSIONS): Checked {
  const place = shippedFile(at.world, at.version)
  const parsed = AsShipped.safeParse(file)
  if (!parsed.success) {
    return {
      ok: false,
      problems: sentencesOf(parsed.error, file, { whole: place, part: path => `${place}: "${path}"`, unknown: path => `${place} has no part called "${path}".` }),
    }
  }
  const converted = convert(parsed.data.record, conversions)
  if (!converted.ok) return { ok: false, problems: converted.problems.map(problem => `${place}: ${problem}`) }
  const found: string[] = []
  const { world, version } = parsed.data
  const { record } = converted
  if (world !== at.world || version !== at.version) found.push(`${place} holds ${world} v${version}: a shipped version lies at the place its world and number give.`)
  if (record.world !== world) found.push(`${place} holds a record of the world "${record.world}", not "${world}".`)
  found.push(...check(record, library).problems)
  return { ok: found.length === 0, problems: found }
}
