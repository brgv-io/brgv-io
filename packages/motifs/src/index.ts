import type { Level, Sections } from '@brgv/item'

export const name = '@brgv/motifs'
export const says = 'The pieces the 3D world is made of, as data the engine draws: the tile and the sand.'
export const icon = 'box'
export const levels: readonly Level[] = ['kind']
export const sections: Sections = {
  element: { says: 'Each piece of the world, its shape, size, colour and light as controls: the tile, and the sand under everything.' },
}
export const docs = () => import('./docs.ts').then(m => m.docs)

export { items } from './items.ts'
export { TILE_SIZE, TILE_THICKNESS } from './measures.ts'
export { SAND_FIELD, SAND_LIGHTS, sandRound } from './sand/sand.ts'
export { SEGMENTS } from './skins/segments.ts'
export { TILE } from './tile/tile.ts'
