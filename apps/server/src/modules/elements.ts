/* Elements in progress (W-036): an agent registers an element with its name and one line, then sends its code and
   controls as it builds, and asks for a still to see what the code draws. Only the latest code is kept, and a still
   is not. Nothing is deleted.

   Made elements (W-047): Bhargav approves a build on the element's page, and that build's code and controls are copied
   into element_approvals, a table only ever added to. The element's latest approval is its made build; builds sent
   after it are in progress until he approves one of them in its turn.

   Saved versions: an element of the kit or one in progress, at one set of control values and in one look, under a
   name. Saving under a name again saves over it, and one put away is archived. */
import * as elements from '@brgv/api/elements'
import type { ArgsOf } from '@brgv/api'
import { KIT, familyLook } from '@brgv/motifs'
import type { Core } from '../core.ts'
import type { Queries } from '../database.ts'
import { menuModule, type Call, type Worked } from '../menu.ts'
import { pictureOf } from '../pictures.ts'
import { Refused, STATUS } from '../refusal.ts'

type F = typeof elements

interface ElementRow {
  readonly id: string
  readonly name: string
  readonly says: string
  readonly registered_by: string
  readonly registered_at: Date
  readonly build: number
  readonly code: string
  readonly controls: elements.ElementControls
  readonly changed_at: Date
  readonly archived_at: Date | null
}

const inProgress = (row: ElementRow): elements.ElementInProgress => ({
  id: row.id,
  name: row.name,
  says: row.says,
  registeredBy: row.registered_by,
  registeredAt: row.registered_at.toISOString(),
  build: row.build,
  changedAt: row.changed_at.toISOString(),
})

/** One element's row, archived or not, or undefined. With `lock`, the row is locked until the transaction ends, so
 * two sendings of one element wait for each other. */
async function elementRow(q: Queries, id: string, lock = false): Promise<ElementRow | undefined> {
  return (await q.query<ElementRow & Record<string, unknown>>(`select * from elements where id = $1${lock ? ' for update' : ''}`, [id])).rows[0]
}

/** An element in progress by its id, or a refusal: one that is archived is not in progress. */
async function existing(q: Queries, id: string, lock = false): Promise<ElementRow> {
  const row = await elementRow(q, id, lock)
  if (!row || row.archived_at) throw new Refused(STATUS.notFound, [`No element in progress has the id ${id}: elements_list lists them.`])
  return row
}

interface SavedRow {
  readonly element: string
  readonly id: string
  readonly name: string
  readonly settings: elements.ElementValues
  readonly look: Required<elements.ElementLook>
  readonly saved_by: string
  readonly saved_at: Date
  readonly archived_at: Date | null
}

const savedOf = (row: SavedRow): elements.ElementSaved => ({ id: row.id, name: row.name, values: row.settings, look: row.look, savedBy: row.saved_by, savedAt: row.saved_at.toISOString() })

/** The controls of an element that can have saved versions: one of the kit's, which has none of its own, or one in
 * progress. Or a refusal: no element has the id. */
async function controlsOf(q: Queries, id: string): Promise<elements.ElementControls> {
  if (KIT.some(each => each.id === id)) return {}
  const row = await elementRow(q, id)
  if (!row || row.archived_at) throw new Refused(STATUS.notFound, [`No element has the id ${id}: it is not one of the kit's, and elements_list lists the ones in progress.`])
  return row.controls
}

/** An element's saved versions that are not put away, the one saved first first. */
async function savedRows(q: Queries, element: string): Promise<SavedRow[]> {
  return (await q.query<SavedRow & Record<string, unknown>>('select * from element_saves where element = $1 and archived_at is null order by seq', [element])).rows
}

interface ApprovalRow {
  readonly element: string
  readonly build: number
  readonly code: string
  readonly controls: elements.ElementControls
  readonly approved_by: string
  readonly approved_at: Date
  readonly name: string
  readonly says: string
}

const madeOf = (row: ApprovalRow): elements.ElementMade => ({ id: row.element, name: row.name, says: row.says, build: row.build, approvedBy: row.approved_by, approvedAt: row.approved_at.toISOString() })

/** Each element's latest approval, with its name and line as they are now, the one registered first first: the made
 * elements. With `element`, that one's only. An archived element is not listed. */
