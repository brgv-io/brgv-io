/**
 * What a shape is in 3D (`three.ts`), one file a shape in this folder, so each can be made on its own. A shape left
 * `null` is drawn as the sphere until it is made.
 */
import type { AgentActionCut } from "../agent-actions.ts"
import type { SphereFrame, SphereMotion } from "../sphere-motion.ts"

export type Three = typeof import("three/webgpu")

/**
 * A solid, unturned, about its centre, y up and its front toward +z, sized as the SVG sizes it against the sphere (a
 * head of radius 1 is the sphere). `base` is where each point is; `rest` is what the face is laid by: x and y across
 * its front from −1 to 1 where the canvas spans the head, and z over 0 where it faces front. `index` its triangles.
 * Points are not doubled where a surface closes, so its normals, worked out from its shape, show no seam.
 */
export interface Solid3D {
  readonly base: Float32Array
  readonly rest: Float32Array
  readonly index: number[]
  /**
   * Where it is toned as the SVG tones a flat-sided solid (`agent-shape.ts`, `facing`): 1 at a point toned by the way it
   * faces, a 24th at a time, measured from its front's; 0 where it is toned as the sphere is, by its lit circle. Left
   * out, the sphere's all over.
   */
  readonly facing?: Float32Array
  /** The way its front faces, unturned (the sphere's is +z): what a flat-sided solid's tones are measured from. */
  readonly front?: readonly [number, number, number]
}

/** Where the moment puts it, as `three.ts` works it out: how high its centre stands over the floor, in heads (under 1
 * pressed by its weight), and whether it is diving through its opening. */
export interface Moment3D {
  readonly frame: SphereFrame
  readonly m: SphereMotion
  readonly high: number
  readonly diving: boolean
  readonly cut: AgentActionCut | null
}

export interface Shape3D {
  /** Its solid. Made once, when the agent first takes this shape. */
  build(): Solid3D
  /**
   * Its points for this moment, into `out` (as many as `base`), turned as its look says and pressed onto the floor `high`
   * below its centre. Left out, the sphere's press is used on `base` (turned, swollen to keep its volume, laid on the
   * floor with a soft rim).
   */
  press?(out: Float32Array, solid: Solid3D, moment: Moment3D): void
}

/** A part of it beyond its body, as its look says (the tail): added under the head, painted every moment. */
export interface Part3D {
  readonly object: import("three/webgpu").Object3D
  paint(moment: Moment3D): void
  dispose(): void
}

/** Makes the part for a look, in the body's own material, `size` metres to a head's radius; null where it has none. */
export type PartMaker = (THREE: Three, material: import("three/webgpu").Material, size: number) => Part3D | null
