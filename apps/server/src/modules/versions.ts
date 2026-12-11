/* World versions (W-011, W-017): a round promoted by "Make this vN", numbered in order, never changed and never
   deleted; then where its pull request stands on its way to git. */
import * as versions from '@brgv/api/versions'
import type { ArgsOf } from '@brgv/api'
import type { Shipping, Version } from '@brgv/api/versions'
import type { Core } from '../core.ts'
import { menuModule, type Worked } from '../menu.ts'
import { Refused, refused, STATUS } from '../refusal.ts'
import { existingWorld, versionOf, type VersionRow } from '../rows.ts'

type F = typeof versions

/** Why a version may not move from where it stands to `next`, in sentences: empty when it may. The menu's one rule:
 * a shipped version stays shipped. Its pull request is fixed once it has merged, too. All of the rule is here, so it
 * is one place to change if Bhargav decides otherwise. */
export function shippingProblems(now: Version, next: { readonly shipping: Shipping; readonly pullRequest: string }): string[] {
  if (now.shipping !== 'shipped') return []
  if (next.shipping !== 'shipped') return [`v${now.number} of ${now.world} is shipped, and a shipped version stays shipped.`]
  if (next.pullRequest !== now.pullRequest) return [`v${now.number} of ${now.world} shipped with ${now.pullRequest}, and that stays its pull request.`]
  return []
}

export class Versions {
  readonly #core: Core
  constructor(core: Core) {
    this.#core = core
  }

  /** Safe to repeat: the caller says the number, so the same version from the same round again answers with it. */
  async versions_make({ world, round: given, number }: ArgsOf<F['make']>): Promise<Worked<F['make']>> {
    // Postgres gives a uuid back in lower case, and the menu takes either: one case, so a repeat compares as the same.
    const round = given.toLowerCase()
    const now = this.#core.now()
    return this.#core.database.transaction(async q => {
      await existingWorld(q, world, true)
      const from = (await q.query<{ world: string }>('select world from rounds where id = $1', [round])).rows[0]
      if (!from || from.world !== world) throw refused(STATUS.notFound, `The world ${world} has no round ${round}.`)
      const made = (await q.query<VersionRow & Record<string, unknown>>('select * from versions where world = $1 and number = $2', [world, number])).rows[0]
      if (made) {
        if (made.round === round) return { ok: true, version: versionOf(made) }
        throw refused(STATUS.taken, `v${number} of ${world} is already made, from the round ${made.round}: it cannot be made again from another round.`)
      }
      const next = (await q.query<{ next: number }>('select coalesce(max(number), 0) + 1 as next from versions where world = $1', [world])).rows[0]!.next
      if (number !== next) throw refused(STATUS.taken, `The next version of ${world} is v${next}, not v${number}.`)
      const inserted = await q.query<VersionRow & Record<string, unknown>>(
        `insert into versions (world, number, round, made_at, shipping) values ($1, $2, $3, $4, 'not shipped') returning *`,
        [world, number, round, now],
      )
      return { ok: true, version: versionOf(inserted.rows[0]!) }
    })
  }

  async versions_list({ world }: ArgsOf<F['list']>): Promise<Worked<F['list']>> {
    const q = this.#core.database
    await existingWorld(q, world)
    const rows = await q.query<VersionRow & Record<string, unknown>>('select * from versions where world = $1 order by number', [world])
    return { ok: true, versions: rows.rows.map(versionOf) }
  }

  async versions_shipping({ world, number, shipping, pullRequest }: ArgsOf<F['shipping']>): Promise<Worked<F['shipping']>> {
    return this.#core.database.transaction(async q => {
      await existingWorld(q, world)
      const row = (await q.query<VersionRow & Record<string, unknown>>('select * from versions where world = $1 and number = $2 for update', [world, number])).rows[0]
      if (!row) throw refused(STATUS.notFound, `The world ${world} has no v${number}.`)
      const version = versionOf(row)
      const problems = shippingProblems(version, { shipping, pullRequest })
      if (problems.length) throw new Refused(STATUS.taken, problems)
      if (version.shipping === shipping && version.pullRequest === pullRequest) return { ok: true, version }
      const updated = await q.query<VersionRow & Record<string, unknown>>('update versions set shipping = $3, pull_request = $4 where world = $1 and number = $2 returning *', [world, number, shipping, pullRequest])
      return { ok: true, version: versionOf(updated.rows[0]!) }
    })
  }
}

export const VersionsModule = menuModule('versions', versions.functions, core => new Versions(core))
