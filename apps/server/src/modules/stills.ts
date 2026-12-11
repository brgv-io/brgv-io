/* Stills (W-029): drawing one needs the renderer on the Mac's GPU, which a later piece of work builds. Until then
   world_still is on the menu, and refuses plainly. */
import * as stills from '@brgv/api/stills'
import { menuModule } from '../menu.ts'
import { refused, STATUS } from '../refusal.ts'

export const StillsModule = menuModule('stills', stills.functions, () => ({
  world_still: async () => {
    throw refused(STATUS.notYet, 'This server cannot draw stills yet: the renderer comes in a later piece of work. A round saves without its still, and its still is drawn once the renderer exists.')
  },
}))
