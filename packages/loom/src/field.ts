import type { SandField } from './sand.ts'

/** Square metres added to a distance squared, so that a place on the path itself has a weight that can be counted. */
const NEAR = 0.01

/** A sand's field from a closed line: for each cell of a square `span` metres across, centred on x 0, y 0, how far
 * the cell is from the line seen from above (+ to its left, - to its right), and how high the line is near it, over
 * the line's lowest. `line` is the line's points as x, y, z and tilt, one after another, the last joined to the first: tilt is how much
 * what lies on the line rises for each metre to its left there, and is given back blended as the height is.
 *
 * This file stands alone, with nothing of the engine in it, so that a worker can run it off the page's own thread:
 * it is the slow part of a terrain. */
export function fieldFrom(line: Float32Array, span: number, cells: number): SandField {
  const count = line.length / 4
  // Each stretch of the line, laid out flat for the loop: where it starts, how it runs, and 1 over its length squared.
  const [ax, ay, az, dx, dy, dz, over, at, dt] = Array.from({ length: 9 }, () => new Float64Array(count)) as [Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array]
  let low = Infinity
  for (let k = 0; k < count; k++) low = Math.min(low, line[4 * k + 2]!)
  for (let k = 0; k < count; k++) {
    const n = (k + 1) % count
    ax[k] = line[4 * k]!
    ay[k] = line[4 * k + 1]!
    az[k] = line[4 * k + 2]! - low
    at[k] = line[4 * k + 3]!
    dx[k] = line[4 * n]! - ax[k]!
    dy[k] = line[4 * n + 1]! - ay[k]!
    dz[k] = line[4 * n + 2]! - low - az[k]!
    dt[k] = line[4 * n + 3]! - at[k]!
    over[k] = 1 / (dx[k]! * dx[k]! + dy[k]! * dy[k]! || 1)
  }
  const data = new Float32Array(cells * cells * 2)
  const tilt = new Float32Array(cells * cells)
  for (let j = 0; j < cells; j++) {
    const y = ((j + 0.5) / cells - 0.5) * span
    for (let i = 0; i < cells; i++) {
      const x = ((i + 0.5) / cells - 0.5) * span
      // The height is shared between the places near the cell, the nearest by far the most, so that it does not jump
      // where the nearest place changes from one side of the line's loop to another.
      let best = Infinity
      let side = 1
      let lifts = 0
      let weights = 0
      let tilts = 0
      for (let k = 0; k < count; k++) {
        const px = x - ax[k]!
        const py = y - ay[k]!
        let t = (px * dx[k]! + py * dy[k]!) * over[k]!
        t = t < 0 ? 0 : t > 1 ? 1 : t
        const ex = px - dx[k]! * t
        const ey = py - dy[k]! * t
        const d = ex * ex + ey * ey
        const near = d + NEAR
        const weight = 1 / (near * near * near)
        lifts += weight * (az[k]! + dz[k]! * t)
        tilts += weight * (at[k]! + dt[k]! * t)
        weights += weight
        if (d < best) {
          best = d
          side = dx[k]! * py - dy[k]! * px >= 0 ? 1 : -1
        }
      }
      data[2 * (j * cells + i)] = side * Math.sqrt(best)
      data[2 * (j * cells + i) + 1] = lifts / weights
      tilt[j * cells + i] = tilts / weights
    }
  }
  return { cells, span, data, tilt }
}
