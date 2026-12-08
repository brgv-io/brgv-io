import * as agents from '@brgv/agents/package'
import * as cards from '@brgv/cards'
import * as logo from '@brgv/logo/package'
import * as motifs from '@brgv/motifs'
import * as thread from '@brgv/thread'
import * as voice from '@brgv/voice/package'
import type { Package } from '@brgv/item'

/** The packages swatch shows, in this order. Adding a package is adding it here. */
export const PACKAGES: readonly Package[] = [thread, logo, agents, voice, motifs, cards]
