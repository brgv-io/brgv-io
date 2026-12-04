import type { Segments } from '@brgv/loom'
import { TILE_SIZE } from '../measures.ts'
import { TILE } from '../tile/tile.ts'

/** Rounded segments touching, each drawn like the tile (option B, chosen by Bhargav 2026-12-03): a segment is a tile
 * long, with the tile's corners, border and colours. The lanes are the layout's to set. Drawn as tiles they touch
 * (`gap` 0); a gap between them is a trial, not decided. */
export const SEGMENTS: Segments = {
  kind: 'segments',
  length: TILE_SIZE,
  lanes: 1,
  cornerRadius: TILE.shape.cornerRadius,
  line: TILE.border.width,
  face: TILE.surface.colour,
  edge: TILE.border.colour,
  gap: 0,
}