async function madeRows(q: Queries, element?: string): Promise<ApprovalRow[]> {
  return (await q.query<ApprovalRow & Record<string, unknown>>(
    `select distinct on (e.seq) a.element, a.build, a.code, a.controls, a.approved_by, a.approved_at, e.name, e.says
     from element_approvals a join elements e on e.id = a.element
     where e.archived_at is null ${element === undefined ? '' : 'and a.element = $1'}
     order by e.seq, a.seq desc`,
    element === undefined ? [] : [element],
  )).rows
}

export class Elements {
  readonly #core: Core
  constructor(core: Core) {
    this.#core = core
  }

  /** Safe to repeat: the same name and line again answer with the element as it is. */
  async elements_register({ name, says }: ArgsOf<F['register']>, call: Call): Promise<Worked<F['register']>> {
    const id = elements.elementIdFrom(name)
    const made = KIT.find(each => each.id === id)
    if (made) throw new Refused(STATUS.taken, [`The id ${id}, made from the name "${name}", is the kit's own ${made.name}: give the new element another name.`])
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      const added = await q.query(
        'insert into elements (id, name, says, registered_by, registered_at, changed_at) values ($1, $2, $3, $4, $5, $5) on conflict (id) do nothing',
        [id, name, says, call.label, now],
      )
      const row = (await elementRow(q, id, true))!
      if (added.rowCount === 1 || (row.name === name && row.says === says && row.archived_at === null)) return { ok: true, element: inProgress(row) }
      throw new Refused(STATUS.taken, [`The id ${id}, made from the name "${name}", is taken by the element ${row.name}${row.archived_at ? ', which is archived' : ''}: give the new element another name.`])
    })
  }

  async elements_list(): Promise<Worked<F['list']>> {
    const rows = await this.#core.database.query<ElementRow & Record<string, unknown>>('select * from elements where archived_at is null order by seq')
    return { ok: true, elements: rows.rows.map(inProgress) }
  }

  /** Safe to repeat: the same code and controls again change nothing, and the build does not go up. */
  async elements_push({ element, code, controls }: ArgsOf<F['push']>, call: Call): Promise<Worked<F['push']>> {
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      const row = await existing(q, element, true)
      const sent = JSON.stringify(controls)
      if (row.code === code && JSON.stringify(row.controls) === sent) return { ok: true, element: inProgress(row) }
      await q.query('update elements set code = $2, controls = $3, build = build + 1, pushed_by = $4, changed_at = $5 where id = $1', [element, code, sent, call.label, now])
      return { ok: true, element: inProgress((await elementRow(q, element))!) }
    })
  }

  async elements_show({ element }: ArgsOf<F['show']>): Promise<Worked<F['show']>> {
    const row = await existing(this.#core.database, element)
    return { ok: true, element: inProgress(row), code: row.code, controls: row.controls }
  }

  /** Draws the latest code sent, at the controls' values or the given ones, in the family an element starts in or the
   * given look. The picture is not kept. */
  async elements_still({ element, saved, values: given, look: asked }: ArgsOf<F['still']>): Promise<Worked<F['still']>> {
    const row = await existing(this.#core.database, element)
    if (!row.code) throw new Refused(STATUS.failsCheck, [`The element ${element} has no code yet: elements_push sends it.`])
    // A saved version gives the values and the look, where the call gives none of its own. Its values are held to
    // the controls as they are now: one that no longer fits is left out.
    const from = saved === undefined ? undefined : (await savedRows(this.#core.database, element)).find(each => each.id === saved)
    if (saved !== undefined && !from) throw new Refused(STATUS.notFound, [`The element ${element} has no saved version ${saved}: elements_saved lists them.`])
    const held = elements.valuesOf(row.controls, { ...(from ? elements.fittingValues(row.controls, from.settings) : {}), ...given })
    if (!held.ok) throw new Refused(STATUS.badArgs, held.problems)
    const dressed = familyLook(asked ?? from?.look)
    if (!dressed.ok) throw new Refused(STATUS.badArgs, dressed.problems)
    const { look } = dressed
    const { picture, numbers, said } = await this.#core.stills.element({ id: element, code: row.code, values: held.values, look })
    return { ok: true, element: inProgress(row), values: held.values, look, picture: pictureOf(picture), numbers, said: [...said] }
  }

  /** Safe to repeat: the same name again saves over the saved version with that name. */
  async elements_save({ element, name, values: given, look: asked }: ArgsOf<F['save']>, call: Call): Promise<Worked<F['save']>> {
    const id = elements.savedIdFrom(name)
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      // One save of an element at a time, so two cannot pass the most an element may have together.
      await q.query('select pg_advisory_xact_lock(hashtext($1))', [`element_saves:${element}`])
      const held = elements.valuesOf(await controlsOf(q, element), given)
      if (!held.ok) throw new Refused(STATUS.badArgs, held.problems)
      const dressed = familyLook(asked)
      if (!dressed.ok) throw new Refused(STATUS.badArgs, dressed.problems)
      const kept = await savedRows(q, element)
      if (kept.length >= elements.SAVED_MOST && !kept.some(each => each.id === id)) throw new Refused(STATUS.failsCheck, [`The element ${element} has ${elements.SAVED_MOST} saved versions, which is the most: save over one, or put one away.`])
      const row = (await q.query<SavedRow & Record<string, unknown>>(
        `insert into element_saves (element, id, name, settings, look, saved_by, saved_at) values ($1, $2, $3, $4, $5, $6, $7)
         on conflict (element, id) do update set name = excluded.name, settings = excluded.settings, look = excluded.look, saved_by = excluded.saved_by, saved_at = excluded.saved_at, archived_at = null
         returning *`,
        [element, id, name, JSON.stringify(held.values), JSON.stringify(dressed.look), call.label, now],
      )).rows[0]!
      return { ok: true, saved: savedOf(row) }
    })
  }

  async elements_saved({ element }: ArgsOf<F['saved']>): Promise<Worked<F['saved']>> {
    const q = this.#core.database
    await controlsOf(q, element)
    return { ok: true, saved: (await savedRows(q, element)).map(savedOf) }
  }

  /** Safe to repeat: one already put away stays put away. */
  async elements_unsave({ element, saved }: ArgsOf<F['unsave']>): Promise<Worked<F['unsave']>> {
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      await controlsOf(q, element)
      const put = await q.query('update element_saves set archived_at = coalesce(archived_at, $3) where element = $1 and id = $2', [element, saved, now])
      if (put.rowCount === 0) throw new Refused(STATUS.notFound, [`The element ${element} has no saved version ${saved}: elements_saved lists them.`])
      return { ok: true, saved: (await savedRows(q, element)).map(savedOf) }
    })
  }

  /** Safe to repeat: the build already made answers with its approval as first given. Refused when a newer build
   * has been sent since the one named, so his yes is never given to a build he did not see. */
  async elements_approve({ element, build }: ArgsOf<F['approve']>, call: Call): Promise<Worked<F['approve']>> {
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      // The element's row is locked, so a push waits for the approval, and the approval copies the build it names.
      const row = await existing(q, element, true)
      if (row.build === 0) throw new Refused(STATUS.failsCheck, [`The element ${row.name} has no code yet: there is no build to approve.`])
      if (build > row.build) throw new Refused(STATUS.notFound, [`The element ${row.name} has no build ${build}: its latest is build ${row.build}.`])
      const [made] = await madeRows(q, element)
      if (made?.build === build) return { ok: true, made: madeOf(made) }
      if (build < row.build) throw new Refused(STATUS.taken, [`A newer build of ${row.name} was sent since build ${build}: it is build ${row.build} now. Look at the newer build, then approve that one.`])
      await q.query(
        'insert into element_approvals (element, build, code, controls, approved_by, approved_at) values ($1, $2, $3, $4, $5, $6)',
        [element, build, row.code, JSON.stringify(row.controls), call.label, now],
      )
      return { ok: true, made: madeOf((await madeRows(q, element))[0]!) }
    })
  }

  async elements_made(): Promise<Worked<F['made']>> {
    return { ok: true, made: (await madeRows(this.#core.database)).map(madeOf) }
  }

  async elements_approved({ element }: ArgsOf<F['approved']>): Promise<Worked<F['approved']>> {
    const q = this.#core.database
    const row = await existing(q, element)
    const [made] = await madeRows(q, element)
    if (!made) throw new Refused(STATUS.notFound, [`The element ${row.name} is not made yet: Bhargav approves a build of it on its page in the lab.`])
    return { ok: true, made: madeOf(made), code: made.code, controls: made.controls }
  }
}

export const ElementsModule = menuModule('elements', elements.functions, core => new Elements(core))
