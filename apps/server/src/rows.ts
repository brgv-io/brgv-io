/* The database's rows as the menu's values: a world, its Brief, a world card, a round, a version. Every read of the
   database goes through these, so the shape of a row is said once. */
import { firstLine, type StepName } from '@brgv/world'
import type { RoundSummary } from '@brgv/api/rounds'
import type { Version } from '@brgv/api/versions'
import type { SavedBrief, World, WorldCard } from '@brgv/api/worlds'
import type { Queries } from './database.ts'
import { refused, STATUS } from './refusal.ts'

export interface WorldRow {
  readonly id: string
  readonly name: string
  readonly description: string
  readonly refs: string[]
  readonly revision: number
  readonly brief_saved_at: Date
  readonly made_at: Date
  readonly changed_at: Date
  readonly archived_at: Date | null
  /** The step its latest round was saved on: null when it has no round. */
  readonly step: StepName | null
  /** Its latest round's still: null when it has no round, or that round has none yet. */
  readonly still: string | null
}

export interface RoundRow {
  readonly id: string
  readonly world: string
  readonly name: string
  readonly step: 'terrain'
  readonly saved_by: string
  readonly saved_at: Date
  readonly from_round: string | null
  readonly uses: { element: string; version: number }[]
  readonly still: string | null
  readonly check_numbers: { fps: number; triangles: number; device: string } | null
  readonly format: number
  readonly record: unknown
}

export interface VersionRow {
  readonly world: string
  readonly number: number
  readonly round: string
  readonly made_at: Date
  readonly shipping: Version['shipping']
  readonly pull_request: string | null
}

const iso = (date: Date) => date.toISOString()

const LATEST = (column: string) => `(select r.${column} from rounds r where r.world = w.id order by r.seq desc limit 1)`

/** A world's row, with its latest round's step and still. */
export const WORLD_SELECT = `select w.*, ${LATEST('step')} as step, ${LATEST('still')} as still from worlds w`

/** One world's row, or undefined. With `lock`, the row is locked until the transaction ends, so two changes to one
 * world wait for each other. */
export async function worldRow(q: Queries, id: string, lock = false): Promise<WorldRow | undefined> {
  if (lock) await q.query('select 1 from worlds where id = $1 for update', [id])
  return (await q.query<WorldRow & Record<string, unknown>>(`${WORLD_SELECT} where w.id = $1`, [id])).rows[0]
}

/** One world's row, or the refusal that there is no such world. */
export async function existingWorld(q: Queries, id: string, lock = false): Promise<WorldRow> {
  const row = await worldRow(q, id, lock)
  if (!row) throw refused(STATUS.notFound, `There is no world ${id}.`)
  return row
}

export const briefOf = (row: WorldRow): SavedBrief => ({
  name: row.name,
  description: row.description,
  references: [...row.refs],
  revision: row.revision,
  savedAt: iso(row.brief_saved_at),
})

export const worldOf = (row: WorldRow): World => ({
  id: row.id,
  brief: briefOf(row),
  step: row.step ?? 'terrain',
  madeAt: iso(row.made_at),
  changedAt: iso(row.changed_at),
  archived: row.archived_at !== null,
})

export const cardOf = (row: WorldRow): WorldCard => ({
  id: row.id,
  name: row.name,
  line: firstLine(row.description),
  still: row.still,
  step: row.step ?? 'terrain',
  changedAt: iso(row.changed_at),
})

export const summaryOf = (row: RoundRow): RoundSummary => ({
  id: row.id,
  world: row.world,
  name: row.name,
  step: row.step,
  savedBy: row.saved_by,
  savedAt: iso(row.saved_at),
  from: row.from_round,
  uses: row.uses,
  still: row.still,
  check: row.check_numbers,
})

export const versionOf = (row: VersionRow): Version => ({
  world: row.world,
  number: row.number,
  round: row.round,
  madeAt: iso(row.made_at),
  shipping: row.shipping,
  pullRequest: row.pull_request,
})
