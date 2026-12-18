/* What the lab says about itself on its card on the control center's Home: how many worlds there are and when one last
   changed. When the server can't be reached it gives the count the Gallery last saw, and when, or, with nothing kept,
   that it can't count them. */
import { useEffect, useState } from 'react'
import { list, type WorldCard } from '@brgv/api/worlds'
import { Skeleton } from '@brgv/thread/ui/skeleton'
import { keep, kept } from './kept.ts'
import { call, isUnreachable } from './server/index.ts'
import { whenOf } from './when.ts'

type Seen =
  | { readonly state: 'loading' }
  | { readonly state: 'listed'; readonly worlds: WorldCard[] }
  | { readonly state: 'kept'; readonly worlds: WorldCard[]; readonly at: string }
  | { readonly state: 'none' }

const counted = (worlds: WorldCard[]) => `${worlds.length} ${worlds.length === 1 ? 'world' : 'worlds'}`

/** The newest change among the worlds. */
const lastOf = (worlds: WorldCard[]) => worlds.reduce((last, world) => (world.changedAt > last ? world.changedAt : last), worlds[0]!.changedAt)

export function Summary() {
  const [seen, setSeen] = useState<Seen>({ state: 'loading' })

  useEffect(() => {
    let gone = false
    call(list, {}).then(answer => {
      if (gone) return
      if (answer.ok) {
        keep(answer.worlds)
        setSeen({ state: 'listed', worlds: answer.worlds })
      } else if (isUnreachable(answer)) {
        const last = kept()
        setSeen(last ? { state: 'kept', worlds: last.worlds, at: last.at } : { state: 'none' })
      } else setSeen({ state: 'none' })
    })
    return () => void (gone = true)
  }, [])

  if (seen.state === 'loading') return <Skeleton className="h-4 w-40" />
  if (seen.state === 'none') return <p className="type-caption text-muted-foreground">Not counted while the server is away</p>
  if (seen.state === 'kept') return <p className="type-caption text-muted-foreground">{counted(seen.worlds)}, as of {whenOf(seen.at)}</p>
  if (seen.worlds.length === 0) return <p className="type-caption text-muted-foreground">No worlds yet</p>
  return <p className="type-caption text-muted-foreground">{counted(seen.worlds)} · changed {whenOf(lastOf(seen.worlds))}</p>
}
