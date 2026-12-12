/* The Gallery: every world, the one changed last first, each as a card with its top-view still, its name, the first
   line of its description, how far it is and when it last changed. When the server can't be reached, it shows the
   worlds as they were when it last could, and says so. */
import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { list, type WorldCard } from '@brgv/api/worlds'
import { stepLine } from '@brgv/world'
import { Alert, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { AspectRatio } from '@brgv/thread/ui/aspect-ratio'
import { Button } from '@brgv/thread/ui/button'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@brgv/thread/ui/empty'
import { Skeleton } from '@brgv/thread/ui/skeleton'
import { usePicture } from '../pictures.ts'
import { go } from '../route.ts'
import { call, isUnreachable } from '../server/index.ts'
import { timeOf, whenOf } from '../when.ts'

/** The last list the server gave, kept on this device to show when it can't be reached. */
const KEPT = 'brgv-lab:gallery'
interface Kept {
  readonly worlds: WorldCard[]
  readonly at: string
}

function kept(): Kept | null {
  try {
    const text = localStorage.getItem(KEPT)
    return text ? (JSON.parse(text) as Kept) : null
  } catch {
    return null
  }
}

function Still({ name, world }: { name: string | null; world: string }) {
  const url = usePicture(name)
  return (
    <AspectRatio ratio={16 / 10} className="overflow-hidden bg-muted">
      {url ? (
        <img src={url} alt={`${world} from above`} className="size-full object-cover" />
      ) : (
        <div className="grid size-full place-items-center p-4 text-center">
          <p className="type-caption text-muted-foreground">{name ? 'The still can’t be shown now.' : 'No still yet: one is drawn when a round is saved.'}</p>
        </div>
      )}
    </AspectRatio>
  )
}

function WorldTile({ world }: { world: WorldCard }) {
  const open = () => go({ page: 'world', world: world.id })
  return (
    <Card
      role="link"
      tabIndex={0}
      aria-label={`Open ${world.name}`}
      onClick={open}
      onKeyDown={event => event.key === 'Enter' && open()}
      className="cursor-pointer pt-0 transition-colors hover:bg-muted/50"
    >
      <Still name={world.still} world={world.name} />
      <CardHeader>
        <CardTitle className="type-heading wrap-anywhere">{world.name}</CardTitle>
        {world.line && <CardDescription className="line-clamp-2 wrap-anywhere">{world.line}</CardDescription>}
      </CardHeader>
      <CardFooter className="flex flex-col items-start gap-1 border-t py-3">
        <p className="type-label text-muted-foreground uppercase">{stepLine(world.step)}</p>
        <p className="type-caption text-muted-foreground">Changed {whenOf(world.changedAt)}</p>
      </CardFooter>
    </Card>
  )
}

export function Gallery() {
  const [worlds, setWorlds] = useState<WorldCard[] | null>(null)
  const [offline, setOffline] = useState<string | null>(null)
  const [problems, setProblems] = useState<readonly string[] | null>(null)

  useEffect(() => {
    let gone = false
    call(list, {}).then(answer => {
      if (gone) return
      if (answer.ok) {
        setWorlds(answer.worlds)
        setOffline(null)
        try {
          localStorage.setItem(KEPT, JSON.stringify({ worlds: answer.worlds, at: new Date().toISOString() } satisfies Kept))
        } catch {
          // Not kept: the list still shows.
        }
      } else if (isUnreachable(answer)) {
        const last = kept()
        setWorlds(last?.worlds ?? [])
        setOffline(last?.at ?? '')
      } else setProblems(answer.problems)
    })
    return () => void (gone = true)
  }, [])

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-8 sm:py-12">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="type-title">World lab</h1>
          <p className="type-body text-muted-foreground">Every world, from its brief to its check.</p>
        </div>
        <Button onClick={() => go({ page: 'new' })}>
          <Plus data-icon="inline-start" />
          New world
        </Button>
      </header>

      {offline !== null && (
        <Alert>
          <AlertTitle>Can't reach brgv.io's server</AlertTitle>
          <AlertDescription>
            {offline ? `Showing your worlds as of ${timeOf(offline)}.` : 'No list of your worlds is kept on this device yet.'} A world you have open keeps working; saving waits until the server is back.
          </AlertDescription>
        </Alert>
      )}
      {problems && (
        <Alert variant="destructive">
          <AlertTitle>The worlds can't be listed</AlertTitle>
          <AlertDescription>{problems.join(' ')}</AlertDescription>
        </Alert>
      )}

      {worlds === null && !problems && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading the worlds">
          {[0, 1, 2].map(i => <Skeleton key={i} className="aspect-4/3 rounded-xl" />)}
        </div>
      )}
      {worlds?.length === 0 && offline === null && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No worlds yet</EmptyTitle>
            <EmptyDescription>A world starts with its Brief: what it is, what it means, and the pictures it is made to look like.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => go({ page: 'new' })}>
              <Plus data-icon="inline-start" />
              New world
            </Button>
          </EmptyContent>
        </Empty>
      )}
      {!!worlds?.length && (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {worlds.map(world => <WorldTile key={world.id} world={world} />)}
        </div>
      )}
    </main>
  )
}
