/* A library made up for the tests. These are not the real elements: the real Dunes and Sky are motifs', and come
   later. The names follow the decision log's own examples, so each refusal reads as the log says it. */
import { z } from 'zod'
import { landOf, type Drawing, type ElementVersion, type Library, type Pruned } from '../src/index.ts'

/** A made-up drawing: an empty group named for what it draws, which takes a change of numbers when `updates` says so.
 * It reaches `reach` metres, so a camera has something to stand back from. */
export const drawingOf = (name: string, reach = 0, updates = true) => async (): Promise<Drawing> => ({
  draw(scene, part, on) {
    const object = new scene.three.Group()
    object.name = name
    object.userData = { part, seen: on.seen, picked: on.picked, drawn: 1 }
    return {
      object,
      triangles: 10,
      reach,
      high: reach / 10,
      update(next, onto) {
        if (!updates) return false
        object.userData = { part: next, seen: onto.seen, picked: onto.picked, drawn: object.userData.drawn + 1 }
        return true
      },
      dispose: () => void object.removeFromParent(),
    }
  },
})

export interface DunesSettings {
  readonly blobs: { readonly count: number; readonly seed: number }
  readonly crests: { readonly height: number; readonly shape: 'rows' | 'rings' }
}

const dunesSettings = z.strictObject({
  blobs: z.strictObject({
    count: z.number().min(1).max(6).multipleOf(1).meta({ title: 'Blobs', description: 'How many blobs there are, one inside the next.' }),
    seed: z.number().min(1).max(99).multipleOf(1).meta({ title: 'Seed', description: 'Which blobs of the many. The same seed is always the same blobs.' }),
  }),
  crests: z.strictObject({
    height: z.number().min(0).max(40).multipleOf(0.5).meta({ title: 'Height (m)', description: 'How high a crest stands over the troughs.' }),
    shape: z.enum(['rows', 'rings']).meta({ title: 'Crests', description: 'Whether the crests run in rows or in rings.' }),
  }),
})

const dunes = (version: number): ElementVersion<DunesSettings, { readonly crests: number }> => ({
  id: 'dunes',
  name: 'Dunes',
  says: 'A made-up field of dunes, for the tests.',
  version,
  places: ['terrain'],
  settings: dunesSettings,
  defaults: { blobs: { count: 3, seed: 1 }, crests: { height: 12, shape: 'rows' } },
  stages: [
    { value: 'blobs', title: 'Blobs', says: 'Lay the blobs out, one inside the next.', controls: ['blobs.count', 'blobs.seed'] },
    { value: 'crests', title: 'Crests', says: 'Raise a crest along each blob.', controls: ['crests.height', 'crests.shape'] },
  ],
  needs: [],
  gives: ['shape'],
  make(settings, land, stage) {
    if (stage === 'blobs') return { land, part: { crests: 0 } }
    const wave = (x: number, y: number) => 0.5 + 0.5 * Math.sin((x + settings.blobs.seed) / 10) * Math.cos(y / 10)
    return { land: landOf((x, y) => land.height(x, y) + settings.crests.height * wave(x, y)), part: { crests: settings.blobs.count } }
  },
  drawing: drawingOf('Dunes', 100),
  ...(version > 1 ? { from: previous => previous as unknown as DunesSettings } : {}),
})

/** Dunes v3 and v4 are whole. v1 and v2 are pruned: their drawing code is gone, and v2 keeps its conversion step. */
export const DUNES_V3 = dunes(3)
export const DUNES = dunes(4)
export const DUNES_V1: Pruned = { id: 'dunes', name: 'Dunes', version: 1, pruned: true }
export const DUNES_V2: Pruned = { id: 'dunes', name: 'Dunes', version: 2, pruned: true, from: previous => previous }

/** Sand covers a land, so it needs one shaped under it. */
export const SAND: ElementVersion<{ readonly grain: number }> = {
  id: 'sand',
  name: 'Sand',
  says: 'A made-up cover of sand, for the tests.',
  version: 1,
  places: ['terrain', 'path'],
  settings: z.strictObject({ grain: z.number().min(1).max(4).multipleOf(0.5).meta({ title: 'Grain (px)', description: 'How big one grain is drawn.' }) }),
  defaults: { grain: 1 },
  stages: [{ value: 'grains', title: 'Grains', says: 'Scatter the grains over the land.', controls: ['grain'] }],
  needs: ['shape'],
  gives: ['cover'],
  make: (settings, land) => ({ land, part: settings }),
  drawing: drawingOf('Sand', 0, false),
}

