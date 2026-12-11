/* Rounds (W-012, W-017, W-019): every saved try at a world, each a whole copy of its record. A round is made by
   Save round in the lab, by "Before opening …", or by an agent. What a round holds never changes; only its name can.
   Rounds are never deleted. */
import { z } from 'zod'
import { ELEMENT_ID, PictureName, SOME_WORDS, SavedOn, WorldId, WorldRecord } from '@brgv/world'
import { Label, When, answers, fn } from './function.ts'
import { Picture } from './pictures.ts'

/** A round's id: a UUID its saver chose before sending it, so a retry after a timeout never makes two rounds (W-032). */
export const RoundId = z.uuid({ error: 'must be a UUID.' }).meta({ description: "The round's id: a UUID the caller chose before saving." })

export const ROUND_NAME_MOST = 80
const name = z.string().trim().min(1).max(ROUND_NAME_MOST).regex(SOME_WORDS, { error: 'must not be empty.' }).meta({ description: 'The round\'s name, such as "Dunes · Blobs". The one part of a round that can change.' })

/** The saving device's Check numbers (W-029): what it measured with this record on its own screen. */
export const Check = z.strictObject({
  fps: z.number().min(0).meta({ description: 'The frame rate it held, in frames a second.' }),
  triangles: z.number().int().min(0).meta({ description: 'How many triangles it drew.' }),
  device: z.string().trim().min(1).max(80).regex(SOME_WORDS, { error: 'must not be empty.' }).meta({ description: "The device's name, such as iPhone." }),
}).meta({ title: 'Check', description: 'What one device measured while drawing a round.' })
export type Check = z.infer<typeof Check>

const about = {
  id: RoundId,
  world: WorldId,
  name,
  step: SavedOn,
  savedBy: Label.meta({ description: "Who saved it: the caller's label, as it was given." }),
  savedAt: When,
  from: RoundId.nullable().meta({ description: 'The round its draft started from: null for the first round of a world.' }),
  uses: z.array(z.strictObject({ element: z.string().regex(ELEMENT_ID), version: z.number().int().min(1) })).meta({ description: 'The element versions its record uses, each once.' }),
  still: PictureName.nullable().meta({ description: 'Its top-view still, by name: null until the server has drawn it, for a round saved without one.' }),
  check: Check.nullable().meta({ description: "The saving device's Check numbers: null when it had none, as an agent has none." }),
}

/** A round as a list shows it: everything but its record. */
export const RoundSummary = z.strictObject(about).meta({ title: 'Round summary', description: 'A round without its record.' })
export type RoundSummary = z.infer<typeof RoundSummary>

/** A whole round. */
export const Round = z.strictObject({ ...about, record: WorldRecord }).meta({ title: 'Round' })
export type Round = z.infer<typeof Round>

export const list = fn({
  name: 'rounds_list',
  module: 'rounds',
  description: "Lists a world's rounds, newest first, each without its record: its id, its name, the step it was saved on, who saved it and when, the round its draft started from, the element versions it uses, its still by name, and the saving device's Check numbers.",
  args: z.strictObject({ world: WorldId }),
  answer: answers({ rounds: z.array(RoundSummary) }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const show = fn({
  name: 'rounds_show',
  module: 'rounds',
  description: "Shows one round whole, with its record. The record comes in today's format: a round saved in an older format is taken through the conversion steps on its way out, and what is stored is not rewritten. It refuses a round that is not this world's.",
  args: z.strictObject({ world: WorldId, round: RoundId }),
  answer: answers({ round: Round }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const save = fn({
  name: 'rounds_save',
  module: 'rounds',
  description: "Saves a round: a whole copy of a world's record, under an id and a name the caller chose. The server holds the record to @brgv/world's check with its own library first and stores nothing that fails, answering with the check's sentences. Who saved it is the caller's label; when is the server's clock. The lab sends the top-view still it drew and its Check numbers; an agent sends neither, the round saves anyway, and the server draws its still later. It refuses a record of another world, a world that is archived or unknown, and a `from` that is not a round of this world.",
  args: z.strictObject({
    world: WorldId,
    id: RoundId,
    name,
    step: SavedOn,
    from: RoundId.nullable().meta({ description: 'The round the draft started from: null when it started from a new world.' }),
    record: WorldRecord,
    still: Picture.optional().meta({ description: 'The top-view still, when the caller has a frame to take it from.' }),
    check: Check.optional(),
  }),
  answer: answers({ round: RoundSummary }),
  safeToRepeat: true,
  repeat: 'The id is the caller\'s, so the same round again answers with the round saved the first time and makes no second one. An id that already holds something else is refused.',
  writes: ['rounds', 'pictures'],
  callers: ['owner', 'agent'],
})

export const rename = fn({
  name: 'rounds_rename',
  module: 'rounds',
  description: 'Gives a round a new name. Nothing else a round holds can change.',
  args: z.strictObject({ world: WorldId, round: RoundId, name }),
  answer: answers({ round: RoundSummary }),
  safeToRepeat: true,
  repeat: 'The same name again changes nothing.',
  writes: ['rounds'],
  callers: ['owner'],
})

export const functions = [list, show, save, rename] as const
