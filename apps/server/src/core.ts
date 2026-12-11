/* What every module of the server shares: the database, the picture folder, the library, and when the server
   started. One global Nest provider holds them; each module's service is made from it. */
import type { Library } from '@brgv/world'
import type { Database } from './database.ts'
import type { PictureStore } from './pictures.ts'

export interface Core {
  readonly database: Database
  readonly pictures: PictureStore
  readonly library: Library
  readonly started: Date
  /** The server's clock: when a call happens. */
  readonly now: () => Date
}

export const CORE = Symbol('core')
