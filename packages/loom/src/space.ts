// Units are metres, z up.

export interface Xyz {
  readonly x: number
  readonly y: number
  readonly z: number
}

/** Extent along x, along y and up, in metres. */
export type Size = Xyz

export type Point = { readonly x: number; readonly y: number }

/** What elements are drawn into: the stage's copy of three.js, and its scene. */
export interface Scene3D {
  readonly three: typeof import('three/webgpu')
  readonly scene: import('three/webgpu').Scene
}

/** Turns a colour role into a CSS colour. */
export type ColourOf = (role: string) => string
