import { useEffect, useRef, useState } from 'react'
import { TERRAIN, lineOf, type Along, type Path, type SandField } from '@brgv/loom'
import type { FieldAnswer, FieldAsk } from '../workers/field'

/** A path's field for the sand, and the lowest place on the path. */
export type MadeField = { readonly made: string; readonly low: number; readonly field: SandField }

/** What a path gives the sand (`fieldOf`), made in a worker so the page never waits for it. `made` names what the field
 * is made from: while it stays the same the field is kept, and when it changes the answer is null until the new field
 * is here. Nothing is asked for while it is not `wanted`. */
export function useSandField(wanted: boolean, made: string, path: Path, surface: Along, range: number): MadeField | null {
  const worker = useRef<Worker | null>(null)
  const asked = useRef(0)
  const [field, setField] = useState<MadeField | null>(null)
  useEffect(() => {
    const started = new Worker(new URL('../workers/field.ts', import.meta.url), { type: 'module' })
    worker.current = started
    return () => {
      started.terminate()
      worker.current = null
    }
  }, [])
  const fresh = field && field.made === made ? field : null
  useEffect(() => {
    const at = worker.current
    if (!wanted || fresh || !at) return
    const id = ++asked.current
    const line = lineOf(path, surface)
    let low = Infinity
    for (let k = 2; k < line.length; k += 4) low = Math.min(low, line[k]!)
    const hear = (e: MessageEvent<FieldAnswer>) => {
      if (e.data.id === id) setField({ made, low, field: { cells: TERRAIN.cells, span: range, data: e.data.data, tilt: e.data.tilt } })
    }
    at.addEventListener('message', hear)
    at.postMessage({ id, line, span: range, cells: TERRAIN.cells } satisfies FieldAsk, [line.buffer])
    return () => at.removeEventListener('message', hear)
    // The path, the surface and the range are as fresh as `made`: they come from the same values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wanted, fresh, made])
  return fresh
}
