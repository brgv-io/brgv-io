/* The lab's rounds for each world, made once and kept while the lab is open, with the server, the library and the
   still drawing they work with. A world's page asks for its rounds again every little while, and when the lab comes
   back into sight, so a round an agent saved shows without a reload. */
import { useEffect, useSyncExternalStore } from 'react'
import { list as listRounds, show as showRound } from '@brgv/api/rounds'
import { draftOf, emptyDraft, hasDraftStore } from '../draft-store.ts'
import { readDraft, writeDraft, type Draft } from '../drafts.ts'
import { LIBRARY } from '../library/index.ts'
import { call } from '../server/index.ts'
import { Rounds } from './rounds.ts'
import { takeStill } from './still.ts'

/** How often an open world asks for its rounds again, in ms. */
const ASK_EVERY = 15_000

const all = new Map<string, Rounds>()

/** A world's rounds. Its draft must be started first (`startDraft`). */
export function roundsOf(world: string): Rounds {
  let rounds = all.get(world)
  if (!rounds) {
    rounds = new Rounds(draftOf(world), { call, library: LIBRARY, still: takeStill, id: () => crypto.randomUUID() })
    all.set(world, rounds)
  }
  return rounds
}

/** Starts a world's draft: from what this device keeps, or, on a device that keeps nothing of it, from its latest
 * round (W-032), or empty when it has none or the server can't be reached. */
export async function startDraft(world: string): Promise<void> {
  if (hasDraftStore(world)) return
  const read = readDraft(world)
  if (read.kept || read.problems) return void draftOf(world)
  let start: Draft = emptyDraft(world)
  const listed = await call(listRounds, { world })
  const newest = listed.ok ? listed.rounds[0] : undefined
  if (newest) {
    const shown = await call(showRound, { world, round: newest.id })
    if (shown.ok) {
      start = { record: shown.round.record, base: { id: shown.round.id, name: shown.round.name, record: shown.round.record }, seen: newest.id, kept: false }
      // Kept on the device at once, so the world opens from it even when the server is out of reach.
      start = { ...start, kept: writeDraft(start) }
    }
  }
  draftOf(world, () => start)
}

/** A world's rounds as its page sees them, asked for again every little while it is in sight. */
export function useRounds(world: string) {
  const rounds = roundsOf(world)
  const state = useSyncExternalStore(rounds.subscribe, () => rounds.state)
  // The newer-round notice reads the draft's newest round seen, so its changes redraw too.
  useSyncExternalStore(rounds.draft.subscribe, () => rounds.draft.state)
  useEffect(() => {
    const ask = () => void (document.visibilityState === 'visible' && rounds.refresh())
    ask()
    const every = setInterval(ask, ASK_EVERY)
    addEventListener('focus', ask)
    document.addEventListener('visibilitychange', ask)
    return () => {
      clearInterval(every)
      removeEventListener('focus', ask)
      document.removeEventListener('visibilitychange', ask)
    }
  }, [rounds])
  return { rounds, state, newer: rounds.newer() }
}
