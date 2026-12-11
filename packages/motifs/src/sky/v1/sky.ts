/* Sky v1: the air over a land, made in two stages. Light: the sky's colour, how much daylight there is, and where
   the sun stands. Haze: how far away the land goes into the sky's colour, and how pale the sky is at the horizon.
   It fills the air, and hands the land on as it was given. It is the sky the grass carried, taken out of it: the
   same sky and the same haze, without the clouds and the mist, which move, and a record always draws the same.

   A version is frozen when it merges (W-016): after that, a change is Sky v2, in its own folder beside this one. */
import { z } from '@brgv/item'
import type { Xyz } from '@brgv/loom'
import type { ElementVersion } from '@brgv/world'

/** The colours a sky may be: the brand's own. */
export const SKY_COLOURS = ['blue', 'violet', 'green', 'red'] as const

export const SKY_STAGES = ['light', 'haze'] as const
export type SkyStage = (typeof SKY_STAGES)[number]

export interface SkySettings {
  readonly light: {
    /** The sky's colour, a role name (never a colour value). */
    readonly swatch: (typeof SKY_COLOURS)[number]
    /** How much daylight there is: 0 is night, 1 a clear day. */
    readonly day: number
    /** Where the sun stands round the land, in degrees counter-clockwise from +x, seen from above. */
    readonly turn: number
    /** How high the sun stands over the horizon, in degrees. */
    readonly height: number
  }
  readonly haze: {
    /** How many metres away the land has half gone into the sky's colour. */
    readonly distance: number
    /** How pale the sky is at the horizon: 0 is its own colour all the way down, 1 is nearly white there. */
    readonly pale: number
  }
}

/** Sky v1's part of a world, as plain numbers. */
export interface SkyPart {
  readonly swatch: string
  readonly day: number
  /** The way to the sun from anywhere on the land, one metre long. */
  readonly sun: Xyz
  /** How many metres away the land has half gone into the sky's colour. Null before the haze is made: none. */
  readonly haze: number | null
  readonly pale: number
}

const DEGREE = Math.PI / 180

/** The way to the sun, one metre long. */
export function sunAt(turn: number, height: number): Xyz {
  const [round, up] = [turn * DEGREE, height * DEGREE]
  return { x: Math.cos(up) * Math.cos(round), y: Math.cos(up) * Math.sin(round), z: Math.sin(up) }
}

const settings = z.strictObject({
  light: z.strictObject({
    swatch: z.enum(SKY_COLOURS).meta({ title: 'Sky', description: 'The sky’s colour, one of the brand’s own: deep overhead, turned toward a clear day’s blue.' }),
    day: z.number().min(0).max(1).multipleOf(0.05).meta({ title: 'Daylight', description: 'How much daylight there is. At 0 it is night, a dark sky over a land that is barely lit; at 1 it is a clear day.' }),
    turn: z.number().min(-180).max(180).multipleOf(5).meta({ title: 'Sun turn (°)', description: 'Where the sun stands round the land, seen from above: 0 is toward +x, and it goes counter-clockwise.' }),
    height: z.number().min(5).max(90).multipleOf(5).meta({ title: 'Sun height (°)', description: 'How high the sun stands over the horizon. A low sun lights the faces turned to it and leaves the rest dark; at 90 it is overhead.' }),
  }),
  haze: z.strictObject({
    distance: z.number().min(50).max(3000).multipleOf(50).meta({ title: 'Haze (m)', description: 'How far away the land has half gone into the sky’s colour. Seen from straight above, the haze is left out.' }),
    pale: z.number().min(0).max(1).multipleOf(0.05).meta({ title: 'Horizon', description: 'How pale the sky is at the horizon. At 0 it is the sky’s own colour all the way down; toward 1 it whitens there.' }),
  }),
})

/** Sky v1. Every number is provisional. */
export const SKY_V1: ElementVersion<SkySettings, SkyPart> = {
  id: 'sky',
  name: 'Sky',
  says: 'The air over a land: a sky in one of the brand’s colours, a sun that lights the land from where it stands, and haze the far land goes into.',
  version: 1,
  places: ['terrain'],
  settings,
  defaults: {
    light: { swatch: 'blue', day: 0.35, turn: 60, height: 15 },
    haze: { distance: 900, pale: 0.5 },
  },
  stages: [
    { value: 'light', title: 'Light', says: 'Colour the sky, set how much daylight there is, and stand the sun where it lights the land.', controls: ['light.swatch', 'light.day', 'light.turn', 'light.height'] },
    { value: 'haze', title: 'Haze', says: 'Thicken the air, so the far land goes into the sky’s colour and the sky pales at the horizon.', controls: ['haze.distance', 'haze.pale'] },
  ],
  needs: [],
  gives: ['air'],
  make(given, land, stage) {
    const { light, haze } = given
    const hazed = stage !== 'light'
    return {
      land,
      part: { swatch: light.swatch, day: light.day, sun: sunAt(light.turn, light.height), haze: hazed ? haze.distance : null, pale: hazed ? haze.pale : 0 },
    }
  },
  drawing: () => import('./draw.ts').then(m => m.drawing),
}
