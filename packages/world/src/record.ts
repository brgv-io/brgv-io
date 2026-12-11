/* A world's record: one JSON document, stored whole in every round (W-019). Format 1 holds only what the first
   slice builds (W-033): Terrain, an ordered list of placed elements. The Brief is the world's, saved on its own, and
   is not in the record (W-014). The record carries its format number, so its shape can change later through
   conversion steps, and a round saved in an old format still opens: rounds are never rewritten (W-032). */
import { z } from 'zod'
import { sentencesOf } from './sentences.ts'
import { STEP_NAMES, WorldId, type StepName } from './world.ts'

/** The format this code writes. A change to the record's shape is a new number here, a new schema, and a step in
 * `CONVERSIONS` from the format before. */
export const FORMAT = 1

/** An element's id: lower case words and dashes, such as dunes. */
export const ELEMENT_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** A placed element (W-012): an element version, and this placing's own settings. One element can be placed many
 * times, each with its own settings. What the settings may be is the element version's to say: `check` holds them to
 * its schema. */
export const Placed = z.strictObject({
  element: z.string().regex(ELEMENT_ID, { error: 'must be an element\'s id: lower case words and dashes, such as dunes.' }).meta({ description: "The element's id in the library, such as dunes." }),
  version: z.number().int().min(1).meta({ description: 'Which version of the element: 1 for v1. A placed element stays on its version until it is updated.' }),
  settings: z.record(z.string(), z.unknown()).meta({ description: "This placing's settings, in the shape its element version's own schema says." }),
}).meta({ title: 'Placed element', description: 'An element version placed in a world, with its own settings.' })
export type Placed = z.infer<typeof Placed>

/** Record format 1. */
export const WorldRecord = z.strictObject({
  format: z.literal(FORMAT).meta({ description: 'The format this record is written in.' }),
  world: WorldId,
  terrain: z.array(Placed).meta({ description: 'Terrain: the elements that build the land, in build order. Each takes the land as those before it left it.' }),
}).meta({ title: 'World record', description: "A world's record: one document, stored whole in every round." })
export type WorldRecord = z.infer<typeof WorldRecord>

/** The steps a record of this format can be saved on: those whose part it holds. */
export const SAVED_ON = ['terrain'] as const satisfies readonly StepName[]
export type SavedOn = (typeof SAVED_ON)[number]
export const SavedOn = z.enum(SAVED_ON).meta({ description: `The step a round was saved on: one of the steps this format holds a part for (of ${STEP_NAMES.join(', ')}).` })

/** A new world's record: the plain start a draft begins from. */
export const emptyRecord = (world: string): WorldRecord => ({ format: FORMAT, world, terrain: [] })

/** An element version a record uses. */
export interface Used {
  readonly element: string
  readonly version: number
}

/** The element versions a record uses, each once, in the order it first places them. */
export function usedBy(record: WorldRecord): Used[] {
  const seen = new Set<string>()
  return record.terrain.flatMap(({ element, version }) => {
    const key = `${element} v${version}`
    if (seen.has(key)) return []
    seen.add(key)
    return [{ element, version }]
  })
}

/** One conversion step: it takes a record written in the format `from` and gives the same world in the format after
 * it. It is small and plain, reads nothing but the record, and is never removed, so every round ever saved opens. */
export interface Conversion {
  readonly from: number
  /** What changed between the two formats, in one sentence. */
  readonly says: string
  readonly step: (record: Record<string, unknown>) => Record<string, unknown>
}

/** The conversion steps, one for each format before `FORMAT`. Empty: format 1 is the first. */
export const CONVERSIONS: readonly Conversion[] = []

export type Converted = { readonly ok: true; readonly record: WorldRecord } | { readonly ok: false; readonly problems: readonly string[] }

/** The record's own names, as its problems say them. */
export const RECORD_NAMES = {
  whole: 'The record',
  part: (path: string) => `The record's "${path}"`,
  unknown: (path: string) => `The record has no part called "${path}".`,
}

/** A stored record in today's format: taken through each conversion step from the format it was written in, then
 * held to today's shape. What was stored is not changed. It refuses a record with no format number, one from a newer
 * format than this code knows, and one no step leads on from or can read; it never throws. It does not look at the elements: that is `check`. */
export function convert(stored: unknown, conversions: readonly Conversion[] = CONVERSIONS): Converted {
  const written = (stored as { format?: unknown } | null | undefined)?.format
  if (typeof stored !== 'object' || stored === null || Array.isArray(stored) || typeof written !== 'number' || !Number.isInteger(written)) {
    return { ok: false, problems: ['The record does not say which format it is written in.'] }
  }
  if (written > FORMAT) return { ok: false, problems: [`The record is written in format ${written}, and this code reads up to format ${FORMAT}: it was saved by newer code.`] }
  let record: Record<string, unknown>
  try {
    record = structuredClone(stored) as Record<string, unknown>
  } catch {
    return { ok: false, problems: ['The record holds something that is not plain data, so it is not a stored record.'] }
  }
  for (let format = written; format < FORMAT; format++) {
    const conversion = conversions.find(each => each.from === format)
    if (!conversion) return { ok: false, problems: [`The record is written in format ${format}, and no conversion step leads from it to format ${format + 1}.`] }
    let next: unknown
    try {
      next = conversion.step(record)
    } catch {
      return { ok: false, problems: [`The conversion step from format ${format} could not read the record: it is not in the shape of format ${format}.`] }
    }
    if (typeof next !== 'object' || next === null || (next as { format?: unknown }).format !== format + 1) {
      return { ok: false, problems: [`The conversion step from format ${format} did not give a record in format ${format + 1}.`] }
    }
    record = next as Record<string, unknown>
  }
  const parsed = WorldRecord.safeParse(record)
  return parsed.success ? { ok: true, record: parsed.data } : { ok: false, problems: sentencesOf(parsed.error, record, RECORD_NAMES) }
}
