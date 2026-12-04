import type { Frame } from './path.ts'
import type { Xyz } from './space.ts'
import { leaned, type Along } from './surface.ts'
import { windowed } from './smooth.ts'
import { add } from './vector.ts'

/** How the camera rides a surface: `behind` metres back along it and `height` metres above its path, looking at the
 * surface `ahead` metres forward, its up leaning with the surface by `lean` (0 stays upright, 1 leans fully with the
 * bank it sees). It glides to where it is sent over about `glide` seconds. */
export interface Ride {
  readonly behind: number
  readonly height: number
  readonly ahead: number
  readonly lean: number
  readonly glide: number
}

/** Provisional, until Bhargav tunes them. */
export const RIDE: Ride = { behind: 30, height: 12, ahead: 40, lean: 0.6, glide: 0.2 }

/** Where the camera is, the point it looks at, and its up. */
export interface Shot {
  readonly from: Xyz
  readonly at: Xyz
  readonly up: Xyz
}

/** Within this many metres of where it is sent, the camera has arrived. */
export const SETTLE = 0.01

/** The surface's frame at `s`, carrying straight on past the ends of an open path. */
function reach(surface: Along, s: number): Frame {
  if (surface.closed) return surface.frameAt(s)
  const end = Math.min(Math.max(s, 0), surface.length)
  const frame = surface.frameAt(end)
  return { ...frame, at: add(frame.at, frame.forward, s - end) }
}

/** How far the camera leans at `s`: the bank averaged over the stretch it sees, from `behind` back to `ahead`
 * forward, through a raised-cosine window, times `lean`. So it rolls smoothly, and never with one point's bank. */
export const cameraLean = (surface: Along, s: number, ride: Ride) => ride.lean * windowed(surface.bankAt, s - ride.behind, s + ride.ahead)

/** The camera for a rider at distance `s` along a surface. It sits `height` above the path itself, not the leaning
 * surface, so a changing lean never swings it sideways; only its up leans. A twist it follows fully: it stays upright
 * on the face it rides, over the top and round onto what was the underside. On an open path `s` stops at the ends;
 * on a closed one it wraps, after two laps on a surface that swaps its faces in one. */
export function rideAt(surface: Along, s: number, ride: Ride): Shot {
  const here = surface.closed ? s : Math.min(Math.max(s, 0), surface.length)
  const back = reach(surface, here - ride.behind)
  const level = leaned(back, -surface.bankAt(here - ride.behind))
  return { from: add(back.at, level.up, ride.height), at: reach(surface, here + ride.ahead).at, up: leaned(level, cameraLean(surface, here, ride)).up }
}

/** How far a rider goes before it is back where it began, on the face it began on: one lap, or two on a surface that
 * swaps its faces in one, such as a Möbius strip. */
export const rideLength = (surface: Along) => surface.length * (surface.swaps ? 2 : 1)

/** Where the camera is `dt` seconds on, gliding from `from` toward `to`: it covers about 95% of the way in `glide`
 * seconds and lands on `to` once within `SETTLE`. With reduced motion, or no glide, it is at `to` at once. */
export function glideTo(from: number, to: number, dt: number, glide: number, reduced: boolean): number {
  if (reduced || !(glide > 0)) return to
  const next = to + (from - to) * Math.exp((-3 * Math.max(dt, 0)) / glide)
  return Math.abs(to - next) < SETTLE ? to : next
}