/** Sky fills the air, and needs nothing under it. */
export const SKY: ElementVersion<{ readonly light: { readonly strength: number } }> = {
  id: 'sky',
  name: 'Sky',
  says: 'A made-up sky of light and haze, for the tests.',
  version: 1,
  places: ['terrain'],
  settings: z.strictObject({ light: z.strictObject({ strength: z.number().min(0).max(3).multipleOf(0.1).meta({ title: 'Light', description: 'How strong the light is.' }) }) }),
  defaults: { light: { strength: 1 } },
  stages: [{ value: 'light', title: 'Light', says: 'Light the air over the land.', controls: ['light.strength'] }],
  needs: [],
  gives: ['air'],
  make: (settings, land) => ({ land, part: settings }),
  drawing: drawingOf('Sky'),
}

/** A lamp stands at a station, never in Terrain. */
export const LAMP: ElementVersion<{ readonly glow: number }> = {
  id: 'lamp',
  name: 'Lamp',
  says: 'A made-up lamp that stands at a station, for the tests.',
  version: 1,
  places: ['station'],
  settings: z.strictObject({ glow: z.number().min(0).max(1).multipleOf(0.05).meta({ title: 'Glow', description: 'How much it glows.' }) }),
  defaults: { glow: 0.5 },
  stages: [{ value: 'glow', title: 'Glow', says: 'Set how much it glows.', controls: ['glow'] }],
  needs: [],
  gives: ['things'],
  make: (settings, land) => ({ land, part: settings }),
  drawing: drawingOf('Lamp'),
}

/** Rings is made in slots: a stage that sets a seed for each of three rings, one at a time, as the real Dunes sets
 * one for each blob. It shapes the land only at its last stage, and is first seen from above. */
export const RINGS: ElementVersion<{ readonly rings: { readonly count: number; readonly seeds: Readonly<Record<'1' | '2' | '3', number>> }; readonly height: number }> = {
  id: 'rings',
  name: 'Rings',
  says: 'A made-up land of rings, each with a seed of its own, for the tests.',
  version: 1,
  places: ['terrain'],
  settings: z.strictObject({
    rings: z.strictObject({
      count: z.number().min(1).max(3).multipleOf(1).meta({ title: 'Rings', description: 'How many rings there are. A slot above this number does nothing.' }),
      seeds: z.strictObject(Object.fromEntries(['1', '2', '3'].map(n => [n, z.number().min(1).max(99).multipleOf(1).meta({ title: `Seed ${n}`, description: `Which ring of the many ring ${n} is.` })]))),
    }),
    height: z.number().min(0).max(40).multipleOf(1).meta({ title: 'Height (m)', description: 'How high a ring stands.' }),
  }),
  defaults: { rings: { count: 2, seeds: { 1: 1, 2: 2, 3: 3 } }, height: 10 },
  stages: [
    { value: 'rings', title: 'Rings', says: 'Lay the rings out.', controls: ['rings.count'], pick: { title: 'Ring', says: 'Which ring\'s seed is being set.', slots: { 1: ['rings.seeds.1'], 2: ['rings.seeds.2'], 3: ['rings.seeds.3'] } } },
    { value: 'land', title: 'Land', says: 'Raise the rings into land.', controls: ['height'] },
  ],
  needs: [],
  gives: ['shape'],
  make(settings, land, stage) {
    if (stage === 'rings') return { land, part: { stage, count: settings.rings.count } }
    return { land: landOf((x, y) => land.height(x, y) + settings.height), part: { stage: 'land', count: settings.rings.count } }
  },
  drawing: async () => {
    const drawing = await drawingOf('Rings', 50)()
    return { draw: (scene, part, on) => ({ ...drawing.draw(scene, part, on), ...((part as { stage: string }).stage === 'rings' ? { seen: 'above' as const } : {}) }) }
  },
}

export const LIBRARY: Library = [DUNES_V1, DUNES_V2, DUNES_V3, DUNES, SAND, SKY, LAMP]
