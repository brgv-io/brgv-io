/* The land stack (W-015): Terrain's elements, made one after another in Terrain's order, each taking the land as
   those before it left it and handing it on. Nothing here draws; `@brgv/world/draw` draws what this makes. */
import { check } from './check.ts'
import { labelOf, type ElementVersion } from './element.ts'
import { FLAT, type Land } from './land.ts'
import { find, type Library } from './library.ts'
import type { Placed, WorldRecord } from './record.ts'

/** One placed element at one of its stages: the element by its place in Terrain's list, from 0, because one element
 * can be placed more than once. */
export interface Shown {
  readonly at: number
  readonly stage: string
}

/** One element of the stack, made. */
export interface Laid<Part = unknown> {
  /** Its place in Terrain's list, from 0. */
  readonly at: number
  readonly placed: Placed
  readonly version: ElementVersion
  /** The stage it was made to, when it was made only that far. */
  readonly stage?: string
  readonly part: Part
  /** The land as it was handed to this element, and as this element left it. */
  readonly before: Land
  readonly land: Land
}

export type Stacked =
  | {
      readonly ok: true
      readonly record: WorldRecord
      /** The elements that are seen, in Terrain's order. */
      readonly laid: readonly Laid[]
      /** The land as the last element made left it. */
      readonly land: Land
      /** Whether any element made has shaped the land. When none has, the land is still the level one it began as. */
      readonly shaped: boolean
    }
  | { readonly ok: false; readonly problems: readonly string[] }

/** Makes a record's land: every element of Terrain, in order, each handed the land as those before it left it. The
 * record is first held to `check`, so a wrong order is refused in the check's own words ("Sand needs a shape under
 * it") and nothing is made from a record that would not be stored.
 *
 * With `shown`, one placed element is seen at one of its stages. At its last stage it is whole, and so is everything
 * else: the element in its terrain. At an earlier stage it is seen by itself, made only that far, on the land the
 * elements before it left: they are made for their land and are not among `laid`, and those after it are not made. */
export function stack(record: unknown, library: Library, shown?: Shown): Stacked {
  const checked = check(record, library)
  if (!checked.ok) return { ok: false, problems: checked.problems }
  const { terrain } = record as WorldRecord
  const versions = terrain.map(placed => find(library, placed.element, placed.version) as ElementVersion)

  let alone = false
  if (shown) {
    const version = versions[shown.at]
    if (!Number.isInteger(shown.at) || !version) {
      return { ok: false, problems: [`Terrain has no element at place ${shown.at}: it holds ${terrain.length}, counted from 0.`] }
    }
    const stages = version.stages.map(stage => stage.value)
    if (!stages.includes(shown.stage)) {
      return { ok: false, problems: [`${labelOf(version)} has no stage called "${shown.stage}": its stages are ${stages.join(', ')}.`] }
    }
    alone = shown.stage !== stages.at(-1)
  }

  const laid: Laid[] = []
  let land = FLAT
  let shaped = false
  for (const [at, placed] of terrain.entries()) {
    if (alone && at > shown!.at) break
    const version = versions[at]!
    const stage = alone && at === shown!.at ? shown!.stage : undefined
    const made = version.make(placed.settings, land, stage)
    if (made.land !== land) shaped = true
    if (!alone || at === shown!.at) laid.push({ at, placed, version, ...(stage ? { stage } : {}), part: made.part, before: land, land: made.land })
    land = made.land
  }
  return { ok: true, record: record as WorldRecord, laid, land, shaped }
}
