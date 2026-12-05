import type { Xyz } from './space.ts'
import { verticalFov } from './stage.ts'
import type { Along } from './surface.ts'
import { add, cross, dot, sub, times, unit, xyz } from './vector.ts'

/** The room left round what an overview frames, as a share of the canvas. */
export const MARGIN = 1.05

/** The overview's direction on an open path: north-east and down about 55°. */
const DOWN_NORTH_EAST = unit(xyz(0.3, 0.5, -0.82))

/** How far above a loop's plane its overview looks, in degrees: a three-quarter view, low enough to see a twist. */
export const LOOP_ELEVATION = 30

/** How many pixels of scrolling turn the `around` view one degree. */
export const AROUND_SCROLL = 10

/** From where to see every point (`positions`, three numbers each) from above at an angle, looking north-east and
 * down about 55°, on a canvas `aspect` wide per unit high. The points as the camera sees them fill the canvas across
 * one side, within a small margin, and are centred across the other. */
export function overview(positions: ArrayLike<number>, aspect: number): { from: Xyz; at: Xyz } {
  const forward = DOWN_NORTH_EAST
  const right = unit(cross(forward, xyz(0, 0, 1)))
  const up = cross(right, forward)
  const ty = Math.tan((verticalFov(aspect) / 2) * (Math.PI / 180)) / MARGIN
  const tx = ty * aspect
  const seen: [number, number, number][] = []
  for (let i = 0; i + 2 < positions.length; i += 3) {
    const p = xyz(positions[i], positions[i + 1], positions[i + 2])
    seen.push([dot(p, right), dot(p, up), dot(p, forward)])
  }
  if (!seen.length) return { from: times(forward, -1), at: xyz(0, 0, 0) }
  // Each point must lie within the view's sides, |x − cx| ≤ tx (z − cz) and |y − cy| ≤ ty (z − cz), in the camera's
  // right, up and forward: the nearest camera that sees them all is as far back as the tighter side needs.
  const reach = (k: number, t: number) => -(most(seen, q => q[k] - t * q[2]) + most(seen, q => -q[k] - t * q[2])) / (2 * t)
  const depth = Math.min(reach(0, tx), reach(1, ty))
  const [x, y] = [centre(seen, 0, depth), centre(seen, 1, depth)]
  const middle = (most(seen, q => q[2]) - most(seen, q => -q[2])) / 2
  const from = add(add(times(right, x), up, y), forward, depth)
  return { from, at: add(from, forward, middle - depth) }
}

/** Where along one side of the view to put a camera `depth` along forward so the points' picture is centred there. */
function centre(seen: readonly (readonly number[])[], k: number, depth: number): number {
  let [lo, hi] = [-most(seen, q => -q[k]), most(seen, q => q[k])]
  for (let i = 0; i < 40; i++) {
    const c = (lo + hi) / 2
    if (most(seen, q => (q[k] - c) / (q[2] - depth)) - most(seen, q => (c - q[k]) / (q[2] - depth)) > 0) lo = c
    else hi = c
  }
  return (lo + hi) / 2
}

/** The largest value `f` takes over the points. */
function most<Q>(seen: readonly Q[], f: (q: Q) => number): number {
  let best = -Infinity
  for (const q of seen) best = Math.max(best, f(q))
  return best
}

/** A camera that circles a vertical axis through `centre`: at turn 0 it stands toward `toward` (radians from x,
 * anticlockwise seen from above), `distance` metres out from the axis and `height` metres above `centre`, and looks at
 * the point `look` metres above `centre` on the axis. */
export interface Orbit {
  readonly centre: Xyz
  readonly toward: number
  readonly distance: number
  readonly height: number
  readonly look: number
}

/** How a surface is seen all round: a camera circling the middle of its path at one height and distance, far enough
 * that from every side its points (`positions`) fit a canvas `aspect` wide per unit high, within the overview's
 * margin, and tilted so that its first picture is centred up and down. A closed path is seen from `LOOP_ELEVATION`
 * above its plane, starting from the side where the surface stands most on its edge, so a twist faces the camera; an
 * open one from the overview's direction. */
