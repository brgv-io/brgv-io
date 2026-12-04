import { TILE_EFFECTS, type TileEffect } from '@brgv/loom'

/** How a viewer shows a card: riding along it, from above, or turning around it to see it from every side. */
export const VIEWS = ['ride', 'overview', 'around'] as const

export type View = (typeof VIEWS)[number]

/** How a viewer draws a card's surface: as tiles, one a cell, bent onto it; or as one strip with the cells drawn on
 * it. A viewer's setting, to compare the two, not a rule. */
export const DRAWS = ['tiles', 'strip'] as const

export type Draw = (typeof DRAWS)[number]

/** What the tiles show besides lying still, as trials: rising into place, lifting near the rider, fading far away. A
 * viewer's setting, not a rule. */
export const EFFECTS = TILE_EFFECTS

export type Effect = TileEffect
