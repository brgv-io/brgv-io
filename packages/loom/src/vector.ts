import type { Xyz } from './space.ts'

export const xyz = (x: number, y: number, z: number): Xyz => ({ x, y, z })
export const add = (a: Xyz, b: Xyz, k = 1): Xyz => ({ x: a.x + b.x * k, y: a.y + b.y * k, z: a.z + b.z * k })
export const sub = (a: Xyz, b: Xyz): Xyz => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
export const times = (a: Xyz, k: number): Xyz => ({ x: a.x * k, y: a.y * k, z: a.z * k })
export const dot = (a: Xyz, b: Xyz) => a.x * b.x + a.y * b.y + a.z * b.z
export const cross = (a: Xyz, b: Xyz): Xyz => ({ x: a.y * b.z - a.z * b.y, y: a.z * b.x - a.x * b.z, z: a.x * b.y - a.y * b.x })
export const size = (a: Xyz) => Math.hypot(a.x, a.y, a.z)
export const distance = (a: Xyz, b: Xyz) => size(sub(a, b))
export const unit = (a: Xyz): Xyz => times(a, 1 / size(a))
/** The angle between two directions, in radians. */
export const angle = (a: Xyz, b: Xyz) => Math.atan2(size(cross(a, b)), dot(a, b))
