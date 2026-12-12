/* A world's draft while its page is open: the record, changed only through `change`, written to the device after
   every change (`drafts.ts`), with undo and redo in memory. Undo and redo are the draft's only: the Brief, saved to
   the server on its own, is not undone. A run of changes to one control, as a slider is dragged, is one step back. */
import { useCallback, useReducer, useRef } from 'react'
import type { WorldRecord } from '@brgv/world'
import { readDraft, writeDraft } from '../drafts.ts'

/** How long changes to one control keep joining the same step back, in ms. */
const JOINED = 1000
/** How many steps back are kept. */
const STEPS_BACK = 200

interface State {
  readonly record: WorldRecord
  readonly past: readonly WorldRecord[]
  readonly future: readonly WorldRecord[]
  /** Why the stored draft could not be read, until the first change replaces it. */
  readonly problems?: readonly string[]
  /** Whether the last change was written to the device. */
  readonly kept: boolean
}

export function useDraft(world: string) {
  const state = useRef<State | null>(null)
  if (!state.current) {
    const read = readDraft(world)
    state.current = { record: read.record, past: [], future: [], kept: true, ...(read.problems ? { problems: read.problems } : {}) }
  }
  const last = useRef<{ key?: string; at: number }>({ at: 0 })
  const [, render] = useReducer((n: number) => n + 1, 0)

  const put = useCallback((next: Omit<State, 'kept'>) => {
    state.current = { ...next, kept: writeDraft(next.record) }
    render()
  }, [])

  /** Changes the record. Changes given the same `key` within a second are one step back. */
  const change = useCallback((make: (record: WorldRecord) => WorldRecord, key?: string) => {
    const now = state.current!
    const record = make(now.record)
    if (record === now.record) return
    const at = Date.now()
    const joined = key !== undefined && key === last.current.key && at - last.current.at < JOINED
    last.current = { key, at }
    put({ record, past: joined ? now.past : [...now.past, now.record].slice(-STEPS_BACK), future: [] })
  }, [put])

  const undo = useCallback(() => {
    const now = state.current!
    const record = now.past.at(-1)
    if (!record) return
    last.current = { at: 0 }
    put({ record, past: now.past.slice(0, -1), future: [now.record, ...now.future] })
  }, [put])

  const redo = useCallback(() => {
    const now = state.current!
    const [record, ...future] = now.future
    if (!record) return
    last.current = { at: 0 }
    put({ record, past: [...now.past, now.record], future })
  }, [put])

  const { record, past, future, problems, kept } = state.current
  return { record, problems, kept, change, undo, redo, canUndo: past.length > 0, canRedo: future.length > 0 }
}

export type DraftOf = ReturnType<typeof useDraft>
