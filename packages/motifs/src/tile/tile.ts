import type { Border, Element3D, Slab } from '@brgv/loom'
import { TILE_SIZE, TILE_THICKNESS } from '../measures.ts'

const CORNER_RADIUS = 1
const BORDER_WIDTH = 0.1

export const TILE: Element3D & { readonly shape: Slab; readonly border: Border } = {
  id: 'tile',
  name: 'Tile',
  says: `A ${TILE_SIZE} m square tile: one cell of the grid.`,
  size: { x: TILE_SIZE, y: TILE_SIZE, z: TILE_THICKNESS },
  shape: { kind: 'slab', cornerRadius: CORNER_RADIUS },
  surface: { colour: 'tile-surface', finish: 'matte', says: 'matte' },
  border: { width: BORDER_WIDTH, colour: 'tile-edge' },
}
