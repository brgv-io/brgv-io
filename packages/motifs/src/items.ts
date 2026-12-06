import { controlsFor, z, type Item } from '@brgv/item'
import { TILE_SWATCHES } from '@brgv/thread'
import { TILE } from './tile/tile.ts'


export const items: readonly Item[] = [
  {
    id: TILE.id,
    name: TILE.name,
    kind: 'element',
    says: TILE.says,
    data: TILE,
    controls: controlsFor(TILE, {
      'shape.cornerRadius': z.number().min(0).max(5).multipleOf(0.05).meta({ title: 'Corner radius (m)', description: 'How round the tile’s corners are. At 0 they are square.' }),
      'border.width': z.number().min(0.01).max(1).multipleOf(0.01).meta({ title: 'Border width (m)', description: 'How wide the line round the tile’s edge is.' }),
      'border.glow': z.number().min(0).max(1).multipleOf(0.05).meta({ title: 'Border glow', description: 'How much the border glows, in the swatch’s own hue made light. 0 is none.' }),
      'size.z': z.number().min(0.05).max(2).multipleOf(0.05).meta({ title: 'Thickness (m)', description: 'How thick the tile is, from its top face to its underside.' }),
      swatch: z.enum(TILE_SWATCHES).meta({ title: 'Swatch', description: 'The tile’s one colour. The border, its contrast and both finishes follow from it by rule.' }),
    }),
  },
]
