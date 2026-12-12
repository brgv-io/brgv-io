/* Rounds (W-013, W-017, W-019, W-032): every saved try at a world, each a whole copy of its record, checked with
   @brgv/world's own check before it is stored. The caller chooses a round's id before sending it, so a save is safe
   to repeat. What a round holds never changes; only its name can. Rounds are never deleted. */
import { isDeepStrictEqual } from 'node:util'
import * as rounds from '@brgv/api/rounds'
import type { ArgsOf } from '@brgv/api'
import { FORMAT, check, convert, usedBy } from '@brgv/world'
import type { Core } from '../core.ts'
import type { Queries } from '../database.ts'
import { menuModule, type Call, type Worked } from '../menu.ts'
import { bytesOf, nameOf, type Kept } from '../pictures.ts'
import { Refused, refused, STATUS } from '../refusal.ts'
import { existingWorld, summaryOf, type RoundRow } from '../rows.ts'

type F = typeof rounds

/** A value as the database gives it back once stored as JSON: -0 is 0, and so on. */
const asStored = (value: unknown): unknown => JSON.parse(JSON.stringify(value))

const roundRow = async (q: Queries, id: string): Promise<RoundRow | undefined> => (await q.query<RoundRow & Record<string, unknown>>('select * from rounds where id = $1', [id])).rows[0]

/** One round of one world, or the refusal that the world has no such round. */
async function roundOf(q: Queries, world: string, id: string): Promise<RoundRow> {
  const row = await roundRow(q, id)
  if (!row || row.world !== world) throw refused(STATUS.notFound, `The world ${world} has no round ${id}.`)
  return row
}

export class Rounds {
  readonly #core: Core
  constructor(core: Core) {
    this.#core = core
  }

  async rounds_list({ world }: ArgsOf<F['list']>): Promise<Worked<F['list']>> {
    const q = this.#core.database
    await existingWorld(q, world)
    const rows = await q.query<RoundRow & Record<string, unknown>>('select * from rounds where world = $1 order by seq desc', [world])
    return { ok: true, rounds: rows.rows.map(summaryOf) }
  }

  /** The record goes out in today's format; what is stored is not rewritten (W-032). */
  async rounds_show({ world, round }: ArgsOf<F['show']>): Promise<Worked<F['show']>> {
    const row = await roundOf(this.#core.database, world, round)
    const converted = convert(row.record)
    if (!converted.ok) throw new Refused(STATUS.failed, [`The round ${round} is stored in a shape this server cannot read:`, ...converted.problems])
    return { ok: true, round: { ...summaryOf(row), record: converted.record } }
  }

  async rounds_save(args: ArgsOf<F['save']>, call: Call): Promise<Worked<F['save']>> {
    const { world, name, step, record } = args
    // Postgres gives a uuid back in lower case, and the menu takes either: one case, so a repeat compares as the same.
    const id = args.id.toLowerCase()
    const from = args.from?.toLowerCase() ?? null
    const q = this.#core.database
    let still: Kept | undefined
    if (args.still) {
      const read = bytesOf(args.still, 'The still')
      if (!read.ok) throw refused(STATUS.badArgs, read.problem)
      still = read.kept
    }

    /* The same round again is answered with the round saved the first time. "The same" is everything the caller
       chose: the world, the name, the step, where it started, the record, the Check numbers and who saved it, and
       the still when the call sends one (the server may have drawn one since, for a round saved without). */
    const again = (row: RoundRow): Worked<F['save']> => {
      const same = row.world === world && row.name === name && row.step === step && row.from_round === from && row.saved_by === call.label
        && isDeepStrictEqual(row.record, asStored(record)) && isDeepStrictEqual(row.check_numbers, asStored(args.check ?? null)) && (!still || row.still === nameOf(still))
      if (!same) throw refused(STATUS.taken, `The id ${id} already holds another round: a new round needs a new id.`)
      return { ok: true, round: summaryOf(row) }
    }
    const saved = await roundRow(q, id)
    if (saved) return again(saved)

    const at = await existingWorld(q, world)
    if (at.archived_at) throw refused(STATUS.taken, `The world ${at.name} is archived: a round cannot be saved on it.`)
    const problems: string[] = []
    if (record.world !== world) problems.push(`The record is of the world ${record.world}, not of ${world}.`)
    if (from !== null) {
      const start = await roundRow(q, from)
      if (!start || start.world !== world) problems.push(`The round it started from, ${from}, is not a round of ${world}.`)
    }
    problems.push(...check(record, this.#core.library).problems)
    if (problems.length) throw new Refused(STATUS.failsCheck, problems)

    const stillName = still ? await this.#core.pictures.keep(still) : null
    const now = this.#core.now()
    const answer = await q.transaction(async (t): Promise<Worked<F['save']>> => {
      const locked = await existingWorld(t, world, true)
      if (locked.archived_at) throw refused(STATUS.taken, `The world ${locked.name} is archived: a round cannot be saved on it.`)
      const inserted = await t.query<RoundRow & Record<string, unknown>>(
        `insert into rounds (id, world, name, step, saved_by, saved_at, from_round, uses, still, check_numbers, format, record)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) on conflict (id) do nothing returning *`,
        [id, world, name, step, call.label, now, from, JSON.stringify(usedBy(record)), stillName, args.check ? JSON.stringify(args.check) : null, FORMAT, JSON.stringify(record)],
      )
      // Saved by a call with the same id in the meantime: answered as a repeat of that one.
      if (inserted.rowCount === 0) return again((await roundRow(t, id))!)
      await t.query('update worlds set changed_at = $2 where id = $1', [world, now])
      return { ok: true, round: summaryOf(inserted.rows[0]!) }
    })
    // A round saved without a still, as an agent's is, gets its top-view still from the renderer after it (W-032).
    if (!answer.round.still) this.#core.stills.roundSaved(answer.round.id)
    return answer
  }

  async rounds_rename({ world, round, name }: ArgsOf<F['rename']>): Promise<Worked<F['rename']>> {
    const q = this.#core.database
    await roundOf(q, world, round)
    const renamed = await q.query<RoundRow & Record<string, unknown>>('update rounds set name = $3 where id = $1 and world = $2 returning *', [round, world, name])
    return { ok: true, round: summaryOf(renamed.rows[0]!) }
  }
}

export const RoundsModule = menuModule('rounds', rounds.functions, core => new Rounds(core))
