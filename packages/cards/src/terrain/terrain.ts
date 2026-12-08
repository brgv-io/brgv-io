import { SAND, blobPath, fieldOf, planOf, steepestClimb, surfaceAlong, tighterThan, tightestBend, type Along, type Blob, type Crest, type Path, type Point, type Sand, type SandField, type Segments } from '@brgv/loom'
import { controlsFor, z, type Item, type Steps } from '@brgv/item'
import { SEGMENTS, TILE_THICKNESS, sandRound } from '@brgv/motifs'
import { MAX_LEAN_RULE, TILE, tightestFor, widthOf } from '../world.ts'

/** The steps a terrain is made in, each seen by itself: the blob's outline from above; the outline as a path in
 * space, rising and falling; and the land, tiles laid along the path and dunes whose first crest runs under it. */
export const TERRAIN_STEPS = ['outline', 'path', 'land'] as const

export type TerrainStep = (typeof TERRAIN_STEPS)[number]

/** A terrain: a path round a blob, on the first crest of dunes. Each step has its own values. */
export interface Terrain {
  readonly kind: 'terrain'
  /** Which step is shown. A viewer's, not the terrain's. */
  readonly step: TerrainStep
  /** How many tiles go round the path. */
  readonly around: number
  /** Step 1: the outline. */
  readonly blob: Blob
  /** Step 2: how the path rises and falls. */
  readonly crest: Crest
  /** Step 3: the tiles on the path, and the dunes round it. */
  readonly tiles: {
    /** How far the tiles lean into a bend as sharp as a circle of the path's length, in degrees; they lean more where
     * the path bends more, the other way where it bends the other way, and never past the world's steepest lean. */
    readonly bank: number
    /** How many metres are left between the tiles. */
    readonly gap: number
  }
  readonly dunes: {
    readonly height: number
    readonly length: number
    readonly wander: number
  }
}

const DEGREE = Math.PI / 180

/** The fewest and the most tiles round a terrain's path. */
export const SMALLEST_TERRAIN = 16
export const LARGEST_TERRAIN = 80

/** A terrain built: its path, the path seen from above, where it bends tighter than the world allows, the surface
 * its tiles lie on, and the sand for its dunes. */
export interface BuiltTerrain {
  readonly path: Path
  /** The path seen from above, a point every metre. */
  readonly plan: readonly Point[]
  /** How far the path reaches from its middle, in metres. */
  readonly reach: number
  /** The least radius the path bends at, the least it may (the tightest-bend rule), and the stretches that are
   * tighter, as distances along it. */
  readonly tightest: number
  readonly allowed: number
  readonly tight: readonly { readonly from: number; readonly to: number }[]
  readonly surface: Along
  readonly width: number
  readonly thickness: number
  readonly skin: Segments
  readonly sand: Sand
  /** What the path gives the sand, so that its first crest runs under the path. Worked out when asked for. */
  field(): SandField
  /** What is wrong with it by the world's rules, in sentences. It is drawn all the same, so it can be put right. */
  readonly problems: readonly string[]
}

/** The steepest a terrain's path may climb, in radians. Provisional: the world has no rule for it yet. */
const STEEPEST_DEGREES = 30
const STEEPEST = STEEPEST_DEGREES * DEGREE

/** Builds a terrain, step by step: the blob's outline, sized so the path is a whole number of tiles round; the path,
 * rising and falling; then the tiles' surface, leaning into the bends, and the sand. */
export function buildTerrain(terrain: Terrain): BuiltTerrain {
  const length = Math.round(terrain.around) * TILE
  const width = widthOf(1)
  const path = blobPath(terrain.blob, terrain.crest, length)
  const plan = planOf(path)
  const reach = Math.max(...plan.map(p => Math.hypot(p.x, p.y)))
  const allowed = tightestFor(width)
  const { radius: tightest } = tightestBend(path)
  const tight = tighterThan(path, allowed)
  const steep = steepestClimb(path)
  const round = (2 * Math.PI) / length
  const surface = surfaceAlong(path, s => Math.max(-MAX_LEAN_RULE, Math.min(MAX_LEAN_RULE, terrain.tiles.bank * DEGREE * (path.turnAt(s) / round))))
  const base = sandRound(0)
  // Wide enough that the dunes are whole a crest's length past the path.
  const range = Math.ceil((2 * (reach + terrain.dunes.length)) / SAND.edge / 10) * 10
  const sand: Sand = { ...base, says: 'Dunes whose first crest runs under a path.', range, dunes: { height: terrain.dunes.height, length: terrain.dunes.length }, crests: { ...base.crests, wander: terrain.dunes.wander } }
  let field: SandField | null = null
  return {
    path, plan, reach, tightest, allowed, tight, surface, width,
    thickness: TILE_THICKNESS,
    skin: { ...SEGMENTS, lanes: 1, gap: terrain.tiles.gap },
    sand,
    field: () => (field ??= fieldOf(path, range)),
    problems: steep > STEEPEST
      ? [`The path climbs as steep as ${Math.round(steep / DEGREE)}°, and it climbs no steeper than ${STEEPEST_DEGREES}°. Rise less, in fewer waves, or put more tiles round it.`]
      : tight.length
      ? [`The path bends as tight as ${tightest.toFixed(1)} m in ${tight.length} ${tight.length === 1 ? 'place' : 'places'}; a path one tile wide bends no tighter than ${allowed} m. Push the blob less, give it fewer lobes, or put more tiles round it.`]
      : [],
  }
}

