/* A world's draft on its page: the world's one draft store (`draft-store.ts`), as React sees it. Undo and redo are
   the draft's only: the Brief, saved to the server on its own, is not undone. */
import { useSyncExternalStore } from 'react'
import { draftOf } from '../draft-store.ts'

export function useDraft(world: string) {
  const store = draftOf(world)
  const { record, base, problems, kept, changed, past, future } = useSyncExternalStore(store.subscribe, () => store.state)
  return { record, base, problems, kept, changed, change: store.change, undo: store.undo, redo: store.redo, canUndo: past.length > 0, canRedo: future.length > 0 }
}

export type DraftOf = ReturnType<typeof useDraft>
