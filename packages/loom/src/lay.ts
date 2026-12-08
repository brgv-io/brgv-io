import type { Xyz } from './space.ts'

/** A place on the canvas, in CSS pixels from its top left. */
export type Pixel = { readonly x: number; readonly y: number }

type Matrix3 = readonly [number, number, number, number, number, number, number, number, number]

const adjugate = (m: Matrix3): Matrix3 => [
  m[4] * m[8] - m[5] * m[7], m[2] * m[7] - m[1] * m[8], m[1] * m[5] - m[2] * m[4],
  m[5] * m[6] - m[3] * m[8], m[0] * m[8] - m[2] * m[6], m[2] * m[3] - m[0] * m[5],
  m[3] * m[7] - m[4] * m[6], m[1] * m[6] - m[0] * m[7], m[0] * m[4] - m[1] * m[3],
]

const times = (a: Matrix3, b: Matrix3): Matrix3 => {
  const c = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) c[3 * i + j]! += a[3 * i + k]! * b[3 * k + j]!
  return c as unknown as Matrix3
}

/** The projective map that takes the unit square's corners to four points, in order round. */
function fromSquare(p: readonly Pixel[]): Matrix3 {
  const m: Matrix3 = [p[0]!.x, p[1]!.x, p[2]!.x, p[0]!.y, p[1]!.y, p[2]!.y, 1, 1, 1]
  const a = adjugate(m)
  const [x, y] = [p[3]!.x, p[3]!.y]
  const v = [a[0] * x + a[1] * y + a[2], a[3] * x + a[4] * y + a[5], a[6] * x + a[7] * y + a[8]]
  return times(m, [v[0]!, 0, 0, 0, v[1]!, 0, 0, 0, v[2]!])
}

/** The CSS transform that lays a `width` by `height` box, with its origin at its top left, onto four points on the
 * screen: its top left, top right, bottom right and bottom left. It is how a part of the page (a card, the logo) is
 * laid into the world: its corners are placed in the world, seen through the camera (the stage's `onScreen`), and the box is laid
 * onto where they land, so it grows, turns and leans as anything else in the world does. */
export function cssOnto(width: number, height: number, corners: readonly Pixel[]): string {
  const box = fromSquare([{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }])
  const t = times(fromSquare(corners), adjugate(box))
  const n = t.map(v => v / t[8])
  return `matrix3d(${[n[0], n[3], 0, n[6], n[1], n[4], 0, n[7], 0, 0, 1, 0, n[2], n[5], 0, n[8]].map(v => v!.toFixed(8)).join(',')})`
}

/** The corners of a flat sheet in the world, `wide` by `tall` metres about its middle `at`, its width along `right`
 * and its height along `up` (both one metre long): top left, top right, bottom right, bottom left, as `cssOnto` takes
 * them once each is seen through the camera. */
export function sheetCorners(at: Xyz, right: Xyz, up: Xyz, wide: number, tall: number): [Xyz, Xyz, Xyz, Xyz] {
  const corner = (across: number, above: number): Xyz => ({
    x: at.x + right.x * across * (wide / 2) + up.x * above * (tall / 2),
    y: at.y + right.y * across * (wide / 2) + up.y * above * (tall / 2),
    z: at.z + right.z * across * (wide / 2) + up.z * above * (tall / 2),
  })
  return [corner(-1, 1), corner(1, 1), corner(1, -1), corner(-1, -1)]
}
