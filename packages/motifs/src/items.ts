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
      'shape.cornerRadius': z.number().min(0).max(5).multipleOf(0.05).meta({ title: 'Corner radius (m)' }),
      'border.width': z.number().min(0.01).max(1).multipleOf(0.01).meta({ title: 'Border width (m)' }),
      'size.z': z.number().min(0.05).max(2).multipleOf(0.05).meta({ title: 'Thickness (m)' }),
      'surface.colour': roles.meta({ title: 'Surface colour' }),
      'border.colour': roles.meta({ title: 'Border colour' }),
    }),
  },
]
