/* The gallery of elements, the Elements tab of the lab's home: a card for each element of the kit, with a still of it
   alone, its name, one line on what it is, and its size; then a card for each element an agent is building, marked
   in progress, which shows by itself when the element is registered. One Bhargav approved a build of is made (W-047):
   its card is like the kit's, with a still of the approved build, and says when a newer build is in progress. Which
   build is made is said only on its page. A card opens the element's own page. */
import { useEffect, useState } from 'react'
import type { ElementInProgress, ElementMade } from '@brgv/api/elements'
import { metres, type Element3D } from '@brgv/loom'
import { UNIT } from '@brgv/motifs'
import { AspectRatio } from '@brgv/thread/ui/aspect-ratio'
import { Badge } from '@brgv/thread/ui/badge'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Skeleton } from '@brgv/thread/ui/skeleton'
import { useInProgress } from '../kit/in-progress.ts'
import { KIT, sizeLine } from '../kit/index.ts'
import { drawMade, madeBuildOf, useMade } from '../kit/made.ts'
import { madeStillOf, useStill } from '../kit/still.ts'
import type { Bounds } from '../frame/bounds.ts'
import { go } from '../route.ts'

/** The still at the top of an element's card, cut to the card's top corners as a world's is. */
function Still({ element }: { element: Element3D }) {
  return <Picture url={useStill(element)} name={element.name} />
}

/** A still: undefined while it is drawn, null when it could not be. */
function Picture({ url, name }: { url: string | null | undefined; name: string }) {
  return (
    <div className="overflow-hidden rounded-t-[inherit]">
      <AspectRatio ratio={16 / 10} className="bg-world-ground">
        {url ? (
          <img src={url} alt={`${name}, alone`} className="size-full object-cover" />
        ) : url === null ? (
          <div className="grid size-full place-items-center p-4 text-center">
            <p className="type-caption text-muted-foreground">The still can’t be drawn on this device.</p>
          </div>
        ) : (
          <Skeleton className="size-full rounded-none" />
        )}
      </AspectRatio>
    </div>
  )
}

function ElementTile({ element }: { element: Element3D }) {
  const open = () => go({ page: 'element', element: element.id })
  return (
    <Card
      role="link"
      tabIndex={0}
      aria-label={`Open ${element.name}`}
      onClick={open}
      onKeyDown={event => event.key === 'Enter' && open()}
      className="cursor-pointer pt-0 transition-colors hover:bg-muted/50"
    >
      <Still element={element} />
      <CardHeader>
        <CardTitle className="type-heading wrap-anywhere">{element.name}</CardTitle>
        <CardDescription className="line-clamp-2 wrap-anywhere">{element.says}</CardDescription>
      </CardHeader>
      <CardFooter>
        <p className="type-label text-muted-foreground uppercase">{sizeLine(element)}</p>
      </CardFooter>
    </Card>
  )
}

/** The card of an element an agent is building: where its still will be, its name with what it is now, and its one
 * line. */
function InProgressTile({ element }: { element: ElementInProgress }) {
  const open = () => go({ page: 'element', element: element.id })
  return (
    <Card
      role="link"
      tabIndex={0}
      aria-label={`Open ${element.name}, in progress`}
      onClick={open}
      onKeyDown={event => event.key === 'Enter' && open()}
      className="cursor-pointer pt-0 transition-colors hover:bg-muted/50"
    >
      <AspectRatio ratio={16 / 10}>
        <div className="size-full p-3">
          <div className="grid size-full place-items-center rounded-lg border border-dashed p-4 text-center">
            <p className="type-caption text-muted-foreground">Not made yet</p>
          </div>
        </div>
      </AspectRatio>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 type-heading wrap-anywhere">
          {element.name}
          <Badge variant="secondary">In progress</Badge>
        </CardTitle>
        <CardDescription className="line-clamp-2 wrap-anywhere">{element.says}</CardDescription>
      </CardHeader>
      <CardFooter>
        <p className="type-label text-muted-foreground uppercase">Being built</p>
      </CardFooter>
    </Card>
  )
}

/** A length in units, as the kit's size line says it, to the nearest 0.1. */
const units = (length: number) => metres(Math.round((length / UNIT) * 10) / 10)

/** A made element's size in one line, from the box its still fills: "1 × 1 × 2.4 units". */
const measuredLine = ({ min, max }: Bounds) => `${units(max.x - min.x)} × ${units(max.y - min.y)} × ${units(max.z - min.z)} units`

/** A made element's still, drawn from its approved build, and the box it fills: undefined while it is drawn. */
function useMadeStill(made: ElementMade): { url: string | null; bounds: Bounds | null } | undefined {
  const [still, setStill] = useState<{ url: string | null; bounds: Bounds | null } | undefined>(undefined)
  useEffect(() => {
    let gone = false
    setStill(undefined)
    void (async () => {
      const build = await madeBuildOf(made)
      const taken = build ? await madeStillOf(`${made.id}@${made.build}`, drawMade(build)) : { url: null, bounds: null }
      if (!gone) setStill(taken)
    })()
    return () => void (gone = true)
  }, [made.id, made.build])
  return still
}

/** The card of a made element (W-047), like the kit's: its still, its name, its one line and its size. When a newer
 * build is in progress, it says so. */
function MadeTile({ element, made }: { element: ElementInProgress; made: ElementMade }) {
  const open = () => go({ page: 'element', element: element.id })
  const still = useMadeStill(made)
  const newer = element.build > made.build
  return (
    <Card
      role="link"
      tabIndex={0}
      aria-label={`Open ${made.name}${newer ? ', with a newer build in progress' : ''}`}
      onClick={open}
      onKeyDown={event => event.key === 'Enter' && open()}
      className="cursor-pointer pt-0 transition-colors hover:bg-muted/50"
    >
      <Picture url={still && still.url} name={made.name} />
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 type-heading wrap-anywhere">
          {made.name}
          {newer && <Badge variant="secondary">Newer build in progress</Badge>}
        </CardTitle>
        <CardDescription className="line-clamp-2 wrap-anywhere">{made.says}</CardDescription>
      </CardHeader>
      <CardFooter>
        <p className="type-label text-muted-foreground uppercase">{still?.bounds ? measuredLine(still.bounds) : '\u00a0'}</p>
      </CardFooter>
    </Card>
  )
}

export function Elements() {
  const building = useInProgress()
  const { made } = useMade()
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {KIT.map(element => <ElementTile key={element.id} element={element} />)}
      {building.map(element => {
        const approved = made.get(element.id)
        return approved ? <MadeTile key={element.id} element={element} made={approved} /> : <InProgressTile key={element.id} element={element} />
      })}
    </div>
  )
}
