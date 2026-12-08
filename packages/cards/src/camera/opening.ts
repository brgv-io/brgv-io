import { verticalFov, type Along, type Point, type Shot as Seen, type Xyz } from '@brgv/loom'
import { controlsFor, z, type Item } from '@brgv/item'
import { shotAt, type Shot, type Stations } from './camera.ts'

/** An opening: how a world is first seen, as one camera move in four beats. **Logo:** the logo stands in space, high
 * over the land and out of its sight, and the camera pushes in on it from where the loading screen typed it. **Tilt:** the camera turns
 * down, the logo leaves by the top of the frame and the land comes in from the bottom. **Top:** the camera looks
 * straight down, and the land fills the frame, far below. **Fall:** it falls toward the land, turns to its first
 * station, pulls out behind it and settles on that station's shot. The beats run into one another: nothing stops
 * between them. */
export interface Opening {
  readonly kind: 'opening'
  readonly logo: {
    /** How many seconds the logo is held before the camera turns down. The camera pushes in all the while. */
    readonly hold: number
    /** How much of the frame's narrower side the logo is wide once the camera has pushed in. */
    readonly fill: number
  }
  /** How many seconds the camera takes to turn down, from the logo to the land straight below. */
  readonly tilt: number
  readonly top: {
    /** How many seconds the camera looks straight down before it falls. It sinks a little all the while. */
    readonly hold: number
    /** How much of the frame the land fills, seen from above, across the side it fits tightest. */
    readonly fill: number
    /** How many degrees the top view is turned from the way the camera will face at the first station. The fall
     * unwinds it, so the land turns under the camera as it comes down. At 0 the camera only tilts down and up again. */
    readonly turn: number
  }
  readonly fall: {
    /** How many seconds the fall takes, from the top view to the first station's shot. */
    readonly long: number
    /** How much of the height the camera falls straight down before it pulls out toward the station. */
    readonly dive: number
    /** How many metres behind the station's shot the camera levels out, gliding in from there. */
    readonly glide: number
    /** How far into the fall the camera has turned to look at the station: its aim goes first, then it follows. */
    readonly lock: number
  }
}

/** The beats of an opening, in order; `station` is after it, at rest on the first station's shot. */
export const OPENING_BEATS = ['logo', 'tilt', 'top', 'fall', 'station'] as const
export type OpeningBeat = (typeof OPENING_BEATS)[number]

/** Where something is on the frame: its middle, from the frame's middle, as a share of half the frame (+ right, + up,
 * so 1 is the frame's edge), and how much of the frame's width it is wide. */
export interface Framing {
  readonly x: number
  readonly y: number
  readonly wide: number
}

/** What an opening is played on: a land's surface and its outline from above, how wide its tiles are, where its
 * stations are and how the first one is framed, and the frame's shape (`aspect`, wide per unit high). `word` is where
 * the loading screen left the logo on the frame; without it the logo starts in the middle, smaller. */
export interface OpeningOn {
  readonly surface: Along
  readonly plan: readonly Point[]
  readonly width: number
  readonly stations: Stations
  readonly shot: Shot
  readonly aspect: number
  readonly word?: Framing
}

/** An opening laid out on a land, ready to play: how long it is, when each beat runs, when things happen on the land
 * (`cues`), where the logo stands in the world, and what the camera sees at any moment. */
export interface PlayedOpening {
  /** How many seconds it lasts. */
  readonly long: number
  readonly beats: readonly { readonly name: OpeningBeat; readonly from: number; readonly to: number }[]
  /** When the land comes into the frame, so its tiles can start to build (`build`); when they should all be there
   * (`built`); and when the first station's tile lights, a place to fall to (`light`). In seconds from the start. */
  readonly cues: { readonly build: number; readonly built: number; readonly light: number }
  /** The logo in the world: its middle, the way its width runs, its up, and how many metres wide it is. It faces the
   * camera of the logo beat square on. */
  readonly logo: { readonly at: Xyz; readonly right: Xyz; readonly up: Xyz; readonly wide: number }
  /** Where the camera stands for the top view, and how high that is over the land. */
  readonly top: Xyz
  readonly high: number
  /** What the camera sees `seconds` in, and which beat that is. Before the start it is the first frame; after the end
   * it is the first station's shot. */
  at(seconds: number): Seen & { readonly beat: OpeningBeat }
}

