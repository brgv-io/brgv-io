import type { Xyz } from './space.ts'

/** How a sand's crests run: in rows, side by side, or in rings round its middle. */
export const SAND_CRESTS = ['rows', 'rings'] as const

/** How a sand's own surface is drawn: as grains, points of light on black, or as a texture, a surface shaded all over
 * and rippled by the wind, which leaves the haze only the glow over the crests to draw. */
export const SAND_SURFACES = ['grains', 'texture'] as const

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
  readonly crests: {
    /** Whether the crests run in rows or in rings round the middle. */
    readonly shape: (typeof SAND_CRESTS)[number]
    /** Rings only. How far from the middle the first crest is, in metres. That one crest is a true circle at the
     * dunes' full height all the way round, so something round can lie on it. */
    readonly radius: number
    /** Rings only. How far the other crests stray from true circles, in metres: none on the first crest, more the
     * further from it, so the sand reads as land and not as ripples. */
    readonly wander: number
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
  /** How the sand's own surface is drawn. */
  readonly surface: (typeof SAND_SURFACES)[number]
  /** What lies along the first crest of a sand in rings, or along a field's line: the sand under it is pressed flat
   * to its underside, as sand is under a rock, and meets the dunes again just past its edges. `width` is how wide it
   * is, in metres; `tilt` how much it rises for each metre out from the middle (a field says its own, place by
   * place, and this one is not read). Without it nothing lies on the sand. */
  readonly bed?: { readonly width: number; readonly tilt: number }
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
  /** Rings stray along two slow waves that cross: each one's direction, in waves to a crest's length, its phase and
   * its share. A ring strays at most a quarter of a crest's length, so two crests never meet. */
  stray: [{ x: 0.37, y: 0.21, phase: 0.4, share: 0.6 }, { x: -0.19, y: 0.43, phase: 2.1, share: 0.4 }],
  strayMost: 0.25,
  /** The sand is one square sheet of this many cells a side. */
  cells: 256,
  /** The haze is the sheet drawn again this many times, each lifted further, up to `reach` haze heights. Above four
   * heights there is under a fiftieth of the haze, so the shells stop there; they are as close together as 48 were
   * over six heights (reach / shells² is the same). */
  shells: 39,
  reach: 6 * (39 / 48) ** 2,
  /** A textured sand shows its own shape, so its haze is only the glow over the crests: this many shells are enough. */
  glowShells: 12,
  /** A textured sand's ripples: how far one is from the next, in metres, how much lighter and darker they make the
   * sand, the direction the wind lays them across, how far they bend from straight, in metres, and how much one grain
   * differs from the next. They fade out where a pixel is too big to hold one. */
  /** A textured sand is lit all over, darkest in the troughs: how bright a crest is seen straight on, and how much
   * brighter where the view grazes it. */
  lit: { crest: 0.16, grazed: 0.5 },
  /** A bed: how far under what lies on it the pressed sand is, and how far past its edges the sand takes to meet the
   * dunes again, both in metres. For `shade` metres past its edges the sand gives off no grains and is not lit: a
   * shadow where the two touch. */
  bed: { under: 0.06, margin: 3, shade: 1 },
  ripple: { length: 0.9, depth: 0.45, wind: { x: 0.8, y: 0.6 }, bend: 1.6, grain: 0.7 },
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

/** How far a ring strays at a place, as a share of its `wander`: -1 to 1. */
const strayAt = (u: number, v: number) =>
  SAND.stray.reduce((sum, w) => sum + w.share * Math.sin(2 * Math.PI * (w.x * u + w.y * v) + w.phase), 0)

/** How far a sand's rings may wander, in metres: what it says, and no more than `SAND.strayMost` of a crest's length. */
export const wanderOf = (sand: Sand) => Math.min(Math.max(sand.crests.wander, 0), SAND.strayMost * sand.dunes.length)

/** A first crest that is not a circle: for each cell of a square `span` metres across, centred on the sand's middle,
 * two numbers, row by row from low y: how far the cell is from the crest's line seen from above, in metres (+ on one
 * side of it, - on the other), and how
 * high the line is at its nearest place over its lowest, in metres. With one, a sand in rings runs its first crest
 * along that line, rising and falling with it, and the other crests round it. */
export interface SandField {
  readonly cells: number
  readonly span: number
  readonly data: Float32Array
  /** For a bed: one number a cell, how much what lies on the line rises for each metre to the + side, at the line's
   * nearest place. */
  readonly tilt?: Float32Array
}

/** A field's two numbers at x, y, blended between the four cells round it; past the field, the edge's. */
export function fieldAt(field: SandField, x: number, y: number): { readonly out: number; readonly lift: number; readonly tilt: number } {
  const { cells, span, data } = field
  const cell = (v: number) => Math.min(cells - 1, Math.max(0, (v / span + 0.5) * cells - 0.5))
  const [i, j] = [cell(x), cell(y)]
  const [i0, j0] = [Math.min(cells - 2, Math.floor(i)), Math.min(cells - 2, Math.floor(j))]
  const [tx, ty] = [i - i0, j - j0]
  const read = (of: 0 | 1) =>
    (data[2 * (j0 * cells + i0) + of]! * (1 - tx) + data[2 * (j0 * cells + i0 + 1) + of]! * tx) * (1 - ty) +
    (data[2 * ((j0 + 1) * cells + i0) + of]! * (1 - tx) + data[2 * ((j0 + 1) * cells + i0 + 1) + of]! * tx) * ty
  const tilt = field.tilt
  const lean = tilt
    ? (tilt[j0 * cells + i0]! * (1 - tx) + tilt[j0 * cells + i0 + 1]! * tx) * (1 - ty) + (tilt[(j0 + 1) * cells + i0]! * (1 - tx) + tilt[(j0 + 1) * cells + i0 + 1]! * tx) * ty
    : 0
  return { out: read(0), lift: read(1), tilt: lean }
}

/** How far up between trough (0) and crest (1) the sand is at x, y, before the edge flattens it: two runs of crests
 * that cross. In rows the first run sways. In rings the first run goes round the middle, one crest `crests.radius`
 * out, or along a field's line when one is given; on that crest nothing strays and nothing crosses, so it is at full
 * height all along, and within a crest's length of it the straying and the crossing run come in. The drawer does the
 * same sums on the GPU. */
export function sandCrest(sand: Sand, x: number, y: number, field?: SandField): number {
  const [u, v] = [x / sand.dunes.length, y / sand.dunes.length]
  const turn = 2 * Math.PI
  const second = 0.5 + 0.5 * Math.sin(turn * (SAND.cross.x * u + SAND.cross.y * v) + SAND.cross.phase)
  if (field || sand.crests.shape === 'rings') {
    const out = field ? fieldAt(field, x, y).out : Math.hypot(x, y) - sand.crests.radius
    const free = smoothstep(0, sand.dunes.length, Math.abs(out))
    const first = 0.5 + 0.5 * Math.cos((turn * (out + wanderOf(sand) * free * strayAt(u, v))) / sand.dunes.length)
    const share = SAND.cross.share * free
    return (1 - share) * first + share * second
  }
  const first = 0.5 + 0.5 * Math.sin(turn * (u + SAND.sway * Math.sin(turn * SAND.swayRate * v)))
  return (1 - SAND.cross.share) * first + SAND.cross.share * second
}

/** How high the sand is at x, y, in metres over z 0: its crests, flattened toward the edge. With a field the sand
 * near the field's line is lifted as the line is, less the further from it, and not at all a crest's length away. */
export function sandHeight(sand: Sand, x: number, y: number, field?: SandField): number {
  const fade = 1 - smoothstep(SAND.edge, 1, Math.hypot(x, y) / (sand.range / 2))
  const near = field ? fieldAt(field, x, y) : null
  const lift = near ? near.lift * (1 - smoothstep(0, sand.dunes.length, Math.abs(near.out))) : 0
  const dunes = fade * (sand.dunes.height * sandCrest(sand, x, y, field) + lift)
  const pressed = sandPressed(sand, x, y, field)
  if (!pressed) return dunes
  return dunes + (sand.dunes.height + pressed.lift + pressed.out * pressed.tilt - dunes) * pressed.share
}

/** Where a sand has a bed: how much of the sand at x, y is pressed flat (1 under what lies on it, 0 past the margin),
 * and what the bed is made from there. Null when nothing lies on the sand. */
export function sandPressed(sand: Sand, x: number, y: number, field?: SandField): { readonly share: number; readonly out: number; readonly lift: number; readonly tilt: number } | null {
  if (!sand.bed || !(field || sand.crests.shape === 'rings')) return null
  const near = field ? fieldAt(field, x, y) : { out: Math.hypot(x, y) - sand.crests.radius, lift: 0, tilt: sand.bed.tilt }
  return { ...near, share: 1 - smoothstep(sand.bed.width / 2, sand.bed.width / 2 + SAND.bed.margin, Math.abs(near.out)) }
}

/** How high to set a sand with a bed so that what lies on it rests in the bed: the z of the sand's own z 0. `low` is
 * the lowest z of the middle line of what lies on it, and `thickness` how thick that is. */
export const sandBedded = (sand: Sand, low: number, thickness: number) => low - thickness - SAND.bed.under - sand.dunes.height

/** How far over what lies on it the sand's crest may come no nearer than, in metres. */
export const SAND_CLEAR = 0.1

/** How high to set a sand so that it lies under all of `points`, the highest it can: the z of its own z 0. The points
 * are in the world, the undersides of what lies on the sand; `middle` is where the sand's middle is in x and y. */
export function sandUnder(sand: Sand, points: readonly Xyz[], middle: { x: number; y: number } = { x: 0, y: 0 }, field?: SandField): number {
  return Math.min(...points.map(p => p.z - sandHeight(sand, p.x - middle.x, p.y - middle.y, field))) - SAND_CLEAR
}

/** How far apart, in metres along it, a surface's underside is measured, and at how many places across. The sand's
 * top is rounded and a leaning underside is straight, so the two come nearest between the edges. */
export const SAND_UNDER = { every: 2, across: 11 } as const

/** The underside of a surface `width` wide and `thickness` thick, as points for `sandUnder`. */
export function undersideOf(
  surface: { readonly length: number; frameAt(s: number): { readonly at: Xyz; readonly left: Xyz; readonly up: Xyz } },
  width: number,
  thickness: number,
): Xyz[] {
  const along = Math.max(8, Math.ceil(surface.length / SAND_UNDER.every))
  const points: Xyz[] = []
  for (let i = 0; i < along; i++) {
    const f = surface.frameAt((i / along) * surface.length)
    for (let j = 0; j < SAND_UNDER.across; j++) {
      const across = (j / (SAND_UNDER.across - 1) - 0.5) * width
      points.push({
        x: f.at.x + f.left.x * across - f.up.x * thickness,
        y: f.at.y + f.left.y * across - f.up.y * thickness,
        z: f.at.z + f.left.z * across - f.up.z * thickness,
      })
    }
  }
  return points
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
  `${sand.range} m across, dunes ${sand.dunes.height} m high and ${sand.dunes.length} m apart${sand.crests.shape === 'rings' ? `, in rings round a first crest ${sand.crests.radius} m out` : ''}, grains blown ${sand.haze.height} m up, lit ${sand.light.swatch}`
