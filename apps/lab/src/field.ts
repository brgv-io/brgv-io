import { useEffect, useState } from 'react'
import { TERRAIN, lineOf, type Along, type Path, type SandField } from '@brgv/loom'
import type { FieldAnswer, FieldAsk } from './field-worker.ts'

/** A path's field for the sand, and the lowest place on the path. */
export type MadeField = { readonly low: number; readonly field: SandField }

/** What a path gives the sand (`fieldOf`), made in a worker so the page never waits for it; null until it is here, and
 * `failed` is told why if the worker fails.
 * apps/web's `useSandField`, for one terrain that never changes. */
export function useSandField(path: Path, surface: Along, range: number, failed: (why: string) => void): MadeField | null {
  const [field, setField] = useState<MadeField | null>(null)
  useEffect(() => {
    const worker = new Worker(new URL('./field-worker.ts', import.meta.url), { type: 'module' })
    const line = lineOf(path, surface)
    let low = Infinity
    for (let k = 2; k < line.length; k += 4) low = Math.min(low, line[k]!)
    worker.onmessage = (e: MessageEvent<FieldAnswer>) => setField({ low, field: { cells: TERRAIN.cells, span: range, data: e.data.data, tilt: e.data.tilt } })
    worker.onerror = e => failed(`The sand's worker failed: ${e.message || 'it could not load'}.`)
    worker.postMessage({ id: 1, line, span: range, cells: TERRAIN.cells } satisfies FieldAsk, [line.buffer])
    return () => worker.terminate()
  }, [path, surface, range, failed])
  return field
}
