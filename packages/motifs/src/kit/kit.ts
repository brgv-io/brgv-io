/* The kit (W-036, W-037): the elements a world of platforms is built from, as Lego is built from its blocks. It starts
   at one element, the tile, the base unit: one unit wide, one unit long and 0.2 units high, and its size never changes.
   One unit is one metre. The tile under `../tile` is another thing, the 10 m cell of the land's grid, and stays as it
   is. */
import type { Border, Element3D, Slab } from '@brgv/loom'

/** One unit of the kit, in metres. */
export const UNIT = 1
/** The step heights go up in, in metres: the tile's own height. Five steps make a cube of one unit. */
export const HEIGHT_STEP = 0.2

/** The tile's own look is not decided: it is drawn as the land's tile is, with that tile's corner and border brought
 * down to its size. */
export const KIT_TILE: Element3D & { readonly shape: Slab; readonly border: Border } = {
  id: 'tile',
  name: 'Tile',
  says: 'The base unit element: tiles put together make a platform.',
  size: { x: UNIT, y: UNIT, z: HEIGHT_STEP },
  shape: { kind: 'slab', cornerRadius: 0.1 },
  swatch: 'tile-black',
  surface: { says: 'matte' },
  border: { width: 0.01, glow: 0 },
}

/** Every element of the kit, in the order they were made. */
export const KIT: readonly Element3D[] = [KIT_TILE]
