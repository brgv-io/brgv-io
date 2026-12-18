/* The lab's home, in two tabs. Worlds is the Gallery: every world, the one changed last first, each as a card with its
   top-view still, its name, the first line of its description, how far it is and when it last changed. When the server
   can't be reached, it shows the worlds as they were when it last could, and says so. Elements is the gallery of
   elements (`Elements.tsx`). Which tab is open is in the address, so a reload comes back to it. */
import { useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { list, type WorldCard } from '@brgv/api/worlds'
import { stepLine } from '@brgv/world'
import { Alert, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { AspectRatio } from '@brgv/thread/ui/aspect-ratio'
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage } from '@brgv/thread/ui/breadcrumb'
import { Button } from '@brgv/thread/ui/button'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '@brgv/thread/ui/empty'
import { Skeleton } from '@brgv/thread/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@brgv/thread/ui/tabs'
import { Tooltip, TooltipContent, TooltipTrigger } from '@brgv/thread/ui/tooltip'
import { hostOf } from '../host.ts'
import { keep, kept } from '../kept.ts'
import { usePicture } from '../pictures.ts'
import { go } from '../route.ts'
import { call, isUnreachable } from '../server/index.ts'
import { timeOf, whenOf } from '../when.ts'
import { Elements } from './Elements.tsx'
import { HomeCrumb } from './HomeCrumb.tsx'

/** The still at the top of a world's card. It takes the card's top corners and is cut to them, as thread does for a
 * picture that leads a card; AspectRatio's own wrapper would otherwise leave them square. */
function Still({ name, world }: { name: string | null; world: string }) {
  const url = usePicture(name)
  return (
    <div className="overflow-hidden rounded-t-[inherit]">
      <AspectRatio ratio={16 / 10} className="bg-muted">
        {url ? (
          <img src={url} alt={`${world} from above`} className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center p-4 text-center">
            <p className="type-caption text-muted-foreground">{name ? 'The still can’t be shown now.' : 'No still yet: one is drawn when a round is saved.'}</p>
          </div>
        )}
      </AspectRatio>
    </div>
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
      <CardFooter className="flex flex-col items-start gap-1">
        <p className="type-label text-muted-foreground uppercase">{stepLine(world.step)}</p>
        <p className="type-caption text-muted-foreground">Changed {whenOf(world.changedAt)}</p>
      </CardFooter>
    </Card>
  )
}

/** The Worlds tab: the worlds, or why they can't be listed. */
function Worlds() {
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
        keep(answer.worlds)
      } else if (isUnreachable(answer)) {
        const last = kept()
        setWorlds(last?.worlds ?? [])
        setOffline(last?.at ?? '')
      } else setProblems(answer.problems)
    })
    return () => void (gone = true)
  }, [])

  return (
    <>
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
    </>
  )
}

export type HomeTab = 'worlds' | 'elements'

export function Gallery({ tab }: { tab: HomeTab }) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-8 sm:py-12">
      <div className="flex flex-col gap-4">
        {hostOf() && (
          <Breadcrumb>
            <BreadcrumbList>
              <HomeCrumb />
              <BreadcrumbItem>
                <BreadcrumbPage>World lab</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        )}
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="type-title">World lab</h1>
            <p className="type-body text-muted-foreground">Every world, and every element worlds are built from.</p>
          </div>
          {tab === 'worlds' ? (
            <Button onClick={() => go({ page: 'new' })}>
              <Plus data-icon="inline-start" />
              New world
            </Button>
          ) : (
            // Asking is agreed, and how it works is not designed yet: the button holds its place until it is.
            <Tooltip>
              <TooltipTrigger asChild>
                <span tabIndex={0} className="rounded-(--control-radius)">
                  <Button disabled>
                    <Plus data-icon="inline-start" />
                    Ask for an element
                  </Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>Asking for an element is not designed yet.</TooltipContent>
            </Tooltip>
          )}
        </header>
      </div>

      <Tabs value={tab} onValueChange={next => go({ page: next === 'elements' ? 'elements' : 'gallery' })} className="gap-8">
        <TabsList>
          <TabsTrigger value="worlds">Worlds</TabsTrigger>
          <TabsTrigger value="elements">Elements</TabsTrigger>
        </TabsList>
        <TabsContent value="worlds" className="flex flex-col gap-8">
          <Worlds />
        </TabsContent>
        <TabsContent value="elements">
          <Elements />
        </TabsContent>
      </Tabs>
    </main>
  )
}
