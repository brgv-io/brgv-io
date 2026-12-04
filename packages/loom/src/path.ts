import type { Xyz } from './space.ts'
import { add, cross, dot, size, times, unit, xyz } from './vector.ts'

/** Where a point on a path is, and which way forward, left and up point there. The three directions are unit
 * vectors at right angles, forward × left = up. */
export interface Frame {
  readonly at: Xyz
  readonly forward: Xyz
  readonly left: Xyz
  readonly up: Xyz
}

/** A rate per metre along a path, at distance `s`. */
export type Rate = (s: number) => number

/** A path by how it bends along its length. Each rate is in radians per metre: `turn` bends it left (+) or right
 * (−), `climb` bends it up (+) or down (−), `twist` rolls its left side up (+) or down (−) about forward. */
export interface Bends {
  readonly length: number
  readonly closed: boolean
  readonly turn?: Rate
  readonly climb?: Rate
  readonly twist?: Rate
  /** Where the path starts and which way it faces; by default at 0, 0, 0 facing x, left along y, up along z. */
  readonly start?: Frame
}

/** A smooth centre line. On a closed path `s` wraps round; on an open one it stops at the ends. */
export interface Path {
  readonly length: number
  readonly closed: boolean
  frameAt(s: number): Frame
  turnAt(s: number): number
  climbAt(s: number): number
  twistAt(s: number): number
  /** The frame reached at the very end, before a closed path wraps to its start. A closed path closes when this is
   * its start, facing the same way, with left and up either as they were or both swapped (a twisted loop). */
  readonly end: Frame
}

/** The longest step the frame is carried along in, in metres. */
export const STEP = 0.25

export const FLAT: Frame = { at: xyz(0, 0, 0), forward: xyz(1, 0, 0), left: xyz(0, 1, 0), up: xyz(0, 0, 1) }

const none: Rate = () => 0

/** Rotates `v` about the unit `axis` by `turn` radians. */
function rotate(v: Xyz, axis: Xyz, turn: number): Xyz {
  const [c, s] = [Math.cos(turn), Math.sin(turn)]
  return add(add(times(v, c), cross(axis, v), s), axis, dot(axis, v) * (1 - c))
}

/** The frame `t` metres on, turning at the angular velocity `spin` (radians per metre, fixed in space for the
 * step). The position is the exact integral of the turning forward direction. */
function carry(frame: Frame, spin: Xyz, t: number): Frame {
  const w = size(spin)
  if (w * t < 1e-12) return { ...frame, at: add(frame.at, frame.forward, t) }
  const axis = times(spin, 1 / w)
  const turn = w * t
  const small = turn < 1e-3
  const a = small ? t - (w * w * t ** 3) / 6 : Math.sin(turn) / w
  const b = small ? (w * t * t) / 2 - (w ** 3 * t ** 4) / 24 : (1 - Math.cos(turn)) / w
  const c = t - a
  const f = frame.forward
  const at = add(add(add(frame.at, f, a), cross(axis, f), b), axis, dot(axis, f) * c)
  return upright({ at, forward: rotate(f, axis, turn), left: rotate(frame.left, axis, turn), up: frame.up })
}

/** Makes forward, left and up unit vectors at right angles again, keeping forward's direction. */
function upright(frame: Frame): Frame {
  const forward = unit(frame.forward)
  const up = unit(cross(forward, frame.left))
  return { at: frame.at, forward, left: cross(up, forward), up }
}

/** The angular velocity of the frame for these rates, in space. */
const spinOf = (frame: Frame, turn: number, climb: number, twist: number): Xyz =>
  add(add(times(frame.forward, twist), frame.left, -climb), frame.up, turn)

/** Builds a path from how it bends: the frame is carried along in steps of at most `STEP` metres and kept as a
 * table, and `frameAt` carries it on from the sample before `s`. */
export function path(bends: Bends): Path {
  const { length, closed } = bends
  const [turn, climb, twist] = [bends.turn ?? none, bends.climb ?? none, bends.twist ?? none]
  const steps = Math.max(1, Math.ceil(Math.max(length, 0) / STEP))
  const h = Math.max(length, 0) / steps
  const frames: Frame[] = [upright(bends.start ?? FLAT)]
  const spins: Xyz[] = []
  for (let i = 0; i < steps; i++) {
    const mid = (i + 0.5) * h
    const spin = spinOf(frames[i], turn(mid), climb(mid), twist(mid))
    spins.push(spin)
    frames.push(carry(frames[i], spin, h))
  }
  const along = (s: number) => {
    if (!(length > 0)) return 0
    if (closed) return ((s % length) + length) % length
    return Math.min(Math.max(s, 0), length)
  }
  return {
    length,
    closed,
    end: frames[steps],
    frameAt(s) {
      const at = along(s)
      if (h === 0) return frames[0]
      const i = Math.min(steps - 1, Math.floor(at / h))
      return carry(frames[i], spins[i], at - i * h)
    },
    turnAt: s => turn(along(s)),
    climbAt: s => climb(along(s)),
    twistAt: s => twist(along(s)),
  }
}

/** Whether a closed path's end comes back with left and up swapped: a twisted loop such as a Möbius strip. */
export const swapsAtEnd = (p: Path) => p.closed && dot(p.end.left, p.frameAt(0).left) < 0

/** A place in a path's own terms: `s` metres along path `path`, `across` metres from its centre line (+ to the
 * left), `above` metres up from it. */
export interface Address {
  readonly path: string
  readonly s: number
  readonly across: number
  readonly above?: number
}

/** Where an address is, and which way forward, left and up point there. Given a surface's frames (`surfaceAlong`),
 * it follows the surface's bank; given a path, it is on the path's own frame. */
export function placeAt(on: Pick<Path, 'frameAt'>, address: Address): Frame {
  const frame = on.frameAt(address.s)
  return { ...frame, at: add(add(frame.at, frame.left, address.across), frame.up, address.above ?? 0) }
}
