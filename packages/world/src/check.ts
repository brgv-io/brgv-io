/* The record's check: the one piece of code the lab, `brgv` and the server all hold a record to, and the server
   stores no record that fails it (W-009, W-019, W-032). It needs the library handed to it, because each placed
   element's settings are held to that element version's own schema. */
import { LAYERS, isPruned, labelOf, type Layer, type Place } from './element.ts'
import { find, versionsOf, type Library } from './library.ts'
import { FORMAT, RECORD_NAMES, WorldRecord } from './record.ts'
import { sentencesOf } from './sentences.ts'

/** What a check answers: `ok`, and a plain sentence for each problem. No problems when it is ok. */
export interface Checked {
  readonly ok: boolean
  readonly problems: readonly string[]
}

/** Where each place is, as a sentence says it. */
const GOES: Readonly<Record<Place, string>> = { terrain: 'in Terrain', station: 'at a station', path: "on the path's surface" }

const nth = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`

/** Checks a record against a library. It passes when the record is in today's format and shape; every placed
 * element names a version the library holds whole, one that can go where it is placed; each one's settings fit that
 * version's own schema; and Terrain's order gives every element what it needs before it. Each failure is a sentence:
 * "Dunes v5 isn't merged yet", "Terrain needs Dunes v2, which is gone", "Sand needs a shape under it". */
export function check(record: unknown, library: Library): Checked {
  const problems = [...new Set(problemsIn(record, library))]
  return { ok: problems.length === 0, problems }
}

function problemsIn(record: unknown, library: Library): string[] {
  const written = (record as { format?: unknown } | null | undefined)?.format
  if (typeof written === 'number' && Number.isInteger(written) && written !== FORMAT) {
    return [written > FORMAT
      ? `The record is written in format ${written}, and this code reads up to format ${FORMAT}: it was saved by newer code.`
      : `The record is written in format ${written}, and a record is checked in format ${FORMAT}: take it through its conversion steps first.`]
  }
  const parsed = WorldRecord.safeParse(record)
  if (!parsed.success) return sentencesOf(parsed.error, record, RECORD_NAMES)

  const found: string[] = []
  const terrain = parsed.data.terrain
  const given = new Set<Layer>()
  /* Whether every element so far is one the library holds whole. After one it does not, the order is not judged:
     what the missing one gives is not known. */
  let whole = true
  terrain.forEach((placed, at) => {
    const versions = versionsOf(library, placed.element)
    if (versions.length === 0) {
      whole = false
      return void found.push(`Terrain names the element "${placed.element}", which is not in the library.`)
    }
    const newest = versions.at(-1)!
    const latest = versions.filter(each => !isPruned(each)).at(-1)
    const version = find(library, placed.element, placed.version)
    if (!version) {
      whole = false
      const label = labelOf({ name: newest.name, version: placed.version })
      return void found.push(placed.version > newest.version ? `${label} isn't merged yet: the library's latest is ${labelOf(newest)}.` : `${label} is not in the library.`)
    }
    if (isPruned(version)) {
      whole = false
      return void found.push(`Terrain needs ${labelOf(version)}, which is gone${latest ? `: the library's latest is ${labelOf(latest)}` : ''}.`)
    }

    const label = labelOf(version)
    const where = terrain.filter(each => each.element === placed.element).length > 1 ? `${label} (${nth(at + 1)} in Terrain)` : label
    if (!version.places.includes('terrain')) found.push(`${where} can't go in Terrain: it goes ${version.places.map(place => GOES[place]).join(' or ')}.`)
    const settings = version.settings.safeParse(placed.settings)
    if (!settings.success) {
      found.push(...sentencesOf(settings.error, placed.settings, {
        whole: `${where}: its settings`,
        part: path => `${where}: the setting "${path}"`,
        unknown: path => `${where} has no setting called "${path}".`,
      }))
    }
    if (whole) for (const need of version.needs) if (!given.has(need)) found.push(`${version.name} needs ${LAYERS[need].needed}: nothing before it in Terrain ${LAYERS[need].does}.`)
    for (const layer of version.gives) given.add(layer)
  })
  return found
}
