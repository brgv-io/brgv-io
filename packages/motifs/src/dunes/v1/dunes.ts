/* Dunes v1: a field of dunes, made in three stages. Blobs: closed outlines seen from above, one round the next, that
   never cross. Crests and troughs: each outline lifted into a path in space that rises and falls along its length.
   Dunes: sand piled up to each path, so every path is the ridge of a dune, with a trough between one dune and the
   next. It shapes the land. Everything here is sums: nothing draws, and the same settings always give the same land.
   The blob and the rise and fall are loom's (`blobRadius`, `crestHeight`), as today's terrain uses them.

   A version is frozen when it merges (W-016): after that, a change is Dunes v2, in its own folder beside this one. */
import { z } from '@brgv/item'
import { blobRadius, crestHeight } from '@brgv/loom'
import { landOf, type ElementVersion, type Land } from '@brgv/world'

/** Dunes v1 takes up to six blobs. Each has a slot of its own, with its own seeds, lobes and depth, so every setting
 * is one number;
 * `blobs.count` says how many of the slots are there, counted from the middle. A slot above the count does nothing. */
export const SLOTS = ['1', '2', '3', '4', '5', '6'] as const
export type Slot = (typeof SLOTS)[number]

export const DUNES_STAGES = ['blobs', 'crests', 'dunes'] as const
export type DunesStage = (typeof DUNES_STAGES)[number]

export interface DunesSettings {
  readonly blobs: {
    /** How many blobs there are, one round the next. */
    readonly count: number
    /** How far the innermost blob's outline is from the middle, before its waves push it, in metres. */
    readonly first: number
    /** How far each blob's outline is from the one inside it, before its waves push it, in metres. */
    readonly apart: number
    /** Which blob of the many each slot's is. */
    readonly seeds: Readonly<Record<Slot, number>>
    /** How many waves push each slot's outline in and out. */
    readonly lobes: Readonly<Record<Slot, number>>
    /** How far the waves push each slot's outline, as a share of the room its blob has. Less than 1, so no two
     * outlines ever meet. */
    readonly depths: Readonly<Record<Slot, number>>
  }
  readonly crests: {
    /** How high a path's highest place is over its lowest, in metres. */
    readonly rise: number
    /** How many times a path rises and falls in one lap. */
    readonly waves: number
    /** Which of the many ways to rise and fall each slot's path takes. */
    readonly seeds: Readonly<Record<Slot, number>>
  }
  readonly dunes: {
    /** How high a ridge stands over the troughs where its path is lowest, in metres. */
    readonly height: number
    /** How far the trough between two ridges lies from halfway, toward the inner one (above 0) or the outer one. */
    readonly lean: number
    /** How sharp a ridge is: 0 is rounded over, 1 comes to an edge. */
    readonly sharp: number
  }
}

/** The numbers a field of dunes is worked out with. Provisional. */
export const DUNES = {
  /** An outline is worked out at this many places round the middle, and read between them. */
  around: 2048,
  /** The deepest the waves may push: under 1, so each blob keeps a tenth of its room clear at the least. */
  deepest: 0.9,
  /** The furthest a trough may lie from halfway between two ridges, as a share of the way. */
  leans: 0.6,
} as const

/** A field of dunes worked out from its settings, as plain numbers: for each blob that is there, from the middle
 * out, how far its outline is from the middle and how high its path is over the path's lowest place, both at
 * `DUNES.around` places round the middle, counter-clockwise from +x. */
export interface DuneShape {
  readonly count: number
  readonly radii: readonly Float32Array[]
  readonly rises: readonly Float32Array[]
  readonly apart: number
  readonly height: number
  readonly lean: number
  readonly sharp: number
  /** How far from the middle the dunes reach: past the outermost outline, where the last dune has met the level. */
  readonly reach: number
  /** How high the highest ridge can stand. */
  readonly top: number
}

/** Dunes v1's part of a world: its shape, and how far it has been made. */
export interface DunesPart {
  readonly stage: DunesStage
  readonly shape: DuneShape
}

/** Works the field out. Blob 1's outline is `first` metres from the middle, pushed in and out by its own waves.
 * Every blob after it lies outside the one before by `apart` metres, pushed in and out by its own waves, as many and
 * as deep as its own slot says: by never more than `DUNES.deepest` of that, so it is always outside, and no two outlines cross or touch whatever the seeds
 * are. Each outline rises and falls along its length by its own seed. */
