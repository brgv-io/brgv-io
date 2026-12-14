/* Stills (W-029): world_still draws a saved round or a bare record, from the top or one element at one of its
   stages, with the one renderer on the Mac mini's GPU, one picture at a time, and answers with the picture and its
   numbers. A picture already drawn for the same record and view is answered again, not drawn again (`../stills.ts`). */
import * as stills from '@brgv/api/stills'
import type { ArgsOf } from '@brgv/api'
import { convert } from '@brgv/world'
import { menuModule, type Worked } from '../menu.ts'
import { pictureOf } from '../pictures.ts'
import { Refused, refused, STATUS } from '../refusal.ts'

export const StillsModule = menuModule('stills', stills.functions, core => ({
  world_still: async ({ source, view }: ArgsOf<typeof stills.still>): Promise<Worked<typeof stills.still>> => {
    let record: unknown
    if (source.kind === 'record') record = source.record
    else {
      const round = source.round.toLowerCase()
      const row = (await core.database.query<{ world: string; record: unknown }>('select world, record from rounds where id = $1', [round])).rows[0]
      if (!row || row.world !== source.world) throw refused(STATUS.notFound, `The world ${source.world} has no round ${round}.`)
      const converted = convert(row.record)
      if (!converted.ok) throw new Refused(STATUS.failed, [`The round ${round} is stored in a shape this server cannot read:`, ...converted.problems])
      record = converted.record
    }
    const { picture, numbers } = await core.stills.still(record, view)
    return { ok: true, picture: pictureOf(picture), numbers }
  },
}))
