/* Whether the server is well, for the control center (W-032). Backups are a later piece of work: until one has run,
   the answer says none has. */
import * as status from '@brgv/api/status'
import { menuModule, type Worked } from '../menu.ts'
import { Refused, STATUS } from '../refusal.ts'

export const StatusModule = menuModule('status', status.functions, (core) => ({
  status_show: async (): Promise<Worked<typeof status.show>> => {
    const problems = [
      ...(await core.database.query('select 1').then(() => [], () => ['The database cannot be reached.'])),
      ...(await core.pictures.problems()),
    ]
    if (problems.length) throw new Refused(STATUS.down, problems)
    return { ok: true, since: core.started.toISOString(), backup: null, restore: null }
  },
}))
