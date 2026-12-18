import type { Level, Sections } from '@brgv/item'

export const name = '@brgv/motifs'
export const says = 'The pieces the 3D world is made of, as data the engine draws: the tile and the sand.'
export const icon = 'box'
export const levels: readonly Level[] = ['kind']
export const sections: Sections = {
  element: { says: 'Each piece of the world, its shape, size, colour and light as controls: the tile, the sand under everything, and the elements a world’s Terrain is built from, each made in stages.' },
}
export const docs = () => import('./docs.ts').then(m => m.docs)

export { items } from './items.ts'
export { LIBRARY } from './library.ts'
export { HEIGHT_STEP, KIT, KIT_TILE, UNIT } from './kit/kit.ts'
export { FAMILIES, familyLook } from '@brgv/loom'
export { DUNES_V1, SLOTS, dunesHeight, outlineOf, shapeOf, type DuneShape, type DunesPart, type DunesSettings, type DunesStage, type Slot } from './dunes/v1/dunes.ts'
export { SKY_COLOURS, SKY_V1, sunAt, type SkyPart, type SkySettings } from './sky/v1/sky.ts'
export { TILE_SIZE, TILE_THICKNESS } from './measures.ts'
export { SAND_FIELD, SAND_LIGHTS, sandRound } from './sand/sand.ts'
export { SEGMENTS } from './skins/segments.ts'
export { TILE } from './tile/tile.ts'
