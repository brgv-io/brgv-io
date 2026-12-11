/* The library this server knows: the one place it takes element versions from. Every record is checked against it
   before it is stored, and library_list answers with it.

   Today it is a small made-up library (./sample.ts), because the real elements, Dunes v1 and Sky v1, are being built
   in @brgv/motifs. When they merge, this file takes motifs' library instead of the sample, and nothing else in the
   server changes. */
import type { Library } from '@brgv/world'
import { SAMPLE } from './sample.ts'

export const LIBRARY: Library = SAMPLE
