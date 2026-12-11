/* The pictures the server keeps (W-018): where a picture's name becomes the picture. */
import * as pictures from '@brgv/api/pictures'
import type { ArgsOf } from '@brgv/api'
import { menuModule, type Worked } from '../menu.ts'
import { pictureOf } from '../pictures.ts'
import { refused, STATUS } from '../refusal.ts'

export const PicturesModule = menuModule('pictures', pictures.functions, (core) => ({
  pictures_show: async ({ name }: ArgsOf<typeof pictures.show>): Promise<Worked<typeof pictures.show>> => {
    const kept = await core.pictures.read(name)
    if (!kept) throw refused(STATUS.notFound, `The server keeps no picture called ${name}.`)
    return { ok: true, picture: pictureOf(kept) }
  },
}))
