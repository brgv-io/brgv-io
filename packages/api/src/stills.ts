/* How agents see a world (W-029): one renderer on the server draws a record and answers with a picture and numbers.
   It takes a saved round, or a bare record, so an agent can look at its draft before saving it. */
import { z } from 'zod'
import { WorldId, WorldRecord } from '@brgv/world'
import { answers, fn } from './function.ts'
import { Picture } from './pictures.ts'
import { RoundId } from './rounds.ts'

/** What to draw: a saved round, or a record as it is. */
export const Source = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('round'), world: WorldId, round: RoundId }).meta({ title: 'A saved round' }),
  z.strictObject({ kind: z.literal('record'), record: WorldRecord }).meta({ title: 'A bare record' }),
], { error: 'must be a saved round ({ kind: "round", world, round }) or a bare record ({ kind: "record", record }).' })
export type Source = z.infer<typeof Source>

/** From where: the whole world from above, or one placed element at one of its stages. An element is named by its
 * place in Terrain's list, from 0, because one element can be placed more than once. */
export const View = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('top') }).meta({ title: 'Top view', description: 'The whole world, from straight above.' }),
  z.strictObject({
    kind: z.literal('element'),
    at: z.number().int().min(0).meta({ description: "The element's place in Terrain's list, from 0." }),
    stage: z.string().min(1).meta({ description: "One of that element's stages, by its value, such as blobs." }),
  }).meta({ title: 'One element', description: 'One placed element, as it stands at one of its stages.' }),
], { error: 'must be the top view ({ kind: "top" }) or one element at one stage ({ kind: "element", at, stage }).' })
export type View = z.infer<typeof View>

/** What the renderer measured while drawing. */
export const Numbers = z.strictObject({
  triangles: z.number().int().min(0).meta({ description: 'How many triangles the picture is made of.' }),
  buildMs: z.number().min(0).meta({ description: 'How long the land took to build, in milliseconds.' }),
  frameMs: z.number().min(0).meta({ description: 'How long one frame takes to draw there, in milliseconds. The real frame rate is a device\'s: see a round\'s Check numbers.' }),
}).meta({ title: 'Numbers' })
export type Numbers = z.infer<typeof Numbers>

export const still = fn({
  name: 'world_still',
  module: 'stills',
  description: "Draws a picture of a world and answers with it and its numbers: triangles, how long the land took to build, and how long a frame takes to draw. It draws a saved round, or a bare record, which is first held to @brgv/world's check; and it draws the top view, or one placed element at one of its stages. The server draws one picture at a time and keeps each, so the same record and view is drawn once. It refuses a record that fails the check, a round that is not this world's, and a place or a stage the record does not have.",
  args: z.strictObject({ source: Source, view: View }),
  answer: answers({ picture: Picture, numbers: Numbers }),
  safeToRepeat: true,
  repeat: 'The same record and view give the same picture, which the server keeps and answers with again.',
  writes: ['pictures'],
  callers: ['owner', 'agent'],
})

export const functions = [still] as const
