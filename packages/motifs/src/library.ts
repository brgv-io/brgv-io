/* The library (W-022): every element version worlds are built from, as `@brgv/world`'s `Library`. Each element has a
   folder here, and each of its versions a folder inside (`dunes/v1`). Brgv.io's server and the lab read the library
   from this one name. Reading it loads no drawing code: a version says where its drawing is, and that is loaded when
   the version is drawn. */
import type { Library } from '@brgv/world'
import { DUNES_V1 } from './dunes/v1/dunes.ts'
import { SKY_V1 } from './sky/v1/sky.ts'

export const LIBRARY: Library = [DUNES_V1, SKY_V1]
