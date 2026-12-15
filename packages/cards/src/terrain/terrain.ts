import { SAND, SAND_SURFACES, blobPath, fieldOf, planOf, steepestClimb, surfaceAlong, tighterThan, tightestBend, type Along, type Blob, type Crest, type Path, type Point, type Sand, type SandField, type Segments } from '@brgv/loom'
import { controlsFor, z, type Item, type Steps } from '@brgv/item'
import { SEGMENTS, TILE_THICKNESS, sandRound } from '@brgv/motifs'
import { CAMERA_NAMES, SHOT, type CameraName, type Shot, type Stations } from '../camera/camera.ts'
import { MAX_LEAN_RULE, TILE, tightestFor, widthOf } from '../world.ts'

/** The steps a terrain is made in, each seen by itself: the blob's outline from above; the outline as a path in
 * space, rising and falling; the land, tiles laid along the path and dunes whose first crest runs under it; the
 * shots, how each station is framed; and the ride, from shot to shot through the terrain's camera. */
export const TERRAIN_STEPS = ['outline', 'path', 'land', 'shots', 'ride'] as const

/** A terrain's stations: five, evenly round the path, the first a fifth of the way round. Provisional. */
export const TERRAIN_STATIONS = ['1', '2', '3', '4', '5'] as const
export type TerrainStation = (typeof TERRAIN_STATIONS)[number]
const FIRST_STATION = 1

/** Where `count` stations are along a path `length` metres round with tiles `tile` metres long: each on the middle
 * of a tile. A terrain has five; a ride with another number spaces its own the same way. */
export const stationsOf = (length: number, tile: number, count: number = TERRAIN_STATIONS.length): Stations =>
  ({ first: tile / 2 + FIRST_STATION * (length / count), apart: length / count })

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
    /** How the sand is drawn: as grains, as a texture under a haze of glow, or smooth, the glow on the sand itself. */
    readonly surface: Sand['surface']
  }
  /** Step 4: how each station is framed, and which station's shot is being set (a viewer's, not the terrain's). */
  readonly shots: Readonly<Record<TerrainStation, Shot>>
  readonly station: TerrainStation
  /** Step 5: which of the saved cameras it is ridden with. The camera's own numbers are set on the camera's page. */
  readonly camera: CameraName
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
  const sand: Sand = { ...base, says: 'Dunes whose first crest runs under a path.', range, dunes: { height: terrain.dunes.height, length: terrain.dunes.length }, crests: { ...base.crests, wander: terrain.dunes.wander }, surface: terrain.dunes.surface, bed: { width, tilt: 0 } }
  let field: SandField | null = null
  return {
    path, plan, reach, tightest, allowed, tight, surface, width,
    thickness: TILE_THICKNESS,
    skin: { ...SEGMENTS, lanes: 1, gap: terrain.tiles.gap },
    sand,
    field: () => (field ??= fieldOf(path, range, undefined, surface)),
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
  dunes: { height: 12, length: 60, wander: 10, surface: 'smooth' },
  shots: { 1: SHOT, 2: SHOT, 3: SHOT, 4: SHOT, 5: SHOT },
  station: '1',
  camera: 'home',
}

