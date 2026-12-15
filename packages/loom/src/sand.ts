import type { Xyz } from './space.ts'

/** How a sand's crests run: in rows, side by side, or in rings round its middle. */
export const SAND_CRESTS = ['rows', 'rings'] as const

/** How a sand is drawn: as grains, points of light on black, under a haze of them; as a texture, a surface shaded all
 * over and rippled by the wind, which leaves the haze only the glow over the crests to draw; or smooth, the same
 * texture with that glow drawn on the sand itself and no haze over it, which is the least to draw by far. */
export const SAND_SURFACES = ['grains', 'texture', 'smooth'] as const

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
  /** A textured sand shows its own shape, so its haze is only the glow over the crests: this many shells are enough.
   * Every shell is drawn over the whole sand and adds to what is behind it, so shells are what the sand costs most:
   * with 12 the glow has no steps where a crest is seen edge on, at twice the drawing. A smooth sand draws none: its
   * glow is what this many shells would add up to, worked out on the sand itself. */
  glowShells: 6,
  /** How many cells a side a glow's sheet has: a whole share of `cells`. The sand's own, because a coarser sheet cuts
   * straight across what the finer one bends round, by more than the centimetres the lowest shells are lifted: at 128
   * the glow sinks into the crests and floats off the sand beside a bed. */
  glowCells: 256,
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
const strayAt = (u: number, v: number) => {
  let sum = 0
  for (const w of SAND.stray) sum += w.share * Math.sin(2 * Math.PI * (w.x * u + w.y * v) + w.phase)
  return sum
}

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

/** What a place takes from the sand's first crest: how far from the crest's line it is, in metres, how high the line
 * is at its nearest place, and how much what lies on the line leans there. */
type Near = { out: number; lift: number; tilt: number }

/** `fieldAt`, written into `into`: the sheet's form asks at every corner, and makes nothing to ask with. */
function fieldInto(field: SandField, x: number, y: number, into: Near): Near {
  const { cells, span, data, tilt } = field
  const i = Math.min(cells - 1, Math.max(0, (x / span + 0.5) * cells - 0.5))
  const j = Math.min(cells - 1, Math.max(0, (y / span + 0.5) * cells - 0.5))
  const i0 = Math.min(cells - 2, Math.floor(i))
  const j0 = Math.min(cells - 2, Math.floor(j))
  const tx = i - i0
  const ty = j - j0
  const a = j0 * cells + i0
  const b = a + 1
  const c = a + cells
  const d = c + 1
  into.out = (data[2 * a]! * (1 - tx) + data[2 * b]! * tx) * (1 - ty) + (data[2 * c]! * (1 - tx) + data[2 * d]! * tx) * ty
  into.lift = (data[2 * a + 1]! * (1 - tx) + data[2 * b + 1]! * tx) * (1 - ty) + (data[2 * c + 1]! * (1 - tx) + data[2 * d + 1]! * tx) * ty
  into.tilt = tilt ? (tilt[a]! * (1 - tx) + tilt[b]! * tx) * (1 - ty) + (tilt[c]! * (1 - tx) + tilt[d]! * tx) * ty : 0
  return into
}

/** A field's two numbers at x, y, blended between the four cells round it; past the field, the edge's. */
export function fieldAt(field: SandField, x: number, y: number): { readonly out: number; readonly lift: number; readonly tilt: number } {
  return fieldInto(field, x, y, { out: 0, lift: 0, tilt: 0 })
}

/** What x, y takes from the first crest: a field's line, or a ring `crests.radius` out. Null where the crests run in
 * rows, which have no first crest. */
function nearInto(sand: Sand, x: number, y: number, field: SandField | undefined, into: Near): Near | null {
  if (field) return fieldInto(field, x, y, into)
  if (sand.crests.shape !== 'rings') return null
  into.out = Math.hypot(x, y) - sand.crests.radius
  into.lift = 0
  into.tilt = sand.bed?.tilt ?? 0
  return into
}

