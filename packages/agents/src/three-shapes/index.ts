/** Every shape made in 3D, by its name. One file a shape, so each is made on its own (see `types.ts`). */
import type { AgentShape } from "../agent-shape.ts"
import { cone } from "./cone.ts"
import { cube } from "./cube.ts"
import { cylinder } from "./cylinder.ts"
import { hemisphere } from "./hemisphere.ts"
import { hexagonalPrism } from "./hexagonal-prism.ts"
import type { Shape3D } from "./types.ts"

export const SHAPES_3D: Partial<Record<AgentShape, Shape3D | null>> = {
  cube,
  cone,
  "hexagonal-prism": hexagonalPrism,
  cylinder,
  hemisphere,
}

export { tail } from "./tail.ts"
export type { Moment3D, Part3D, PartMaker, Shape3D, Solid3D } from "./types.ts"
