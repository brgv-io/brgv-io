/* Worlds and their Briefs (W-012, W-014, W-017). A world is made on the server with its Brief: by Bhargav, when "Next:
   Terrain" is pressed, or by an agent he told what he wants (W-049). Its id is made from its first name and
   never changes. Its Brief is saved straight to the server, apart from rounds. Nothing is deleted: a world is archived. */
import { z } from 'zod'
import { Brief, PictureName, STEP_NAMES, WorldId, worldIdFrom } from '@brgv/world'
import { Refusal, When, answers, fn } from './function.ts'

/** A Brief as the server holds it: what it says, which saving of it this is, and when that was. */
export const SavedBrief = Brief.extend({
  revision: z.number().int().min(1).meta({ description: 'Which saving of the Brief this is: 1 when the world is made, and one more with every change to its name, its description or its pictures.' }),
  savedAt: When,
}).meta({ title: 'Saved Brief', description: "A world's Brief as the server holds it." })
export type SavedBrief = z.infer<typeof SavedBrief>

const step = z.enum(STEP_NAMES).meta({ description: 'How far the world is: the step its latest round was saved on, or terrain when it has no round yet.' })

/** A world. */
export const World = z.strictObject({
  id: WorldId,
  brief: SavedBrief,
  step,
  madeAt: When,
  changedAt: When.meta({ description: 'When it last changed: its Brief, or a round saved.' }),
  archived: z.boolean().meta({ description: 'Whether it is archived: hidden from the list, and kept.' }),
}).meta({ title: 'World' })
export type World = z.infer<typeof World>

/** A world as the Gallery lists it. */
export const WorldCard = z.strictObject({
  id: WorldId,
  name: Brief.shape.name,
  line: z.string().meta({ description: 'The first line of its description.' }),
  still: PictureName.nullable().meta({ description: 'The still of its latest round, by name: null when it has no round yet, or that round\'s still is not drawn yet.' }),
  step,
  changedAt: When,
}).meta({ title: 'World card', description: 'A world as a list shows it.' })
export type WorldCard = z.infer<typeof WorldCard>

export const list = fn({
  name: 'worlds_list',
  module: 'worlds',
  description: 'Lists the worlds that are not archived, the one changed last first: each with its id, its name, the first line of its description, the still of its latest round, how far it is, and when it last changed.',
  args: z.strictObject({}),
  answer: answers({ worlds: z.array(WorldCard) }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const show = fn({
  name: 'worlds_show',
  module: 'worlds',
  description: 'Shows one world, archived or not: its id, its whole Brief with the revision a change must start from, how far it is, when it was made and last changed, and whether it is archived. It refuses an id no world has.',
  args: z.strictObject({ world: WorldId }),
  answer: answers({ world: World }),
  safeToRepeat: true,
  repeat: 'It only reads.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const create = fn({
  name: 'worlds_create',
  module: 'worlds',
  description: 'Makes a world, with its Brief\'s name and description: Bhargav, when "Next: Terrain" is pressed, or an agent he told what he wants (W-049). Its id is made from the name ("Salt flats" gives salt-flats) and never changes, even when the world is renamed. Its pictures are added after, with references_add. It refuses a name whose id a world already has, archived ones too.',
  args: z.strictObject({
    name: Brief.shape.name.refine(name => worldIdFrom(name) !== '', { error: "must hold a letter or a digit, to make the world's id from." }),
    description: Brief.shape.description,
  }),
  answer: answers({ world: World }),
  safeToRepeat: true,
  repeat: 'The same name and description again, while the world is still as it was made (its Brief at revision 1), answer with that world and make nothing. Once it has changed, the id is taken and the call is refused.',
  writes: ['worlds'],
  callers: ['owner', 'agent'],
})

export const brief = fn({
  name: 'worlds_brief',
  module: 'worlds',
  description: 'Changes a world\'s name and description. The call says which Brief it started from, by its revision. If the Brief has been saved since, from another device, the change is refused and the answer carries the newer Brief, so nothing is overwritten unseen. The id does not change with the name.',
  args: z.strictObject({
    world: WorldId,
    from: SavedBrief.shape.revision.meta({ description: 'The revision of the Brief this change started from.' }),
    name: Brief.shape.name,
    description: Brief.shape.description,
  }),
  answer: answers({ brief: SavedBrief }, Refusal.extend({ brief: SavedBrief.optional().meta({ description: 'The newer Brief, when the change was refused because the Brief was saved in between.' }) })),
  safeToRepeat: true,
  repeat: 'A change the Brief already says (the same name and description) changes nothing and answers with the Brief as it is, so a retry after a timeout is not refused as stale.',
  writes: ['worlds'],
  callers: ['owner'],
})

export const archive = fn({
  name: 'worlds_archive',
  module: 'worlds',
  description: 'Archives a world: it leaves the list and is kept, with its rounds, its versions and its pictures. Nothing is ever deleted.',
  args: z.strictObject({ world: WorldId }),
  answer: answers({ world: World }),
  safeToRepeat: true,
  repeat: 'Archiving an archived world changes nothing.',
  writes: ['worlds'],
  callers: ['owner'],
})

export const functions = [list, show, create, brief, archive] as const
