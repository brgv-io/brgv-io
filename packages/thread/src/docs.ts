import data from './docs.json' with { type: 'json' }
import type { Docs } from '@brgv/item'

/** Every component's docs, by item id: made from the code by `pnpm --filter @brgv/thread docs`. */
export const docs = data as unknown as Readonly<Record<string, Docs>>
