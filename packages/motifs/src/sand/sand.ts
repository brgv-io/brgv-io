import type { Sand } from '@brgv/loom'

/** The colours the sand's light may be: the brand's own. */
export const SAND_LIGHTS = ['blue', 'overlap', 'violet', 'green', 'red'] as const

export const SAND_FIELD: Sand = {
  id: 'sand',
  name: 'Sand',
  says: 'Dunes in the dark, lit from behind: light gathers on the crests and thins into grains above them.',
  range: 400,
  dunes: { height: 14, length: 110 },
  crests: { shape: 'rows', radius: 55, wander: 12 },
  grain: { size: 1 },
  haze: { height: 2 },
  light: { swatch: 'blue', strength: 1 },
  body: 'line',
  surface: 'texture',
}

/** The sand a round platform lies on: its crests run in rings, the first one `radius` metres out, under the platform,
 * and the next two radii further, so the middle is a hollow. Its grains stay low and its light is
 * quieter than the field's, so what lies on the crest is seen over them. The dunes' height, how far the rings wander,
 * the haze and the light are provisional. */
export const sandRound = (radius: number): Sand => ({
  ...SAND_FIELD,
  says: 'Dunes in rings in the dark: a round platform lies on the first crest, and the other crests wander round it.',
  dunes: { height: 14, length: 2 * radius },
  crests: { shape: 'rings', radius, wander: 12 },
  haze: { height: 0.5 },
  light: { ...SAND_FIELD.light, strength: 0.6 },
})
