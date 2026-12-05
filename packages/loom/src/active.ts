/** Where a platform asks the eye to go: one active tile, and the tiles within `range` of it, counted along the path
 * (all lanes of a segment alike). Every tile in the range takes the active swatch's look; each rises by its
 * intensity, 1 on the active tile and less the further it lies, so the range reads as a hill with the active tile on
 * top. */
export interface Active {
  /** The active tile's segment, from 0. On a closed path it wraps round. */
  readonly tile: number
  /** How many tiles either side of the active one are in the range: 0 is the active tile alone. */
  readonly range: number
  /** How high the active tile rises, in metres; the others rise by their intensity times this. */
  readonly height: number
  /** The look of the tiles in the range: a tile swatch's role name. */
  readonly swatch: string
  /** How much the active tile's border glows, from 0 to 1; the others in the range glow by their intensity times
   * this. None when not said. */
  readonly glow?: number
}

/** The rules of the active state.
 *
 * - Intensity falls off as a raised cosine of the distance in tiles, reaching 0 one tile past the range, so the last
 *   tile in the range still rises a little and the slope has no step: range 2 gives 1, 0.75, 0.25.
 * - A tile's height is its intensity times the active tile's height, and its border glows by its intensity times
 *   the active glow, in the active swatch's glow colour (`lookOf`): one intensity drives both.
 * - Every tile in the range takes the active colour in full; only the height varies.
 * - When the active tile or the range changes, each tile eases to its new height and colour over about `settle`
 *   seconds (to within 5%), so the hill moves rather than jumps; under reduced motion it jumps.
 * - The active state shows only as the viewer comes to it: its presence is 1 with the viewer's focus on the active
 *   tile's middle and falls smoothly to 0 `reach` metres away along the path, where every tile is back at rest, its
 *   own colour and height. Riding toward it, the range rises and takes its colour; riding away, it settles back.
 *   Half the spacing of swatch's home stations, so one station's hill is gone before the next one's rises. */
export const ACTIVE = {
  settle: 0.45,
  reach: 25,
  /** The most a viewer may raise the active tile, in metres; the tiles' bounds allow for it. */
  highest: 4,
} as const

/** How far apart two tiles are along the path, in tiles: on a closed path of `count` tiles, the shorter way round. */
export function tilesApart(a: number, b: number, count: number, closed: boolean): number {
  const d = Math.abs(a - b)
  return closed ? Math.min(d % count, count - (d % count)) : d
}

/** A tile's intensity `apart` tiles from the active one, with this range: 1 on it, falling to 0 one past the range. */
export function intensity(apart: number, range: number): number {
  if (apart > range) return 0
  return (1 + Math.cos((Math.PI * apart) / (range + 1))) / 2
}

/** Each segment's intensity and whether it is in the range, for `count` segments; all 0 with nothing active. */
export function activeTargets(count: number, closed: boolean, active: Active | null): { readonly lift: Float32Array; readonly chosen: Float32Array } {
  const lift = new Float32Array(count)
  const chosen = new Float32Array(count)
  if (!active || count === 0) return { lift, chosen }
  const tile = closed ? ((Math.round(active.tile) % count) + count) % count : Math.round(active.tile)
  for (let k = 0; k < count; k++) {
    const apart = tilesApart(k, tile, count, closed)
    if (apart > active.range) continue
    lift[k] = intensity(apart, active.range)
    chosen[k] = 1
  }
  return { lift, chosen }
}

/** One step of easing from `now` toward `to` over `dt` seconds, by the settle rule. */
export const easeToward = (now: number, to: number, dt: number) => to + (now - to) * Math.exp((-Math.log(20) * dt) / ACTIVE.settle)

/** How present the active state is with the viewer's focus `apart` metres from the active tile's middle: 1 there,
 * easing to 0 at `ACTIVE.reach` and beyond. */
export function presence(apart: number, reach: number = ACTIVE.reach): number {
  const t = Math.min(1, Math.max(0, 1 - Math.abs(apart) / reach))
  return t * t * (3 - 2 * t)
}
