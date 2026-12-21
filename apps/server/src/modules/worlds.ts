/* Worlds and their Briefs (W-014, W-017, W-032): made by Bhargav when "Next: Terrain" is pressed, or by an
   agent (W-049), the Brief saved straight here, archived and never deleted. */
import * as worlds from '@brgv/api/worlds'
import type { ArgsOf } from '@brgv/api'
import { worldIdFrom } from '@brgv/world'
import type { Core } from '../core.ts'
import { menuModule, type Worked } from '../menu.ts'
import { Refused, STATUS } from '../refusal.ts'
import { WORLD_SELECT, briefOf, cardOf, existingWorld, worldOf, worldRow, type WorldRow } from '../rows.ts'

type F = typeof worlds

export class Worlds {
  readonly #core: Core
  constructor(core: Core) {
    this.#core = core
  }

  async worlds_list(): Promise<Worked<F['list']>> {
    const rows = await this.#core.database.query<WorldRow & Record<string, unknown>>(`${WORLD_SELECT} where w.archived_at is null order by w.changed_at desc, w.id`)
    return { ok: true, worlds: rows.rows.map(cardOf) }
  }

  async worlds_show({ world }: ArgsOf<F['show']>): Promise<Worked<F['show']>> {
    return { ok: true, world: worldOf(await existingWorld(this.#core.database, world)) }
  }

  /** Safe to repeat: the same name and description again, while the world is still as it was made, answer with it. */
  async worlds_create({ name, description }: ArgsOf<F['create']>): Promise<Worked<F['create']>> {
    const id = worldIdFrom(name)
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      const made = await q.query(
        `insert into worlds (id, name, description, revision, brief_saved_at, made_at, changed_at) values ($1, $2, $3, 1, $4, $4, $4) on conflict (id) do nothing`,
        [id, name, description, now],
      )
      const row = (await worldRow(q, id, true))!
      if (made.rowCount === 1) return { ok: true, world: worldOf(row) }
      const asMade = row.revision === 1 && row.name === name && row.description === description && row.archived_at === null
      if (asMade) return { ok: true, world: worldOf(row) }
      throw new Refused(STATUS.taken, [`The id ${id}, made from the name "${name}", is taken by the world ${row.name}${row.archived_at ? ', which is archived' : ''}: give the new world another name.`])
    })
  }

  /** Refused, with the newer Brief, when another device saved the Brief since the revision this change started from
   * (W-032). A change the Brief already says is not refused: a retry after a timeout changes nothing. */
  async worlds_brief({ world, from, name, description }: ArgsOf<F['brief']>): Promise<Worked<F['brief']>> {
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      const row = await existingWorld(q, world, true)
      if (row.name === name && row.description === description) return { ok: true, brief: briefOf(row) }
      if (from !== row.revision) {
        const since = from < row.revision ? `The Brief of ${row.name} was saved since revision ${from}, from another device: it is at revision ${row.revision} now.` : `The Brief of ${row.name} has no revision ${from} yet: it is at revision ${row.revision}.`
        throw new Refused(STATUS.taken, [`${since} Look at the newer Brief, then make the change again.`], { brief: briefOf(row) })
      }
      await q.query('update worlds set name = $2, description = $3, revision = revision + 1, brief_saved_at = $4, changed_at = $4 where id = $1', [world, name, description, now])
      return { ok: true, brief: briefOf((await worldRow(q, world))!) }
    })
  }

  async worlds_archive({ world }: ArgsOf<F['archive']>): Promise<Worked<F['archive']>> {
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      await existingWorld(q, world, true)
      await q.query('update worlds set archived_at = $2 where id = $1 and archived_at is null', [world, now])
      return { ok: true, world: worldOf((await worldRow(q, world))!) }
    })
  }
}

export const WorldsModule = menuModule('worlds', worlds.functions, core => new Worlds(core))
