/* A Brief's reference pictures (W-014). A picture uploads when it is added. The picture folder keeps the file; the
   database keeps only its name, in the Brief. */
import { z } from 'zod'
import { PictureName, WorldId } from '@brgv/world'
import { answers, fn } from './function.ts'
import { Picture } from './pictures.ts'
import { SavedBrief } from './worlds.ts'

export const add = fn({
  name: 'references_add',
  module: 'references',
  description: "Adds a reference picture to a world's Brief. The picture's bytes come with the call; the server names it from them, keeps the file in its picture folder, and puts the name at the end of the Brief's references. The answer carries that name and the Brief as it now is.",
  args: z.strictObject({ world: WorldId, picture: Picture }),
  answer: answers({ picture: PictureName, brief: SavedBrief }),
  safeToRepeat: true,
  repeat: 'A picture is named from its bytes, so adding one the Brief already has changes nothing and answers with the Brief as it is.',
  writes: ['worlds', 'pictures'],
  callers: ['owner'],
})

export const remove = fn({
  name: 'references_remove',
  module: 'references',
  description: "Takes a reference picture out of a world's Brief, by its name. The Brief no longer lists it; its file stays in the picture folder, because nothing is ever deleted. The answer carries the Brief as it now is.",
  args: z.strictObject({ world: WorldId, picture: PictureName }),
  answer: answers({ brief: SavedBrief }),
  safeToRepeat: true,
  repeat: 'Taking out a picture the Brief does not list changes nothing and answers with the Brief as it is.',
  writes: ['worlds'],
  callers: ['owner'],
})

export const functions = [add, remove] as const