/** How far up between trough (0) and crest (1) the sand is at x, y, before the edge flattens it: two runs of crests
 * that cross. In rows the first run sways. In rings the first run goes round the middle, one crest `crests.radius`
 * out, or along a field's line when one is given; on that crest nothing strays and nothing crosses, so it is at full
 * height all along, and within a crest's length of it the straying and the crossing run come in. The drawer has these
 * sums done once for every corner of its sheet (`sandForm`). */
export function sandCrest(sand: Sand, x: number, y: number, field?: SandField): number {
  return crestFrom(sand, x, y, nearInto(sand, x, y, field, { out: 0, lift: 0, tilt: 0 }))
}

function crestFrom(sand: Sand, x: number, y: number, near: Near | null): number {
  const u = x / sand.dunes.length
  const v = y / sand.dunes.length
  const turn = 2 * Math.PI
  const second = 0.5 + 0.5 * Math.sin(turn * (SAND.cross.x * u + SAND.cross.y * v) + SAND.cross.phase)
  if (near) {
    const free = smoothstep(0, sand.dunes.length, Math.abs(near.out))
    // On the first crest nothing strays, so there is nothing to work out there.
    const strays = free > 0 ? wanderOf(sand) * free * strayAt(u, v) : 0
    const first = 0.5 + 0.5 * Math.cos((turn * (near.out + strays)) / sand.dunes.length)
    const share = SAND.cross.share * free
    return (1 - share) * first + share * second
  }
  const first = 0.5 + 0.5 * Math.sin(turn * (u + SAND.sway * Math.sin(turn * SAND.swayRate * v)))
  return (1 - SAND.cross.share) * first + SAND.cross.share * second
}

/** How high the sand is at x, y, in metres over z 0: its crests, flattened toward the edge. With a field the sand
 * near the field's line is lifted as the line is, less the further from it, and not at all a crest's length away. */
export function sandHeight(sand: Sand, x: number, y: number, field?: SandField): number {
  const near = nearInto(sand, x, y, field, { out: 0, lift: 0, tilt: 0 })
  return heightFrom(sand, x, y, near, crestFrom(sand, x, y, near))
}

/** `sandHeight` from what the place takes from the first crest and how far up from trough to crest it is. */
function heightFrom(sand: Sand, x: number, y: number, near: Near | null, crest: number): number {
  const fade = 1 - smoothstep(SAND.edge, 1, Math.hypot(x, y) / (sand.range / 2))
  const lift = near ? near.lift * (1 - smoothstep(0, sand.dunes.length, Math.abs(near.out))) : 0
  const dunes = fade * (sand.dunes.height * crest + lift)
  if (!sand.bed || !near) return dunes
  return dunes + (sand.dunes.height + near.lift + near.out * near.tilt - dunes) * pressedShare(sand.bed.width, SAND.bed.margin, near)
}

/** How much of the sand is pressed flat `near` what lies on it, `width` wide: all of it under that, none `margin`
 * metres past its edges. */
const pressedShare = (width: number, margin: number, near: Near) => 1 - smoothstep(width / 2, width / 2 + margin, Math.abs(near.out))

/** Where a sand has a bed: how much of the sand at x, y is pressed flat (1 under what lies on it, 0 past the margin),
 * and what the bed is made from there. Null when nothing lies on the sand. */
export function sandPressed(sand: Sand, x: number, y: number, field?: SandField): { readonly share: number; readonly out: number; readonly lift: number; readonly tilt: number } | null {
  if (!sand.bed) return null
  const near = nearInto(sand, x, y, field, { out: 0, lift: 0, tilt: 0 })
  return near && { ...near, share: pressedShare(sand.bed.width, SAND.bed.margin, near) }
}

/** How far to either side of a place the sand's slope is measured beside a bed, in metres. */
const SLOPE = 0.5