/** The first terrain: forty tiles round a blob with three lobes, rising 6 m twice a lap. Every number is provisional. */
export const TERRAIN_BLOB: Terrain = {
  kind: 'terrain',
  step: 'outline',
  around: 40,
  blob: { seed: 1, lobes: 3, depth: 0.25 },
  crest: { rise: 6, waves: 2, seed: 1 },
  tiles: { bank: 10, gap: 0.5 },
  dunes: { height: 12, length: 60, wander: 10 },
}

const terrainControls = (terrain: Terrain) => controlsFor(terrain, {
  step: z.enum(TERRAIN_STEPS).meta({ title: 'Step', description: 'Which step of making the terrain is shown: the blob’s outline from above, the outline as a path in space, or the land, with tiles on the path and dunes round it.' }),
  around: z.number().min(SMALLEST_TERRAIN).max(LARGEST_TERRAIN).multipleOf(1).meta({ title: 'Tiles round', description: 'How many 10 m tiles go round the path. The blob is sized to fit them exactly.' }),
  'blob.seed': z.number().min(1).max(99).multipleOf(1).meta({ title: 'Seed', description: 'Which blob of the many. The same seed is always the same blob.' }),
  'blob.lobes': z.number().min(1).max(6).multipleOf(1).meta({ title: 'Lobes', description: 'How many waves push the circle in and out. One is an oval; more make more bays and headlands.' }),
  'blob.depth': z.number().min(0).max(0.6).multipleOf(0.01).meta({ title: 'Depth', description: 'How far the waves push, as a share of the radius. At 0 the outline is a circle.' }),
  'crest.rise': z.number().min(0).max(30).multipleOf(0.5).meta({ title: 'Rise (m)', description: 'How high the highest place on the path is over the lowest. At 0 the path is level.' }),
  'crest.waves': z.number().min(1).max(8).multipleOf(1).meta({ title: 'Waves', description: 'How many times the path rises and falls in one lap.' }),
  'crest.seed': z.number().min(1).max(99).multipleOf(1).meta({ title: 'Seed', description: 'Which of the many ways to rise and fall. The same seed is always the same.' }),
  'tiles.bank': z.number().min(0).max(30).multipleOf(0.5).meta({ title: 'Banking (°)', description: 'How far the tiles lean into a bend as sharp as a circle of the path’s length. They lean more where it bends more, and the other way where it bends the other way.' }),
  'tiles.gap': z.number().min(0).max(2).multipleOf(0.1).meta({ title: 'Gap between tiles (m)', description: 'How many metres are left between the tiles.' }),
  'dunes.height': z.number().min(0).max(40).multipleOf(1).meta({ title: 'Dune height (m)', description: 'How high a crest stands over the troughs. The first crest runs under the path, at this height all along.' }),
  'dunes.length': z.number().min(30).max(200).multipleOf(5).meta({ title: 'Dune length (m)', description: 'How far one crest is from the next, going away from the path.' }),
  'dunes.wander': z.number().min(0).max(40).multipleOf(1).meta({ title: 'Dune wander (m)', description: 'How far the other crests stray from the path’s shape. The crest under the path never strays.' }),
})

/** The terrain's steps, in order, each with the controls that are its own. */
export const TERRAIN_STEPPED: Steps = {
  control: 'step',
  steps: [
    { value: 'outline', title: 'Outline', says: 'Shape the blob. Its outline is the path the terrain is built on.', controls: ['around', 'blob.seed', 'blob.lobes', 'blob.depth'] },
    { value: 'path', title: 'Path', says: 'See the outline in space, and set how its crest rises and falls.', controls: ['crest.rise', 'crest.waves', 'crest.seed'] },
    { value: 'land', title: 'Land', says: 'Lay tiles along the path, and dunes whose first crest runs under it.', controls: ['tiles.bank', 'tiles.gap', 'dunes.height', 'dunes.length', 'dunes.wander'] },
  ],
}

export const terrainItem = (id: string, name: string, says: string, terrain: Terrain): Item<Terrain> =>
  ({ id: `terrain/${id}`, name, kind: 'card', group: 'Terrain', says, data: terrain, controls: terrainControls(terrain), steps: TERRAIN_STEPPED })

export const terrainItems = [
  terrainItem('blob', 'Terrain', 'A terrain made in three steps: a blob’s outline, the outline as a path that rises and falls, then tiles on the path and dunes whose first crest runs under it.', TERRAIN_BLOB),
]
