/* The newer-round notice (W-017, W-032; wireframes, "When things go wrong", state 1): a round was saved elsewhere, by
   an agent or by Bhargav on another device, since this device last took one in. The lab says so and never replaces
   the draft by itself: Open newer round keeps any changes as "Before opening …" first; Keep working puts the notice
   away until the next round. */
import { Alert, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { Button } from '@brgv/thread/ui/button'
import { whenOf } from '../when.ts'
import { openRound } from './actions.ts'
import type { Newer, Rounds } from './rounds.ts'

export function NewerRound({ rounds, newer, changed, busy }: { rounds: Rounds; newer: Newer; changed: boolean; busy: boolean }) {
  const { newest, count } = newer
  const more = count > 1 ? ` It is the latest of ${count} saved since you last took one in.` : ''
  return (
    <Alert>
      <AlertTitle>{`${newest.savedBy} saved a newer round`}</AlertTitle>
      <AlertDescription>
        {`“${newest.name}”, ${whenOf(newest.savedAt)}.${more} ${changed ? "Your changes aren't in a round yet: opening it keeps them as a round first." : 'Your draft has no changes of its own.'}`}
      </AlertDescription>
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => void openRound(rounds, newest)}>Open newer round</Button>
        <Button size="sm" variant="outline" onClick={() => rounds.keepWorking()}>Keep working</Button>
      </div>
    </Alert>
  )
}