const DEGREE = Math.PI / 180
const UP: Xyz = { x: 0, y: 0, z: 1 }
const add = (a: Xyz, b: Xyz, k = 1): Xyz => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k })
const mix = (a: Xyz, b: Xyz, t: number): Xyz => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t })
const unit = (a: Xyz): Xyz => {
  const long = Math.hypot(a.x, a.y, a.z) || 1
  return { x: a.x / long, y: a.y / long, z: a.z / long }
}
const clamp = (u: number) => Math.min(1, Math.max(0, u))
/** From 0 to 1 with no speed and no push at either end (a quintic S), so a beat starts and stops without a jolt. */
const ease = (u: number) => {
  const c = clamp(u)
  return c * c * c * (10 - 15 * c + 6 * c * c)
}

/** How many metres wide the logo stands in the world. Only its share of the frame is seen, so this sets nothing but
 * how far from it the camera stands. */
const LOGO_WIDE = 40
/** With no loading screen to take the logo from, it starts this much of its full size. */
const LOGO_FROM = 0.7
/** The camera is still pushing in on the logo for this share of the tilt: the two moves overlap. */
const PUSH_ON = 0.3
/** The camera starts to sink this share of the tilt before the tilt ends, and by the time it falls it has gone this
 * share of the way down its path. */
const SINK_BEFORE = 0.4
const SINK = 0.03
/** The camera glides in to the shot from this many metres higher for each metre behind it. */
const GLIDE_SLOPE = 0.3
/** While the logo is held, the bottom of the frame looks no lower than this many degrees under the level, so the land
 * stays out of it: half the field of view, which is what a wide frame sees looking level. On a tall frame, which sees
 * further down, the logo stands that much higher in the sky and the camera looks up at it. */
const LOWEST = 25
/** The land comes into the frame this far through the tilt, and its tiles are all built this many seconds before the
 * fall. */
const LAND_SEEN = 0.35
const BUILT_BEFORE = 0.15

/** Lays an opening out on a land. The camera's whole move is worked out from the land and the first station's shot:
 * the top view stands over the middle of the land, as high as it takes for the land to fill the frame; the logo
 * stands level with it, in front; and the fall ends exactly on the station's shot, so the ride takes over from there
 * with nothing to correct. */
