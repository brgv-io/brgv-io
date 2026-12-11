/* A Brief's reference pictures (W-014): a picture uploads when it is added, the folder keeps it, and the Brief
   lists it by name. Taking one out of the Brief leaves its file: nothing is deleted. Each change to the list is a
   change to the Brief, so it counts as a revision. */
import * as references from '@brgv/api/references'
import type { ArgsOf } from '@brgv/api'
import type { Core } from '../core.ts'
import { menuModule, type Worked } from '../menu.ts'
import { bytesOf } from '../pictures.ts'
import { refused, STATUS } from '../refusal.ts'
import { briefOf, existingWorld, worldRow } from '../rows.ts'

type F = typeof references

export class References {
  readonly #core: Core
  constructor(core: Core) {
    this.#core = core
  }

  async references_add({ world, picture }: ArgsOf<F['add']>): Promise<Worked<F['add']>> {
    const read = bytesOf(picture)
    if (!read.ok) throw refused(STATUS.badArgs, read.problem)
    await existingWorld(this.#core.database, world)
    // Kept before the Brief lists it, so a Brief never names a picture the folder lacks. If the Brief's change then
    // fails, the file stays unlisted, which costs nothing: nothing is deleted.
    const name = await this.#core.pictures.keep(read.kept)
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      const row = await existingWorld(q, world, true)
      if (!row.refs.includes(name)) {
        await q.query('update worlds set refs = array_append(refs, $2), revision = revision + 1, brief_saved_at = $3, changed_at = $3 where id = $1', [world, name, now])
      }
      return { ok: true, picture: name, brief: briefOf((await worldRow(q, world))!) }
    })
  }

  async references_remove({ world, picture }: ArgsOf<F['remove']>): Promise<Worked<F['remove']>> {
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      const row = await existingWorld(q, world, true)
      if (row.refs.includes(picture)) {
        await q.query('update worlds set refs = array_remove(refs, $2), revision = revision + 1, brief_saved_at = $3, changed_at = $3 where id = $1', [world, picture, now])
      }
      return { ok: true, brief: briefOf((await worldRow(q, world))!) }
    })
  }
}

export const ReferencesModule = menuModule('references', references.functions, core => new References(core))
