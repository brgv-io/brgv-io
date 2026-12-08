import { type Docs } from '@brgv/item'
import { docsOfData } from '@brgv/thread'
import { items } from './items.ts'
import { SAND_FIELD } from './sand/sand.ts'
import { TILE } from './tile/tile.ts'

const SOURCES = {
  [TILE.id]: {
    name: 'TILE',
    from: '@brgv/motifs',
    source: 'packages/motifs/src/tile/tile.ts',
    examples: [
      {
        label: 'Draw it',
        code: `import { makeElement, openStage } from "@brgv/loom"
import { colourOf } from "@brgv/thread"
import { TILE } from "@brgv/motifs"

const stage = await openStage(canvas, { background: colourOf("world-ground") })
const tile = makeElement(stage, TILE, colourOf)
stage.scene.add(tile.object)`,
      },
    ],
  },
  [SAND_FIELD.id]: {
    name: 'SAND_FIELD',
    from: '@brgv/motifs',
    source: 'packages/motifs/src/sand/sand.ts',
    examples: [
      {
        label: 'Draw it',
        code: `import { SAND_VIEW, makeSand, openStage, sandView } from "@brgv/loom"
import { colourOf } from "@brgv/thread"
import { SAND_FIELD } from "@brgv/motifs"

const stage = await openStage(canvas, { background: colourOf("world-ground") })
const sand = makeSand(stage, SAND_FIELD, colourOf)
stage.scene.add(sand.object)
const view = sandView(SAND_FIELD, SAND_VIEW)
stage.look(view.from, view.at)`,
      },
    ],
  },
}

/** Every element's docs, by item id, read from its controls. */
export const docs: Readonly<Record<string, Docs>> = Object.fromEntries(items.map(item => [item.id, docsOfData(item, SOURCES[item.id])]))