export function shapeOf(settings: DunesSettings): DuneShape {
  const { blobs, crests, dunes } = settings
  const count = Math.min(SLOTS.length, Math.max(1, Math.round(blobs.count)))
  const n = DUNES.around
  const radii: Float32Array[] = []
  const rises: Float32Array[] = []
  let reach = 0
  for (let k = 0; k < count; k++) {
    const slot = SLOTS[k]!
    const depth = Math.min(DUNES.deepest, Math.max(0, blobs.depths[slot]))
    // loom's blob is a circle of radius 1 pushed by `depth`; at depth 1 what is left over 1 is the push alone.
    const pushed = blobRadius({ seed: blobs.seeds[slot], lobes: blobs.lobes[slot], depth: DUNES.deepest })
    const height = crestHeight({ rise: crests.rise, waves: crests.waves, seed: crests.seeds[slot] })
    const [radius, rise] = [new Float32Array(n), new Float32Array(n)]
    const [inner, room] = [k === 0 ? null : radii[k - 1]!, k === 0 ? blobs.first : blobs.apart]
    for (let i = 0; i < n; i++) {
      const push = (pushed(i / n) - 1) / DUNES.deepest
      radius[i] = (inner ? inner[i]! : 0) + room * (1 + depth * push)
      rise[i] = height(i / n)
      if (k === count - 1) reach = Math.max(reach, radius[i]!)
    }
    radii.push(radius)
    rises.push(rise)
  }
  return {
    count, radii, rises,
    apart: blobs.apart,
    height: dunes.height,
    lean: Math.min(DUNES.leans, Math.max(-DUNES.leans, dunes.lean)),
    sharp: Math.min(1, Math.max(0, dunes.sharp)),
    reach: reach + blobs.apart,
    top: dunes.height + crests.rise,
  }
}

/** Where on the way round a place is: the two of `DUNES.around` places it lies between, and how far from the first. */
function roundAt(x: number, y: number): { readonly i: number; readonly j: number; readonly f: number } {
  const n = DUNES.around
  const turn = (Math.atan2(y, x) / (2 * Math.PI) + 1) % 1
  const at = turn * n
  const i = Math.floor(at) % n
  return { i, j: (i + 1) % n, f: at - Math.floor(at) }
}

/** How far up from trough (0) to ridge (1) the sand is, `t` of the way from one ridge (0) through the trough (0.5) to
 * the next (1): rounded over, or coming to an edge at the ridge. */
const profile = (t: number, sharp: number) => (1 - sharp) * (0.5 + 0.5 * Math.cos(2 * Math.PI * t)) + sharp * (1 - Math.sin(Math.PI * t))

/** How high the dunes are at x, y, in metres over the level they are piled on. Along each blob's outline runs a
 * ridge, `height` metres up and higher where its path rises. Between two ridges the sand falls to a trough on the
 * level and climbs again. Inside the innermost ridge is a hollow, down to the level at the middle; outside the
 * outermost the sand falls to the level within `apart` metres, and past that there are no dunes. */
export function dunesHeight(shape: DuneShape, x: number, y: number): number {
  const out = Math.hypot(x, y)
  if (out >= shape.reach) return 0
  const { i, j, f } = roundAt(x, y)
  const read = (of: Float32Array) => of[i]! * (1 - f) + of[j]! * f
  const ridge = (k: number) => shape.height + read(shape.rises[k]!)
  const last = shape.count - 1
  let inner = 0
  for (let k = 0; k <= last; k++) {
    const outer = read(shape.radii[k]!)
    if (out < outer) {
      // The hollow in the middle climbs to the first ridge; between two ridges the trough lies where `lean` puts it.
      if (k === 0) return ridge(0) * profile(0.5 + 0.5 * (out / outer), shape.sharp)
      const t = (out - inner) / (outer - inner)
      const trough = 0.5 * (1 - shape.lean)
      const leant = t < trough ? (0.5 * t) / trough : 0.5 + (0.5 * (t - trough)) / (1 - trough)
      return ridge(leant < 0.5 ? k - 1 : k) * profile(leant, shape.sharp)
    }
    inner = outer
  }
  return ridge(last) * profile(0.5 * Math.min(1, (out - inner) / shape.apart), shape.sharp)
}

/** A blob's outline as points, `points` of them, counter-clockwise from +x: where each is seen from above, and how
 * high its path is there over the path's lowest place. */
export function outlineOf(shape: DuneShape, blob: number, points: number): { readonly x: number; readonly y: number; readonly rise: number }[] {
  const [radius, rise] = [shape.radii[blob]!, shape.rises[blob]!]
  return Array.from({ length: points }, (_, p) => {
    const at = (p / points) * DUNES.around
    const [i, f] = [Math.floor(at) % DUNES.around, at - Math.floor(at)]
    const j = (i + 1) % DUNES.around
    const [r, angle] = [radius[i]! * (1 - f) + radius[j]! * f, (p / points) * 2 * Math.PI]
    return { x: r * Math.cos(angle), y: r * Math.sin(angle), rise: rise[i]! * (1 - f) + rise[j]! * f }
  })
}

/** One control for each slot, titled with the slot's number. */
const each = (control: (n: Slot) => z.ZodNumber) => z.strictObject(Object.fromEntries(SLOTS.map(n => [n, control(n)])))
const seeds = (what: (n: Slot) => string) => each(n => z.number().min(1).max(99).multipleOf(1).meta({ title: `Seed ${n}`, description: what(n) }))

