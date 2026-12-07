import type { Xyz } from './space.ts'

/** A field of dunes as data: dark sand lit from behind, so only its crests and the grains blown off them show. It is
 * round, centred on x 0, y 0, and lies on z 0. It stands by itself: nothing in it knows of tiles or platforms. */
export interface Sand {
  readonly id: string
  readonly name: string
  /** One plain sentence on what it is. */
  readonly says: string
  /** How far across the sand reaches, in metres. Its dunes flatten toward the edge, so it ends in the dark. */
  readonly range: number
  readonly dunes: {
    /** How high a crest stands over the troughs, in metres. */
    readonly height: number
    /** How far one crest is from the next, in metres. */
    readonly length: number
  }
  readonly grain: {
    /** How big one grain is drawn, in pixels, however far away it is. */
    readonly size: number
  }
  readonly haze: {
    /** How high the grains blown off the sand reach, in metres: at this height they have thinned to about a third. */
    readonly height: number
  }
  readonly light: {
    /** The light's colour, a role name (never a colour value). Where grains crowd, it burns out toward white. */
    readonly swatch: string
    /** How strong the light is: 1 is the look as set, 0 is dark. */
    readonly strength: number
  }
  /** The colour of the unlit sand's own grains, a role name. */
  readonly body: string
}

/** The numbers the look is made of. Provisional: each was set by eye against one picture. */
export const SAND = {
  /** The share of the way out from the middle at which the dunes start to flatten. */
  edge: 0.6,
  /** How far the first run of crests sways sideways, in crests, and how many sways there are to a crest's length. */
  sway: 0.22,
  swayRate: 0.35,
  /** The second run of crests crosses the first: its direction, its phase and its share of the height. */
  cross: { x: 0.31, y: 0.53, phase: 1.3, share: 0.35 },
  /** The sand is one square sheet of this many cells a side. */
  cells: 256,
  /** The haze is the sheet drawn again this many times, each lifted further, up to `reach` haze heights. */
  shells: 48,
  reach: 6,
  /** The share of the pixels that hold a lit grain, looking straight down through all the haze at strength 1. */
  density: 1.4,
  /** Grains leave the crests: how much a place gives off is how far up it is from trough to crest, to this power. */
  crest: 4,
  /** Haze nearer the camera than this many metres thins to nothing, so the camera never stands in it. */
  near: 40,
  /** A grazing view passes through more haze, up to this many times as much as straight down. */
  grazing: 30,
  /** How much of the light one grain returns. */
  gain: 0.8,
  /** The unlit sand: the share of a crest's pixels that hold a grain, how much of that a trough keeps, and how bright a
   * grain is. */
  body: { share: 0.45, trough: 0.25, gain: 0.4 },
  /** The light that spills over a crest onto the slope under it: the share of a grazed crest's pixels it lights, and
   * how fast it falls off as the view meets the slope more squarely. */
  spill: { share: 0.7, fall: 6 },
} as const

const smoothstep = (from: number, to: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}

/** How high the sand is at x, y, in metres over z 0: two runs of crests that cross, the first swaying, flattened
 * toward the edge. The drawer does the same sums on the GPU. */
export function sandHeight(sand: Sand, x: number, y: number): number {
  const [u, v] = [x / sand.dunes.length, y / sand.dunes.length]
  const turn = 2 * Math.PI
  const first = 0.5 + 0.5 * Math.sin(turn * (u + SAND.sway * Math.sin(turn * SAND.swayRate * v)))
  const second = 0.5 + 0.5 * Math.sin(turn * (SAND.cross.x * u + SAND.cross.y * v) + SAND.cross.phase)
  const fade = 1 - smoothstep(SAND.edge, 1, Math.hypot(x, y) / (sand.range / 2))
  return sand.dunes.height * fade * ((1 - SAND.cross.share) * first + SAND.cross.share * second)
}

/** From where the sand is seen: turned `turn` radians round its middle and `tilt` radians above it. */
export interface SandAngle {
  readonly turn: number
  readonly tilt: number
}

/** Low and across the dunes, so the crests stand against the dark. */
export const SAND_VIEW: SandAngle = { turn: -2.2, tilt: 0.05 }
export const SAND_TILT = { least: 0.02, most: 1.4 } as const
/** How far from the middle the camera stands, as a share of the range, and the least it clears the sand by, in metres. */
export const SAND_STAND = { away: 0.2, clear: 2 } as const

/** The camera's place and what it looks at for an angle: it circles the middle, and never goes under the sand. */
export function sandView(sand: Sand, angle: SandAngle): { from: Xyz; at: Xyz } {
  const away = sand.range * SAND_STAND.away
  const tilt = Math.min(SAND_TILT.most, Math.max(SAND_TILT.least, angle.tilt))
  const [x, y] = [away * Math.cos(tilt) * Math.cos(angle.turn), away * Math.cos(tilt) * Math.sin(angle.turn)]
  const z = Math.max(away * Math.sin(tilt), sandHeight(sand, x, y) + SAND_STAND.clear)
  return { from: { x, y, z }, at: { x: 0, y: 0, z: sand.dunes.height / 2 } }
}

/** A sand's measures as one line of text. */
export const describeSand = (sand: Sand) =>
  `${sand.range} m across, dunes ${sand.dunes.height} m high and ${sand.dunes.length} m apart, grains blown ${sand.haze.height} m up, lit ${sand.light.swatch}`