export function openingOn(opening: Opening, on: OpeningOn): PlayedOpening {
  const first = shotAt(on.surface, on.stations.first, on.shot)
  // The way the camera faces at the station, on the level, and the way it faces for the logo and the top view.
  const level = Math.hypot(first.at.x - first.from.x, first.at.y - first.from.y) || 1
  const ahead = Math.atan2((first.at.y - first.from.y) / level, (first.at.x - first.from.x) / level)
  const heading = (turned: number): Xyz => ({ x: Math.cos(ahead + turned), y: Math.sin(ahead + turned), z: 0 })
  const turn = opening.top.turn * DEGREE
  const front = heading(turn)
  const right: Xyz = { x: front.y, y: -front.x, z: 0 }

  // The land seen from above with `front` up the frame: how far it reaches each way, its tiles' width included.
  const ty = Math.tan((verticalFov(on.aspect) / 2) * DEGREE)
  const tx = ty * on.aspect
  let [left, most, low, top] = [Infinity, -Infinity, Infinity, -Infinity]
  for (const p of on.plan) {
    const [across, along] = [p.x * right.x + p.y * right.y, p.x * front.x + p.y * front.y]
    ;[left, most, low, top] = [Math.min(left, across), Math.max(most, across), Math.min(low, along), Math.max(top, along)]
  }
  const half = { across: (most - left) / 2 + on.width / 2, along: (top - low) / 2 + on.width / 2 }
  const middle = { across: (left + most) / 2, along: (low + top) / 2 }
  // The land's height: the middle of its path's.
  const samples = Math.max(8, Math.round(on.surface.length / 5))
  let ground = 0
  for (let i = 0; i < samples; i++) ground += on.surface.frameAt((i / samples) * on.surface.length).at.z / samples
  const high = Math.max(half.across / tx, half.along / ty) / Math.max(0.05, opening.top.fill)
  const under: Xyz = { x: right.x * middle.across + front.x * middle.along, y: right.y * middle.across + front.y * middle.along, z: ground }
  const above = add(under, UP, high)

  /** The camera's sight and the frame's up with the camera pitched `pitch` radians over the level, facing `front`. */
  const pitched = (pitch: number) => {
    const [c, s] = [Math.cos(pitch), Math.sin(pitch)]
    return { sight: add({ x: front.x * c, y: front.y * c, z: 0 }, UP, s), up: add({ x: -front.x * s, y: -front.y * s, z: 0 }, UP, c) }
  }
  // The logo: in front of the top view, as far as makes it fill its share of the frame; level with it on a wide
  // frame, higher on a tall one, and facing the camera square on either way.
  const raised = Math.max(0, Math.atan(ty) - LOWEST * DEGREE)
  const held = pitched(raised)
  const full = opening.logo.fill * Math.min(1, 1 / on.aspect)
  const far = (wide: number) => LOGO_WIDE / (2 * tx * Math.max(1e-3, wide))
  const logoAt = add(above, held.sight, far(full))
  const from = on.word ?? { x: 0, y: 0, wide: full * LOGO_FROM }
  /** Where the camera stands to see the logo framed so: back along its sight, and off to the side and up or down. */
  const framed = (f: Framing): Xyz => {
    const d = far(f.wide)
    return add(add(add(logoAt, held.sight, -d), right, -f.x * d * tx), held.up, -f.y * d * ty)
  }

  const [t1, t2] = [opening.logo.hold, opening.logo.hold + opening.tilt]
  const t3 = t2 + opening.top.hold
  const t4 = t3 + opening.fall.long
  const pushed = t1 + PUSH_ON * opening.tilt
  const sinks = t2 - SINK_BEFORE * opening.tilt
  // The sink speeds up evenly; the fall sets out at the speed the sink has reached, in shares of the path a second.
  const speed = (2 * SINK) / Math.max(1e-3, t3 - sinks)

  // The fall's path: straight down from the top view, then out to behind the shot, gliding in to it.
  const drop = above.z - first.from.z
  const glide = Math.max(0, opening.fall.glide)
  const into = heading(0)
  const b = [above, add(above, UP, -drop * clamp(opening.fall.dive)), add(add(first.from, into, -glide), UP, glide * GLIDE_SLOPE), first.from] as const
  const falls = (t: number): Xyz => {
    const [a, c] = [1 - t, t]
    const w = [a * a * a, 3 * a * a * c, 3 * a * c * c, c * c * c]
    return { x: b[0].x * w[0]! + b[1].x * w[1]! + b[2].x * w[2]! + b[3].x * w[3]!, y: b[0].y * w[0]! + b[1].y * w[1]! + b[2].y * w[2]! + b[3].y * w[3]!, z: b[0].z * w[0]! + b[1].z * w[1]! + b[2].z * w[2]! + b[3].z * w[3]! }
  }
  /** How far down its path the camera is at `seconds`: 0 until it sinks, 1 at the shot. */
  const fallen = (seconds: number) => {
    if (seconds <= sinks) return 0
    if (seconds <= t3) return SINK * ((seconds - sinks) / (t3 - sinks)) ** 2
    const u = clamp((seconds - t3) / opening.fall.long)
    const [u3, u4, u5] = [u ** 3, u ** 4, u ** 5]
    // A quintic from (the sink's end, its speed, no push) to (the shot, still, no push).
    return SINK * (1 - 10 * u3 + 15 * u4 - 6 * u5) + speed * opening.fall.long * (u - 6 * u3 + 8 * u4 - 3 * u5) + (10 * u3 - 15 * u4 + 6 * u5)
  }

  const beats = [
    { name: 'logo', from: 0, to: t1 },
    { name: 'tilt', from: t1, to: t2 },
    { name: 'top', from: t2, to: t3 },
    { name: 'fall', from: t3, to: t4 },
  ] as const
  return {
    long: t4,
    beats,
    cues: { build: t1 + LAND_SEEN * opening.tilt, built: Math.max(t1 + LAND_SEEN * opening.tilt, t3 - BUILT_BEFORE), light: t2 + opening.top.hold / 2 },
    logo: { at: logoAt, right, up: held.up, wide: LOGO_WIDE },
    top: above,
    high,
    at(seconds) {
      const t = Math.max(0, seconds)
      if (t >= t4) return { ...first, beat: 'station' }
      // The push in on the logo: across the frame evenly, and nearer by the same share each moment.
      const e = ease(t / pushed)
      const f = { x: from.x * (1 - e), y: from.y * (1 - e), wide: from.wide * (full / from.wide) ** e }
      const stands = add(falls(fallen(t)), add(framed(f), above, -1))
      if (t < t2) {
        // Turning down: the sight swings from the logo to straight down, and what is up the frame from the sky to `front`.
        const turned = pitched(raised - (raised + Math.PI / 2) * ease((t - t1) / opening.tilt))
        return { from: stands, at: add(stands, turned.sight, high), up: unit(turned.up), beat: t < t1 ? 'logo' : 'tilt' }
      }
      // Looking down, then falling: the aim goes from the land under the camera to the station, the frame's up from
      // `front` to the sky, and the land unwinds its turn.
      const u = clamp((t - t3) / opening.fall.long)
      const w = ease(u)
      const faces = heading(turn * (1 - w))
      return {
        from: stands,
        at: mix({ ...under, x: stands.x, y: stands.y }, first.at, ease(u / Math.max(0.05, opening.fall.lock))),
        up: unit(add({ x: faces.x * (1 - w), y: faces.y * (1 - w), z: 0 }, UP, w)),
        beat: t < t3 ? 'top' : 'fall',
      }
    },
  }
}

