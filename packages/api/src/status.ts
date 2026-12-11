/* Whether the server is well, for the control center (W-032): that it answers at all, and how its last nightly copy
   and its last restore test went. */
import { z } from 'zod'
import { When, answers, fn } from './function.ts'

/** How one run of a job went. */
export const Run = z.strictObject({
  at: When,
  ok: z.boolean().meta({ description: 'Whether it worked.' }),
  says: z.string().meta({ description: 'How it went, in a sentence: what was copied, or what failed.' }),
}).meta({ title: 'Run' })
export type Run = z.infer<typeof Run>

export const show = fn({
  name: 'status_show',
  module: 'status',
  description: "Says the server is up, since when, and how its last nightly backup and its last monthly restore test went. An answer at all means the server is up; a refusal means it is up and something it needs is not, such as the database.",
  args: z.strictObject({}),
  answer: answers({
    since: When.meta({ description: 'When the server last started.' }),
    backup: Run.nullable().meta({ description: 'The last nightly copy of the database and the picture folder: null when none has run yet.' }),
    restore: Run.nullable().meta({ description: 'The last monthly restore test: null when none has run yet.' }),
  }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const functions = [show] as const
