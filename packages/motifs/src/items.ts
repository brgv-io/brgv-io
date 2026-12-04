import { colours, controlsFor, z, type Item } from '@brgv/thread'
import { TILE } from './tile/tile.ts'

const roles = z.enum(Object.keys(colours))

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
      'size.z': z.number().min(0.05).max(2).multipleOf(0.05).meta({ title: 'Thickness (m)', description: 'How thick the tile is, from its top face to its underside.' }),
      'surface.colour': roles.meta({ title: 'Surface colour', description: 'The colour the tile’s top face is painted, one of the design system’s colours.' }),
      'border.colour': roles.meta({ title: 'Border colour', description: 'The colour of the line round the tile’s edge.' }),
    }),
  },
]