const opening = (values: Omit<Opening, 'kind'>): Opening => ({ kind: 'opening', ...values })

/** The saved openings, by name. `home` opens the home terrain: about eight seconds from the logo to the first
 * station. Every number is provisional. */
export const OPENINGS = {
  home: opening({
    logo: { hold: 1.8, fill: 0.62 },
    tilt: 1.8,
    top: { hold: 0.8, fill: 0.84, turn: 60 },
    fall: { long: 3.4, dive: 0.55, glide: 70, lock: 0.55 },
  }),
} satisfies Record<string, Opening>

export type OpeningName = keyof typeof OPENINGS

const grouped = (group: string, title: string, description: string) => ({ title, description, group })

const openingControls = (data: Opening) => controlsFor(data, {
  'logo.hold': z.number().min(0.4).max(6).multipleOf(0.1).meta(grouped('Logo', 'Hold (s)', 'How long the logo is held in space before the camera turns down. The camera pushes in on it all the while.')),
  'logo.fill': z.number().min(0.2).max(0.95).multipleOf(0.01).meta(grouped('Logo', 'Fill', 'How much of the frame’s narrower side the logo is wide once the camera has pushed in.')),
  tilt: z.number().min(0.4).max(6).multipleOf(0.1).meta(grouped('Tilt', 'Tilt (s)', 'How long the camera takes to turn down: the logo leaves by the top of the frame, and the land comes in from the bottom.')),
  'top.hold': z.number().min(0).max(4).multipleOf(0.1).meta(grouped('Top', 'Hold (s)', 'How long the camera looks straight down at the land before it falls. It sinks a little all the while.')),
  'top.fill': z.number().min(0.3).max(1.2).multipleOf(0.01).meta(grouped('Top', 'Fill', 'How much of the frame the land fills from above. Over 1 its edge is past the frame’s.')),
  'top.turn': z.number().min(-180).max(180).multipleOf(5).meta(grouped('Top', 'Turn (°)', 'How far the top view is turned from the way the camera faces at the first station. The fall unwinds it, so the land turns under the camera as it comes down.')),
  'fall.long': z.number().min(0.8).max(8).multipleOf(0.1).meta(grouped('Fall', 'Fall (s)', 'How long the fall takes, from the top view to the first station’s shot. It gathers speed, then eases in.')),
  'fall.dive': z.number().min(0).max(1).multipleOf(0.05).meta(grouped('Fall', 'Dive', 'How much of the height the camera falls straight down before it pulls out toward the station.')),
  'fall.glide': z.number().min(0).max(160).multipleOf(5).meta(grouped('Fall', 'Glide (m)', 'How far behind the station’s shot the camera levels out, gliding in from there.')),
  'fall.lock': z.number().min(0.1).max(1).multipleOf(0.05).meta(grouped('Fall', 'Lock', 'How far into the fall the camera has turned to look at the station. Its aim goes first, then it follows.')),
})

export const openingItem = (id: string, name: string, says: string, data: Opening): Item<Opening> =>
  ({ id: `opening/${id}`, name, kind: 'card', group: 'Openings', says, data, controls: openingControls(data) })

export const openingItems = [
  openingItem('home', 'Home opening', 'How the home terrain is first seen: the logo in space, the camera turning down to the land far below, then falling to the first station.', OPENINGS.home),
]
