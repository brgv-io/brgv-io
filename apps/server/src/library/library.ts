/* The library this server knows: the one place it takes element versions from. Every record is checked against it
   before it is stored, and library_list answers with it. It is @brgv/motifs' library, Dunes v1 and Sky v1. Reading it
   loads no drawing code: a version's drawing is loaded only when it is drawn, which the server never does. */
import type { Library } from '@brgv/world'
import { LIBRARY as MOTIFS } from '@brgv/motifs'

export const LIBRARY: Library = MOTIFS
