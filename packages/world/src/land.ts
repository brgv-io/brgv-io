/* The land: what Terrain's elements build together, one after another (W-015). When Terrain is done it answers one
   question for everything after it: how high is the ground here, and which way does it slope. Places are in metres,
   x and y on the ground and z up, as loom lays them; loom's `sandHeight` answers the same question for one sand. */

/** Which way the ground slopes at a place: how much it rises for each metre toward +x, and toward +y. Both 0 is
 * level; downhill is the other way from the two together. */
export interface Slope {
  readonly x: number
  readonly y: number
}

export interface Land {
  /** How high the ground is at x, y, in metres over z 0. */
  height(x: number, y: number): number
  /** Which way the ground slopes at x, y. */
  slope(x: number, y: number): Slope
}

/** How far each side of a place a land made from heights alone is measured to find its slope, in metres. */
export const SLOPE_REACH = 0.25

/** A land from its heights alone: the slope at a place is worked out from the heights a little to each side of it,
 * so the two always agree. An element that shapes the land gives its heights and gets the rest. */
export function landOf(height: (x: number, y: number) => number): Land {
  return {
    height,
    slope: (x, y) => ({
      x: (height(x + SLOPE_REACH, y) - height(x - SLOPE_REACH, y)) / (2 * SLOPE_REACH),
      y: (height(x, y + SLOPE_REACH) - height(x, y - SLOPE_REACH)) / (2 * SLOPE_REACH),
    }),
  }
}

/** The land before any element has shaped it: level, at z 0. The first element of a stack is handed this. */
export const FLAT: Land = { height: () => 0, slope: () => ({ x: 0, y: 0 }) }

/** How steep a slope is, in degrees from level: 0 is flat, 45 rises a metre for each metre along. */
export const steepness = (slope: Slope): number => (Math.atan(Math.hypot(slope.x, slope.y)) * 180) / Math.PI
