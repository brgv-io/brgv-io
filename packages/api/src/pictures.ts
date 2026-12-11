/* How a picture travels through the menu. Its bytes travel inside the JSON, as base64, with its kind: going in when a
   reference is added or a round is saved with its still, coming out when a still is drawn or a stored picture is
   read. A stored picture is named, never sent, in every other answer: the server names it from its own bytes
   (`PictureName` in @brgv/world), so the same picture always has the same name and sending it twice stores it once.
   The pictures are private: they stay in the server's folder, and only a shipped version's still is copied to git. */
import { z } from 'zod'
import { PictureName } from '@brgv/world'
import { answers, fn } from './function.ts'

/** The kinds of picture the server keeps, and the ending each one's name has. */
export const PICTURE_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' } as const
export type PictureType = keyof typeof PICTURE_TYPES

/** The most one picture may weigh, in bytes. Provisional. */
export const PICTURE_MOST = 12 * 1024 * 1024

/** A picture's bytes, as they travel. */
export const Picture = z.strictObject({
  type: z.enum(Object.keys(PICTURE_TYPES) as [PictureType, ...PictureType[]]).meta({ description: 'What kind of picture it is.' }),
  data: z.base64({ error: 'must be base64.' }).min(1).max(Math.ceil(PICTURE_MOST / 3) * 4).meta({ description: `The picture's bytes, in base64: at most ${PICTURE_MOST / 1024 / 1024} MB of them.` }),
}).meta({ title: 'Picture', description: "A picture's bytes and its kind." })
export type Picture = z.infer<typeof Picture>

export const show = fn({
  name: 'pictures_show',
  module: 'pictures',
  description: "Gives one stored picture's bytes, by its name: a world's reference picture, or a round's still. Other answers only name pictures; this is where a name becomes a picture. It refuses a name the server does not hold.",
  args: z.strictObject({ name: PictureName }),
  answer: answers({ picture: Picture }),
  safeToRepeat: true,
  repeat: 'It only reads, and a picture never changes under its name.',
  writes: [],
  callers: ['owner', 'agent'],
})

export const functions = [show] as const