const settings = z.strictObject({
  blobs: z.strictObject({
    count: z.number().min(1).max(SLOTS.length).multipleOf(1).meta({ title: 'Blobs', description: 'How many blobs there are, one round the next, counted from the middle. A slot above this number is not there, and its settings do nothing.' }),
    first: z.number().min(20).max(500).multipleOf(5).meta({ title: 'First blob (m)', description: 'How far the innermost blob’s outline is from the middle, before its waves push it.' }),
    apart: z.number().min(20).max(300).multipleOf(5).meta({ title: 'Apart (m)', description: 'How far each blob’s outline is from the one inside it, before its waves push it.' }),
    seeds: seeds(n => `Which blob of the many blob ${n} is. The same seed is always the same blob.`),
    lobes: each(n => z.number().min(1).max(6).multipleOf(1).meta({ title: `Lobes ${n}`, description: `How many waves push blob ${n}’s outline in and out. One makes an oval; more make more bays and headlands.` })),
    depths: each(n => z.number().min(0).max(DUNES.deepest).multipleOf(0.05).meta({ title: `Depth ${n}`, description: `How far the waves push blob ${n}’s outline, as a share of the room it has. It stays under 1, so no two outlines ever cross.` })),
  }),
  crests: z.strictObject({
    rise: z.number().min(0).max(30).multipleOf(0.5).meta({ title: 'Rise (m)', description: 'How high a path’s highest crest is over its lowest trough. At 0 every path is level.' }),
    waves: z.number().min(1).max(8).multipleOf(1).meta({ title: 'Waves', description: 'How many times a path rises and falls in one lap.' }),
    seeds: seeds(n => `Which of the many ways to rise and fall path ${n} takes. The same seed is always the same.`),
  }),
  dunes: z.strictObject({
    height: z.number().min(0).max(40).multipleOf(1).meta({ title: 'Height (m)', description: 'How high a ridge stands over the troughs where its path is lowest. A path’s crests add their rise on top.' }),
    lean: z.number().min(-DUNES.leans).max(DUNES.leans).multipleOf(0.05).meta({ title: 'Lean', description: 'Where the trough lies between two ridges. Above 0 it lies nearer the inner ridge, so each ridge is steep on its outer face; below 0 the other way.' }),
    sharp: z.number().min(0).max(1).multipleOf(0.05).meta({ title: 'Sharpness', description: 'How sharp a ridge is. At 0 it is rounded over; at 1 it comes to an edge.' }),
  }),
})

/** Each slot's own settings, for a stage's picker: a blob's seed, lobes and depth, or a path's seed. */
const slots = (of: 'blobs' | 'crests') => Object.fromEntries(SLOTS.map(n => [n, of === 'blobs' ? [`blobs.seeds.${n}`, `blobs.lobes.${n}`, `blobs.depths.${n}`] : [`crests.seeds.${n}`]]))
const every = (value: number) => Object.fromEntries(SLOTS.map(n => [n, value])) as Record<Slot, number>

/** Dunes v1. Every number is provisional. */
export const DUNES_V1: ElementVersion<DunesSettings, DunesPart> = {
  id: 'dunes',
  name: 'Dunes',
  says: 'A field of dunes made from blobs: up to six outlines, one round the next, each lifted into a path that rises and falls and then piled with sand into a ridge.',
  version: 1,
  places: ['terrain'],
  settings,
  defaults: {
    blobs: { count: 4, first: 50, apart: 60, seeds: { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6 }, lobes: every(3), depths: every(0.5) },
    crests: { rise: 8, waves: 3, seeds: { 1: 11, 2: 12, 3: 13, 4: 14, 5: 15, 6: 16 } },
    dunes: { height: 12, lean: 0.3, sharp: 0.5 },
  },
  stages: [
    {
      value: 'blobs',
      title: 'Blobs',
      says: 'Lay the blobs out, seen from above: closed outlines, one round the next, that never cross.',
      controls: ['blobs.count', 'blobs.first', 'blobs.apart'],
      pick: { title: 'Blob', says: 'Which blob’s seed, lobes and depth are being set, counted from the middle. A blob above the number of blobs is not there, and its settings do nothing.', slots: slots('blobs') },
    },
    {
      value: 'crests',
      title: 'Crests and troughs',
      says: 'Lift each outline into a path in space that rises to crests and falls to troughs along its length.',
      controls: ['crests.rise', 'crests.waves'],
      pick: { title: 'Path', says: 'Which path’s seed is being set, counted from the middle. A path above the number of blobs is not there, and its seed does nothing.', slots: slots('crests') },
    },
    {
      value: 'dunes',
      title: 'Dunes',
      says: 'Pile sand up to each path: every path becomes the ridge of a dune, with a trough between one dune and the next.',
      controls: ['dunes.height', 'dunes.lean', 'dunes.sharp'],
    },
  ],
  needs: [],
  gives: ['shape'],
  make(given, land, stage) {
    const shape = shapeOf(given)
    // Until the sand is piled the land is as it was handed over: blobs and paths are lines, not land.
    if (stage === 'blobs' || stage === 'crests') return { land, part: { stage, shape } }
    const shaped: Land = landOf((x, y) => land.height(x, y) + dunesHeight(shape, x, y))
    return { land: shaped, part: { stage: 'dunes', shape } }
  },
  drawing: () => import('./draw.ts').then(m => m.drawing),
}