const terrainControls = (terrain: Terrain) => controlsFor(terrain, {
  step: z.enum(TERRAIN_STEPS).meta({ title: 'Step', description: 'Which step of making the terrain is shown: the blob’s outline from above, the outline as a path in space, the land, with tiles on the path and dunes round it, the shot of each station, or the ride from shot to shot.' }),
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
  'dunes.surface': z.enum(SAND_SURFACES).meta({ title: 'Sand surface', description: 'How the sand is drawn: as grains, points of light on black; as a texture, a rippled surface with only the glow over its crests as a haze of points; or smooth, the same texture with the glow drawn on the sand itself, which is the least work by far.' }),
  station: z.enum(TERRAIN_STATIONS).meta({ title: 'Station', description: 'Which station’s shot is being set. The frame rides there.' }),
  ...Object.fromEntries(TERRAIN_STATIONS.flatMap(n => [
    [`shots.${n}.turn`, z.number().min(-180).max(180).multipleOf(5).meta({ title: 'Turn (°)', description: `How far round station ${n}’s tile the camera stands, from straight behind it. Above 0 is round to the path’s left, below 0 to its right.` })],
    [`shots.${n}.away`, z.number().min(8).max(80).multipleOf(1).meta({ title: 'Away (m)', description: `How far from station ${n}’s tile the camera stands.` })],
    [`shots.${n}.height`, z.number().min(0.5).max(40).multipleOf(0.5).meta({ title: 'Height (m)', description: `How high over station ${n}’s tile the camera stands. From behind, over a hump, it is raised further until it sees the tile.` })],
    [`shots.${n}.aim`, z.number().min(0).max(12).multipleOf(0.5).meta({ title: 'Aim (m)', description: `How high over station ${n}’s tile the camera looks.` })],
  ])),
  camera: z.enum(CAMERA_NAMES).meta({ title: 'Camera', description: 'Which saved camera the terrain is ridden with. A camera’s own numbers are set on its page, under Cameras.' }),
})

/** The terrain's steps, in order, each with the controls that are its own. */
export const TERRAIN_STEPPED: Steps = {
  control: 'step',
  steps: [
    { value: 'outline', title: 'Outline', says: 'Shape the blob. Its outline is the path the terrain is built on.', controls: ['around', 'blob.seed', 'blob.lobes', 'blob.depth'] },
    { value: 'path', title: 'Path', says: 'See the outline in space, and set how its crest rises and falls.', controls: ['crest.rise', 'crest.waves', 'crest.seed'] },
    { value: 'land', title: 'Land', says: 'Lay tiles along the path, and dunes whose first crest runs under it.', controls: ['tiles.bank', 'tiles.gap', 'dunes.height', 'dunes.length', 'dunes.wander', 'dunes.surface'] },
    { value: 'shots', title: 'Shots', says: 'Frame each station: where the camera stands and where it looks, with the horizon level.', controls: [],
      pick: { control: 'station', controls: Object.fromEntries(TERRAIN_STATIONS.map(n => [n, ['turn', 'away', 'height', 'aim'].map(part => `shots.${n}.${part}`)])) } },
    { value: 'ride', title: 'Ride', says: 'Ride from shot to shot, on the rail of the camera it is saved with.', controls: ['camera'] },
  ],
}

export const terrainItem = (id: string, name: string, says: string, terrain: Terrain): Item<Terrain> =>
  ({ id: `terrain/${id}`, name, kind: 'card', group: 'Terrain', says, data: terrain, controls: terrainControls(terrain), steps: TERRAIN_STEPPED })

/** The terrain swatch's home rides: the first terrain with a crest that rises 22 m three times a lap. Saved from its
 * page; it opens on the land. Every number is provisional. */
export const TERRAIN_HOME: Terrain = {
  ...TERRAIN_BLOB,
  step: 'land',
  crest: { rise: 22, waves: 3, seed: 36 },
  shots: {
    1: { turn: 25, away: 24, height: 6, aim: 4 },
    2: { turn: -30, away: 26, height: 6, aim: 4 },
    3: { turn: 20, away: 24, height: 7, aim: 4 },
    4: { turn: -20, away: 26, height: 6, aim: 4 },
    5: { turn: 35, away: 24, height: 7, aim: 4 },
  },
}

/** The saved terrains, by name. */
export const TERRAINS = { blob: TERRAIN_BLOB, home: TERRAIN_HOME } satisfies Record<string, Terrain>

export const terrainItems = [
  terrainItem('blob', 'Terrain', 'A terrain made in three steps: a blob’s outline, the outline as a path that rises and falls, then tiles on the path and dunes whose first crest runs under it.', TERRAINS.blob),
  terrainItem('home', 'Home terrain', 'The terrain swatch’s home rides: forty tiles round the first blob, its crest rising 22 m three times a lap, with a package standing at each station.', TERRAINS.home),
]
