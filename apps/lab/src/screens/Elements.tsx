/* The gallery of elements, the Elements tab of the lab's home: a card for each element of the kit, with a still of it
   alone, its name, one line on what it is, and its size; then a card for each element an agent is building, marked
   in progress, which shows by itself when the element is registered. A card opens the element's own page. */
import type { ElementInProgress } from '@brgv/api/elements'
import type { Element3D } from '@brgv/loom'
import { AspectRatio } from '@brgv/thread/ui/aspect-ratio'
import { Badge } from '@brgv/thread/ui/badge'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Skeleton } from '@brgv/thread/ui/skeleton'
import { useInProgress } from '../kit/in-progress.ts'
import { KIT, sizeLine } from '../kit/index.ts'
import { useStill } from '../kit/still.ts'
import { go } from '../route.ts'

/** The still at the top of an element's card, cut to the card's top corners as a world's is. */
function Still({ element }: { element: Element3D }) {
  const url = useStill(element)
  return (
    <div className="overflow-hidden rounded-t-[inherit]">
      <AspectRatio ratio={16 / 10} className="bg-world-ground">
        {url ? (
          <img src={url} alt={`${element.name}, alone`} className="size-full object-cover" />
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

export function Elements() {
  const building = useInProgress()
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {KIT.map(element => <ElementTile key={element.id} element={element} />)}
      {building.map(element => <InProgressTile key={element.id} element={element} />)}
    </div>
  )
}