export function orbitOf(surface: Along, positions: ArrayLike<number>, aspect: number): Orbit {
  const points: Xyz[] = []
  for (let i = 0; i + 2 < positions.length; i += 3) points.push(xyz(positions[i], positions[i + 1], positions[i + 2]))
  const frames = Array.from({ length: 720 }, (_, k) => surface.frameAt((k * surface.length) / 720))
  // Across, the middle of the path's centre line; up, the middle of the surface.
  const middle = <Q>(of: readonly Q[], f: (q: Q) => number) => (of.length ? (most(of, f) - most(of, q => -f(q))) / 2 : 0)
  const pivot = xyz(middle(frames, f => f.at.x), middle(frames, f => f.at.y), middle(points, p => p.z))
  let [toward, elevation] = [Math.atan2(-DOWN_NORTH_EAST.y, -DOWN_NORTH_EAST.x), Math.asin(-DOWN_NORTH_EAST.z)]
  if (surface.closed) {
    elevation = (LOOP_ELEVATION * Math.PI) / 180
    const edge = frames.reduce((a, b) => (Math.abs(b.up.z) < Math.abs(a.up.z) ? b : a)).at
    if (Math.hypot(edge.x - pivot.x, edge.y - pivot.y) > 1e-6) toward = Math.atan2(edge.y - pivot.y, edge.x - pivot.x)
  }
  const ty = Math.tan((verticalFov(aspect) / 2) * (Math.PI / 180)) / MARGIN
  const tx = ty * aspect
  // The points from each side in turn, from the pivot: across, up and along the line from the camera to the pivot.
  const sides = Array.from({ length: 24 }, (_, k) => {
    const angle = toward + (k * Math.PI) / 12
    const line = xyz(-Math.cos(angle) * Math.cos(elevation), -Math.sin(angle) * Math.cos(elevation), -Math.sin(elevation))
    const right = unit(cross(line, xyz(0, 0, 1)))
    const up = cross(right, line)
    return points.map(p => sub(p, pivot)).map(q => [Math.abs(dot(q, right)), dot(q, up), dot(q, line)])
  })
  // Standing `back` from the pivot along that line and looking `tilt` further down, a point is seen at
  // y = u cos tilt + w sin tilt + back sin tilt and z = w cos tilt − u sin tilt + back cos tilt, and fits when
  // x ≤ tx z and |y| ≤ ty z: the camera stands as far back as the most demanding point needs on the most demanding side.
  const backFor = (tilt: number) => {
    const [c, s] = [Math.cos(tilt), Math.sin(tilt)]
    return most(sides, seen => most(seen, ([x, u, w]) => {
      const [y, z] = [u * c + w * s, w * c - u * s]
      return Math.max((x / tx - z) / c, (y - ty * z) / (ty * c - s), (-y - ty * z) / (ty * c + s))
    }))
  }
  // How far above the middle of the first picture its points reach, less how far below.
  const offCentre = (tilt: number, back: number) => {
    const [c, s] = [Math.cos(tilt), Math.sin(tilt)]
    const seen = sides[0].map(([, u, w]) => (u * c + w * s + back * s) / (w * c - u * s + back * c))
    return most(seen, y => y) - most(seen, y => -y)
  }
  // The tilt that centres it, found by false position (the Illinois kind) between looking up and down a little.
  const off = (tilt: number) => offCentre(tilt, backFor(tilt))
  let [a, b] = [-elevation / 2, elevation / 2]
  let [fa, fb] = [off(a), off(b)]
  let tilt = 0
  for (let i = 0, side = 0; i < 12 && fa * fb < 0; i++) {
    tilt = (a * fb - b * fa) / (fb - fa)
    const f = off(tilt)
    if (Math.abs(f) < 1e-4) break
    if (f * fb < 0) [a, fa, side] = [b, fb, -1]
    else if (side === 1) fa /= 2
    else side = 1
    ;[b, fb] = [tilt, f]
  }
  const back = backFor(tilt)
  const [distance, height] = [back * Math.cos(elevation), back * Math.sin(elevation)]
  return { centre: pivot, toward, distance, height, look: height - distance * Math.tan(elevation + tilt) }
}

/** Where an orbiting camera is after `turn` whole turns anticlockwise, seen from above, and the point on the axis it
 * looks at. */
export function orbitAt(orbit: Orbit, turn: number): { from: Xyz; at: Xyz } {
  const angle = orbit.toward + turn * 2 * Math.PI
  const from = add(orbit.centre, xyz(Math.cos(angle) * orbit.distance, Math.sin(angle) * orbit.distance, orbit.height))
  return { from, at: add(orbit.centre, xyz(0, 0, orbit.look)) }
}

/** From where to see a whole surface: a closed path from its orbit's start, low enough to see a twist; an open one
 * from the overview above. */
export const overviewOf = (surface: Along, positions: ArrayLike<number>, aspect: number) =>
  surface.closed ? orbitAt(orbitOf(surface, positions, aspect), 0) : overview(positions, aspect)
