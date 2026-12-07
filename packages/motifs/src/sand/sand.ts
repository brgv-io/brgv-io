import type { Sand } from '@brgv/loom'

/** The colours the sand's light may be: the brand's own. */
export const SAND_LIGHTS = ['blue', 'overlap', 'violet', 'green', 'red'] as const

export const SAND_FIELD: Sand = {
  id: 'sand',
  name: 'Sand',
  says: 'Dunes in the dark, lit from behind: light gathers on the crests and thins into grains above them.',
  range: 400,
  dunes: { height: 14, length: 110 },
  grain: { size: 1 },
  haze: { height: 2 },
  light: { swatch: 'blue', strength: 1 },
  body: 'line',
}