/** A sand's form at every corner of its sheet of `cells` cells a side, four numbers a corner, row by row from low y:
 * how high the sand is (`sandHeight`); how far up from trough to crest it is (`sandCrest`); and how much it rises for
 * each metre along x and along y. The dunes are tens of metres long, so their slope is measured between the
 * corners either side; a bed's edge is a few metres wide, so on a bed and beside it the slope is measured `SLOPE`
 * metres either side of the corner itself. The drawer hands these to the GPU once, and again only when the sand's
 * shape changes, so no frame works out a dune. Give `into` to write over numbers made before. */
export function sandForm(sand: Sand, field?: SandField, cells: number = SAND.cells, into: Float32Array = new Float32Array(4 * (cells + 1) ** 2)): Float32Array {
  const near: Near = { out: 0, lift: 0, tilt: 0 }
  const side = cells + 1
  const cell = sand.range / cells
  const high = (x: number, y: number) => {
    const here = nearInto(sand, x, y, field, near)
    return heightFrom(sand, x, y, here, crestFrom(sand, x, y, here))
  }
  for (let j = 0, k = 0; j < side; j++) {
    const y = (j / cells - 0.5) * sand.range
    for (let i = 0; i < side; i++, k += 4) {
      const x = (i / cells - 0.5) * sand.range
      const here = nearInto(sand, x, y, field, near)
      const crest = crestFrom(sand, x, y, here)
      into[k] = heightFrom(sand, x, y, here, crest)
      into[k + 1] = crest
      // Kept for the slopes below: how far this corner is from what lies on the sand.
      into[k + 2] = sand.bed && here ? Math.abs(here.out) : Infinity
    }
  }
  const beside = sand.bed ? sand.bed.width / 2 + SAND.bed.margin + 2 * cell : 0
  for (let j = 0, k = 0; j < side; j++) {
    const y = (j / cells - 0.5) * sand.range
    const [down, up] = [j > 0 ? 4 * side : 0, j < cells ? 4 * side : 0]
    for (let i = 0; i < side; i++, k += 4) {
      if (into[k + 2]! <= beside) {
        const x = (i / cells - 0.5) * sand.range
        into[k + 2] = (high(x + SLOPE, y) - high(x - SLOPE, y)) / (2 * SLOPE)
        into[k + 3] = (high(x, y + SLOPE) - high(x, y - SLOPE)) / (2 * SLOPE)
        continue
      }
      const [left, right] = [i > 0 ? 4 : 0, i < cells ? 4 : 0]
      into[k + 2] = (into[k + right]! - into[k - left]!) / (((left + right) / 4) * cell)
      into[k + 3] = (into[k + up]! - into[k - down]!) / (((down + up) / (4 * side)) * cell)
    }
  }
  return into
}

/** How far past the edge of what lies on a sand a place is said to be at most, in metres, and where nothing lies. */
export const SAND_BESIDE_MOST = 100

/** How far each corner of a sand's sheet is past the edge of what lies on it, in metres, a number a corner, row by row
 * from low y: under it, below 0; where nothing lies on the sand, and further off than that, `SAND_BESIDE_MOST`. For
 * `SAND.bed.shade` metres past the edge the sand gives off no grains and is not lit. A distance blends truly between
 * corners, where a shadow's edge, narrower than a cell, would come out in steps: so the drawer is handed this, and
 * works the shadow out at every pixel. Give `into` to write over numbers made before. */
export function sandBeside(sand: Sand, field?: SandField, cells: number = SAND.cells, into: Float32Array = new Float32Array((cells + 1) ** 2)): Float32Array {
  const near: Near = { out: 0, lift: 0, tilt: 0 }
  const side = cells + 1
  for (let j = 0, k = 0; j < side; j++) {
    const y = (j / cells - 0.5) * sand.range
    for (let i = 0; i < side; i++, k++) {
      const here = sand.bed ? nearInto(sand, (i / cells - 0.5) * sand.range, y, field, near) : null
      into[k] = here && sand.bed ? Math.min(SAND_BESIDE_MOST, Math.abs(here.out) - sand.bed.width / 2) : SAND_BESIDE_MOST
    }
  }
  return into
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
