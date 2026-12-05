import type { Ride } from '@brgv/loom'
import { RULES } from './rules.ts'

const DEGREE = Math.PI / 180

/** A tile's width, in metres: a lane's width, and the step every run's length is made in. */
export const TILE = RULES.grid.values.tile.value

/** The most a bend may change, in radians per metre per metre. */
export const MAX_BEND_CHANGE_RULE = RULES.bends.values.change.value * DEGREE

/** The shortest window a change of bend is eased over, in metres. */
export const SHORTEST_EASE = RULES.bends.values.shortest.value

/** The most a surface leans, in radians. */
export const MAX_LEAN_RULE = RULES.lean.values.most.value * DEGREE

/** How much wider the lean's window is than the bend's. */
export const LEAN_LEAD = RULES.leanLeads.values.lead.value

/** The most the surface's roll (its lean and its twist) may change, in radians per metre. */
export const MAX_LEAN_CHANGE_RULE = RULES.smoothness.values.lean.value * DEGREE

/** tan(lean) = LEAN_K × bend rate, in metres: the radius that leans 45°. */
export const LEAN_K = RULES.lean.values.radius.value * Math.tan(RULES.lean.values.leans.value * DEGREE)

/** How wide a path of `lanes` lanes is, in metres. */
export const widthOf = (lanes: number) => lanes * TILE

/** The least radius a path `width` metres wide may bend at, in metres. */
export const tightestFor = (width: number) => RULES.tightest.values.radius.value * width

/** The window a change of bend rate of `change` radians per metre is eased over, in metres: the narrowest whose
 * steepest change, 2 × change / window, is within `MAX_BEND_CHANGE_RULE`, and no less than `SHORTEST_EASE`. No change
 * needs no window. */
export const easeFor = (change: number) => (change ? Math.max((2 * Math.abs(change)) / MAX_BEND_CHANGE_RULE, SHORTEST_EASE) : 0)

/** The bend rate, in radians per metre, at which the lean reaches `MAX_LEAN_RULE`; a tighter bend leans no further. */
export const LEAN_FULL = Math.tan(MAX_LEAN_RULE) / LEAN_K

/** How far a path bending at `rate` radians per metre leans, in radians, into the turn: + lowers the left side on a
 * left turn. tan(lean) = LEAN_K × rate, up to `MAX_LEAN_RULE`. */
export const leanFor = (rate: number) => Math.sign(rate) * Math.min(Math.atan(LEAN_K * Math.abs(rate)), MAX_LEAN_RULE)

/** How the camera rides a path, and how many pixels of scrolling carry it a metre. */
export type RideSettings = Ride & { readonly scroll: number }

/** The one camera, sized from the path's width in metres. */
export function cameraFor(width: number): RideSettings {
  const { behind, height, ahead, lean, glide, scroll } = RULES.camera.values
  return { behind: behind.value * width, height: height.value * width, ahead: ahead.value * width, lean: lean.value, glide: glide.value, scroll: scroll.value }
}

/** The fewest tiles round a sphere's equator. */
export const SMALLEST_SPHERE = RULES.smallestSphere.values.around.value

/** The one camera for a sphere of `radius` metres: that of the widest path that may bend as tightly as the sphere
 * does, up to the sphere rule's lanes. So a big sphere is ridden like a three-lane path, and a small one is seen the
 * same way whatever its size. */
export const sphereCameraFor = (radius: number): RideSettings =>
  cameraFor(Math.min(widthOf(RULES.sphereRide.values.lanes.value), radius / RULES.tightest.values.radius.value))
