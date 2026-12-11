/* The element versions this server knows (W-026): the library it checks every record against. */
import * as library from '@brgv/api/library'
import { listOf } from '@brgv/world'
import { menuModule, type Worked } from '../menu.ts'

export const LibraryModule = menuModule('library', library.functions, (core) => ({
  library_list: async (): Promise<Worked<typeof library.list>> => ({ ok: true, elements: listOf(core.library) }),
}))
