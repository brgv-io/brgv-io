/* A small made-up library, so the server can check records and list elements before the real ones merge. These are
   not the real Dunes and Sky: their settings are stand-ins, and their making only bends the land plainly. Rounds
   saved against them are for trying the server, not for keeping. */
import { z } from 'zod'
import { landOf, type ElementVersion, type Library } from '@brgv/world'

interface DunesSettings {
  readonly blobs: { readonly count: number; readonly seed: number }
  readonly crests: { readonly height: number }
}

export const DUNES: ElementVersion<DunesSettings, { readonly blobs: number }> = {
  id: 'dunes',
  name: 'Dunes',
  says: 'A stand-in field of dunes, until the real Dunes v1 merges.',
  version: 1,
  places: ['terrain'],
  settings: z.strictObject({
    blobs: z.strictObject({
      count: z.number().min(1).max(6).multipleOf(1).meta({ title: 'Blobs', description: 'How many blobs there are, one inside the next.' }),
      seed: z.number().min(1).max(99).multipleOf(1).meta({ title: 'Seed', description: 'Which blobs of the many. The same seed is always the same blobs.' }),
    }),
    crests: z.strictObject({
      height: z.number().min(0).max(40).multipleOf(0.5).meta({ title: 'Height (m)', description: 'How high a crest stands over the troughs.' }),
    }),
  }),
  defaults: { blobs: { count: 3, seed: 1 }, crests: { height: 12 } },
  stages: [
    { value: 'blobs', title: 'Blobs', says: 'Lay the blobs out, one inside the next.', controls: ['blobs.count', 'blobs.seed'] },
    { value: 'crests', title: 'Crests', says: 'Raise a crest along each blob.', controls: ['crests.height'] },
  ],
  needs: [],
  gives: ['shape'],
  make(settings, land, stage) {
    if (stage === 'blobs') return { land, part: { blobs: settings.blobs.count } }
    const wave = (x: number, y: number) => 0.5 + 0.5 * Math.sin((x + settings.blobs.seed) / 10) * Math.cos(y / 10)
    return { land: landOf((x, y) => land.height(x, y) + settings.crests.height * wave(x, y)), part: { blobs: settings.blobs.count } }
  },
}

export const SKY: ElementVersion<{ readonly light: { readonly strength: number } }> = {
  id: 'sky',
  name: 'Sky',
  says: 'A stand-in sky of light and haze, until the real Sky v1 merges.',
  version: 1,
  places: ['terrain'],
  settings: z.strictObject({
    light: z.strictObject({ strength: z.number().min(0).max(3).multipleOf(0.1).meta({ title: 'Light', description: 'How strong the light is.' }) }),
  }),
  defaults: { light: { strength: 1 } },
  stages: [{ value: 'light', title: 'Light', says: 'Light the air over the land.', controls: ['light.strength'] }],
  needs: [],
  gives: ['air'],
  make: (settings, land) => ({ land, part: settings }),
}

export const SAMPLE: Library = [DUNES, SKY]
