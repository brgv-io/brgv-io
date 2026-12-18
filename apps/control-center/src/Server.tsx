/* How brgv.io's server is, in one line on Home: up since when and how its last backup went, or that it can't be
   reached from this device (W-032). It asks when Home opens and again every minute while Home is shown. It calls the
   server through the lab's client and says times in the lab's words, until a second lab needs them in a package of
   their own. */
import { useEffect, useState } from 'react'
import { show, type Run } from '@brgv/api/status'
import { Item, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@brgv/thread/ui/item'
import { Skeleton } from '@brgv/thread/ui/skeleton'
import { call, isUnreachable, type Answered } from 'lab/server'
import { whenOf } from 'lab/when'

/** How often Home asks again, in ms. */
const EVERY = 60_000

/** The last backup, as the line says it. */
const backupOf = (backup: Run | null) =>
  !backup ? 'No backup has run yet.' : backup.ok ? `Last backup ${whenOf(backup.at)}.` : `The backup ${whenOf(backup.at)} failed: ${backup.says}`

function lineOf(answer: Answered<typeof show>): { readonly well: boolean; readonly says: string } {
  if (answer.ok) return { well: true, says: `Up since ${whenOf(answer.since)}. ${backupOf(answer.backup)}` }
  if (isUnreachable(answer)) return { well: false, says: 'Can’t be reached from this device. A lab you have open keeps working; saving waits until it is back.' }
  return { well: false, says: `Up, but: ${answer.problems.join(' ')}` }
}

export function Server() {
  const [answer, setAnswer] = useState<Answered<typeof show> | null>(null)

  useEffect(() => {
    let gone = false
    const ask = () => call(show, {}).then(answered => !gone && setAnswer(answered))
    ask()
    const timer = setInterval(ask, EVERY)
    return () => {
      gone = true
      clearInterval(timer)
    }
  }, [])

  const line = answer && lineOf(answer)
  return (
    <Item variant="outline" aria-live="polite">
      <ItemMedia>
        {line ? <span aria-hidden className={line.well ? 'size-2 rounded-full bg-green' : 'size-2 rounded-full bg-destructive'} /> : <Skeleton className="size-2 rounded-full" />}
      </ItemMedia>
      <ItemContent>
        <ItemTitle>brgv.io’s server</ItemTitle>
        {line ? <ItemDescription>{line.says}</ItemDescription> : <Skeleton className="h-4 w-56" />}
      </ItemContent>
    </Item>
  )
}
