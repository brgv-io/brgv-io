/* What the lab's buttons for rounds do, and how each says what happened: with a toast (thread's Sonner). A save that
   didn't reach the server keeps its toast, with Try again, until it is saved or closed; one the server refused says
   why, in the server's words (wireframes, "When things go wrong", state 2). Rename opens the one rename dialog. */
import { useSyncExternalStore } from 'react'
import { toast } from 'sonner'
import type { RoundSummary } from '@brgv/api/rounds'
import type { Outcome, Rounds } from './rounds.ts'
import { shipCommand } from './versions.ts'

/** The one toast for a world's saving, so a retry's answer takes the place of the failure it answers. */
const SAVING = (world: string) => `saving:${world}`
/** What went wrong stays until it is read and closed; what went right goes after the toaster's own while, longer
 * while the pointer is on it. */
const STAYS = { duration: Infinity, closeButton: true } as const
/** A toast that takes the place of another, by its id, keeps whatever it doesn't set: this sets everything back. */
const FRESH = { duration: undefined, closeButton: false, action: undefined, description: undefined } as const

const sentences = (problems: readonly string[]) => problems.join(' ')

/** Says how a save went. */
function toldSave(rounds: Rounds, outcome: Outcome<RoundSummary>) {
  const id = SAVING(rounds.world)
  if (outcome.ok) {
    const round = outcome.value
    return void toast.success(`Saved “${round.name}”`, {
      id,
      ...FRESH,
      ...(outcome.problems.length ? { description: sentences(outcome.problems) } : {}),
      action: { label: 'Rename', onClick: () => askRename(rounds.world, round) },
    })
  }
  if (outcome.unreachable) {
    // The round waiting: if the server lists it before Try again is pressed, it was saved.
    const waiting = rounds.state.pending?.args.id
    return void toast.error("Couldn't save the round: brgv.io's server can't be reached. Your changes are safe here.", {
      id,
      ...FRESH,
      ...STAYS,
      // The toast stays and says it is trying, then how it went (sonner closes a toast after its action unless told not to).
      action: { label: 'Try again', onClick: event => (event.preventDefault(), void retrySave(rounds, waiting)) },
    })
  }
  toast.error(`Not saved: ${sentences(outcome.problems)}`, { id, ...FRESH, ...STAYS })
}

export async function saveRound(rounds: Rounds) {
  toldSave(rounds, await rounds.save())
}

export async function retrySave(rounds: Rounds, waiting?: string) {
  toast.loading('Saving the round again…', { id: SAVING(rounds.world), ...FRESH, duration: Infinity })
  toldSave(rounds, await rounds.retry(waiting))
}

export async function openRound(rounds: Rounds, round: RoundSummary) {
  const id = `opening:${rounds.world}`
  toast.loading(`Opening “${round.name}”…`, { id, ...FRESH, duration: Infinity })
  const outcome = await rounds.open(round)
  if (!outcome.ok) {
    return void toast.error(sentences(outcome.problems), {
      id,
      ...FRESH,
      ...STAYS,
      ...(outcome.unreachable ? { action: { label: 'Try again', onClick: event => (event.preventDefault(), void openRound(rounds, round)) } } : {}),
    })
  }
  // The toast's Undo takes back the Open only while its own step is still the last.
  const { kept, opened } = outcome.value
  toast.success(`Opened “${round.name}”`, {
    id,
    ...FRESH,
    description: [kept ? `Your changes were kept first, as a round: ${kept.name}.` : '', ...outcome.problems].filter(Boolean).join(' ') || undefined,
    action: {
      label: 'Undo',
      onClick: () => {
        if (rounds.draft.isLast(opened)) rounds.draft.undo()
        else toast.info('Changes were made since it was opened: undo them first, from the title row.')
      },
    },
  })
}

export async function makeVersion(rounds: Rounds, round: RoundSummary) {
  const outcome = await rounds.makeVersion(round.id)
  if (!outcome.ok) return void toast.error(`No version made: ${sentences(outcome.problems)}`, STAYS)
  const command = shipCommand(rounds.world, outcome.value.number)
  toast.success(`Made v${outcome.value.number} from “${round.name}”`, {
    ...STAYS,
    description: `It reaches brgv.io once it ships: ${command} opens a pull request you merge.`,
    action: { label: 'Copy ship command', onClick: () => void copy(command) },
  })
}

/** Copies a command for a shell. Where this device won't copy, the toast shows it to select. */
export async function copy(command: string) {
  try {
    await navigator.clipboard.writeText(command)
    toast.success(`Copied “${command}”`)
  } catch {
    toast(command, { description: "This device wouldn't copy it: select it here.", ...STAYS })
  }
}

/** The round being renamed, for the one rename dialog. */
export interface Renaming {
  readonly world: string
  readonly round: RoundSummary
}
let renaming: Renaming | null = null
const listeners = new Set<() => void>()
const tell = () => {
  for (const listener of listeners) listener()
}

export function askRename(world: string, round: RoundSummary) {
  renaming = { world, round }
  tell()
}

export function doneRenaming() {
  renaming = null
  tell()
}

export function useRenaming(): Renaming | null {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    () => renaming,
  )
}
