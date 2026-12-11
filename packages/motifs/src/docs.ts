import { type Docs } from '@brgv/item'
import { docsOfData } from '@brgv/thread'
import { DUNES_V1 } from './dunes/v1/dunes.ts'
import { items } from './items.ts'
import { SKY_V1 } from './sky/v1/sky.ts'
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
  [`${DUNES_V1.id}/v${DUNES_V1.version}`]: {
    name: 'DUNES_V1',
    from: '@brgv/motifs',
    source: 'packages/motifs/src/dunes/v1/dunes.ts',
    examples: [
      {
        label: 'Draw it in a world',
        code: `import { openStage } from "@brgv/loom"
import { colourOf } from "@brgv/thread"
import { emptyRecord, placed } from "@brgv/world"
import { drawWorld } from "@brgv/world/draw"
import { LIBRARY, DUNES_V1 } from "@brgv/motifs"

const stage = await openStage(canvas, { background: colourOf("world-ground") })
const record = { ...emptyRecord("a-world"), terrain: [placed(DUNES_V1)] }
const drew = await drawWorld(stage, record, LIBRARY, { colourOf })`,
      },
      {
        label: 'Draw one stage of it',
        code: `import { openStage } from "@brgv/loom"
import { colourOf } from "@brgv/thread"
import { emptyRecord, placed } from "@brgv/world"
import { drawWorld } from "@brgv/world/draw"
import { LIBRARY, DUNES_V1 } from "@brgv/motifs"

const stage = await openStage(canvas, { background: colourOf("world-ground") })
const record = { ...emptyRecord("a-world"), terrain: [placed(DUNES_V1)] }
const drew = await drawWorld(stage, record, LIBRARY, { colourOf, shown: {{ at: 0, stage: "blobs" }}, picked: "2" })`,
      },
    ],
  },
  [`${SKY_V1.id}/v${SKY_V1.version}`]: {
    name: 'SKY_V1',
    from: '@brgv/motifs',
    source: 'packages/motifs/src/sky/v1/sky.ts',
    examples: [
      {
        label: 'Draw it in a world',
        code: `import { openStage } from "@brgv/loom"
import { colourOf } from "@brgv/thread"
import { emptyRecord, placed } from "@brgv/world"
import { drawWorld } from "@brgv/world/draw"
import { LIBRARY, SKY_V1 } from "@brgv/motifs"

const stage = await openStage(canvas, { background: colourOf("world-ground") })
const record = { ...emptyRecord("a-world"), terrain: [placed(SKY_V1)] }
const drew = await drawWorld(stage, record, LIBRARY, { colourOf })`,
      },
    ],
  },
}

/** Every element's docs, by item id, read from its controls. */
export const docs: Readonly<Record<string, Docs>> = Object.fromEntries(items.map(item => [item.id, docsOfData(item, SOURCES[item.id as keyof typeof SOURCES])]))
