/* Where the camera stands to see all of what the frame draws: from the box the drawn thing fills, whatever it is. For
   the kit's tile it is the view loom's own `viewAt` gives. The server's drawing page stands the camera the same way
   for a still of an element in progress. */
import { MAX_TILT, type Angle, type Drawn, type Scene3D, type Xyz } from '@brgv/loom'

/** The box something fills, in metres, z up. */
export interface Bounds {
  readonly min: Xyz
  readonly max: Xyz
}

/** The room looked at while nothing is drawn: a tile's. */
export const NOTHING: Bounds = { min: { x: -0.5, y: -0.5, z: 0 }, max: { x: 0.5, y: 0.5, z: 0.2 } }

/** The box a drawn thing fills, or a tile's room when it is empty. */
export function boundsOf(scene: Scene3D, drawn: Drawn): Bounds {
  const box = new scene.three.Box3().setFromObject(drawn.object)
  if (box.isEmpty()) return NOTHING
  return { min: { x: box.min.x, y: box.min.y, z: box.min.z }, max: { x: box.max.x, y: box.max.y, z: box.max.z } }
}

/** How much room is left round what is seen, as a share of its size. */
const MARGIN = 1.15

/** A camera position at `angle` that frames the whole box, for a camera whose field of view across its narrower side
 * is `fov` degrees. The tilt is held within loom's `MAX_TILT`; from any angle the whole box fits. */
export function viewOf(bounds: Bounds, fov: number, angle: Angle): { from: Xyz; at: Xyz } {
  const { min, max } = bounds
  const at = { x: (min.x + max.x) / 2, y: (min.y + max.y) / 2, z: (min.z + max.z) / 2 }
  const radius = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2 || Math.hypot(1, 1, 0.2) / 2
  const distance = (radius / Math.sin((fov / 2) * (Math.PI / 180))) * MARGIN
  const tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, angle.tilt))
  const across = Math.cos(tilt) * distance
  return { from: { x: at.x + Math.cos(angle.turn) * across, y: at.y + Math.sin(angle.turn) * across, z: at.z + Math.sin(tilt) * distance }, at }
}
