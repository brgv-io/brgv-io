/* The Rounds sheet (handoff, "Rounds and versions"): a Sheet from the side on a large screen, a Drawer from below on a
   phone. A world's rounds, newest first, each with its still, its name, who saved it (Bhargav, or the agent by its
   name), the step it was saved on, when, its Check numbers, and Open. A round made a version says so, and whether that
   version is on brgv.io. ⋯ holds Rename and "Make this vN", or, on a version, Copy ship command. */
import type { ReactNode } from 'react'
import { Ellipsis, ImageOff } from 'lucide-react'
import type { RoundSummary } from '@brgv/api/rounds'
import type { Version } from '@brgv/api/versions'
import { STEPS } from '@brgv/world'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { Badge } from '@brgv/thread/ui/badge'
import { Button } from '@brgv/thread/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@brgv/thread/ui/drawer'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@brgv/thread/ui/dropdown-menu'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@brgv/thread/ui/empty'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@brgv/thread/ui/item'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@brgv/thread/ui/sheet'
import { Skeleton } from '@brgv/thread/ui/skeleton'
import { Spinner } from '@brgv/thread/ui/spinner'
import { useIsMobile } from '@brgv/thread/hooks/use-mobile'
import { trianglesOf } from '../frame/frames.ts'
import { usePicture } from '../pictures.ts'
import { timeOf, whenOf } from '../when.ts'
import { askRename, copy, makeVersion, openRound } from './actions.ts'
import type { Rounds, RoundsState } from './rounds.ts'
import { shipCommand, versionLabel } from './versions.ts'

const stepTitle = (step: string) => STEPS.find(each => each.value === step)?.title ?? step

function Still({ name, round }: { name: string | null; round: string }) {
  const url = usePicture(name)
  return (
    <ItemMedia variant="image" className="h-10 w-16 bg-muted">
      {url ? <img src={url} alt={`${round}, from above`} /> : url === undefined ? <Skeleton className="size-full" /> : <ImageOff aria-label={name ? 'The still can’t be shown now' : 'No still yet'} className="size-4 text-muted-foreground" />}
    </ItemMedia>
  )
}

interface RowProps {
  readonly rounds: Rounds
  readonly round: RoundSummary
  readonly versions: readonly Version[]
  readonly next: number
  readonly busy: boolean
  readonly startedHere: boolean
  readonly onOpened: () => void
}

function RoundRow({ rounds, round, versions, next, busy, startedHere, onOpened }: RowProps) {
  const check = round.check
  return (
    <Item variant="outline" className="flex-nowrap items-start">
      <Still name={round.still} round={round.name} />
      <ItemContent className="min-w-0">
        <ItemTitle className="flex-wrap wrap-anywhere">
          {round.name}
          {versions.map(version => (
            <Badge key={version.number} variant={version.shipping === 'shipped' ? 'default' : 'secondary'}>{versionLabel(version)}</Badge>
          ))}
          {startedHere && <Badge variant="outline">draft started here</Badge>}
        </ItemTitle>
        <ItemDescription>{[round.savedBy, stepTitle(round.step), whenOf(round.savedAt)].join(' · ')}</ItemDescription>
        {check && <ItemDescription className="type-caption">{`Check · ${Math.round(check.fps)} fps · ${trianglesOf(check.triangles)} · ${check.device}`}</ItemDescription>}
      </ItemContent>
      <ItemActions>
        <Button variant="outline" size="sm" disabled={busy} onClick={() => (onOpened(), void openRound(rounds, round))}>Open</Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`More for ${round.name}`}>
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => askRename(rounds.world, round)}>Rename</DropdownMenuItem>
            {versions.length === 0 && <DropdownMenuItem onSelect={() => void makeVersion(rounds, round)}>{`Make this v${next}`}</DropdownMenuItem>}
            {versions.map(version =>
              version.shipping !== 'not shipped' && version.pullRequest
                ? <DropdownMenuItem key={version.number} onSelect={() => void copy(version.pullRequest!)}>{`Copy v${version.number}'s pull request link`}</DropdownMenuItem>
                : <DropdownMenuItem key={version.number} onSelect={() => void copy(shipCommand(rounds.world, version.number))}>Copy ship command</DropdownMenuItem>,
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </ItemActions>
    </Item>
  )
}

function RoundsList({ rounds, state, onOpened }: { rounds: Rounds; state: RoundsState; onOpened: () => void }) {
  const base = rounds.draft.state.base
  const next = rounds.nextVersion()
  return (
    <div className="flex flex-col gap-3">
      {state.reachable === false && (
        <Alert>
          <AlertTitle>Can't reach brgv.io's server</AlertTitle>
          <AlertDescription>{`${state.listedAt ? `These are the rounds as of ${timeOf(state.listedAt)}.` : 'No list of rounds was had yet.'} Opening one, renaming one and making a version wait until it is back.`}</AlertDescription>
        </Alert>
      )}
      {state.reachable !== false && state.refused.rounds && (
        <Alert variant="destructive">
          <AlertTitle>The rounds can't be listed</AlertTitle>
          <AlertDescription>{`${state.refused.rounds.join(' ')} ${state.listedAt ? `These are the rounds as of ${timeOf(state.listedAt)}.` : 'No list of rounds was had yet.'}`}</AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={() => void rounds.refresh()}>Try again</Button>
          </AlertAction>
        </Alert>
      )}
      {state.reachable !== false && state.refused.versions && (
        <Alert variant="destructive">
          <AlertTitle>The versions can't be listed</AlertTitle>
          <AlertDescription>{`${state.refused.versions.join(' ')} The versions shown may be out of date.`}</AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={() => void rounds.refresh()}>Try again</Button>
          </AlertAction>
        </Alert>
      )}
      {state.busy && (
        <p role="status" className="type-caption flex items-center gap-1.5 text-muted-foreground">
          <Spinner className="size-3.5" />
          {state.busy === 'saving' ? 'Saving a round…' : 'Opening a round…'}
        </p>
      )}
      {state.rounds === null && state.reachable !== false && !state.refused.rounds && (
        <div className="flex flex-col gap-2" aria-label="Loading the rounds">
          {[0, 1, 2].map(i => <Skeleton key={i} className="h-16 w-full rounded-lg" />)}
        </div>
      )}
      {state.rounds?.length === 0 && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No rounds yet</EmptyTitle>
            <EmptyDescription>Save round keeps the draft as this world's first round.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {!!state.rounds?.length && (
        <ItemGroup className="gap-2">
          {state.rounds.map(round => (
            <RoundRow
              key={round.id}
              rounds={rounds}
              round={round}
              versions={state.versions.filter(version => version.round === round.id)}
              next={next}
              busy={state.busy !== null}
              startedHere={base?.id === round.id}
              onOpened={onOpened}
            />
          ))}
        </ItemGroup>
      )}
    </div>
  )
}

export interface RoundsSheetProps {
  readonly name: string
  readonly rounds: Rounds
  readonly state: RoundsState
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
}

const ABOUT = 'Newest first. A version (v1, v2) is a round you promoted; the site shows a version, never a round.'
const SHIPPING = (world: string) => `A version reaches brgv.io once it is shipped: ${shipCommand(world, 1).replace(/1$/, 'N')} opens a pull request you merge. ⋯ on a version copies it.`

export function RoundsSheet({ name, rounds, state, open, onOpenChange }: RoundsSheetProps) {
  const phone = useIsMobile()
  const list: ReactNode = <RoundsList rounds={rounds} state={state} onOpened={() => onOpenChange(false)} />
  if (phone) {
    return (
      <Drawer open={open} onOpenChange={onOpenChange}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle className="wrap-anywhere">{`Rounds of ${name}`}</DrawerTitle>
            <DrawerDescription>{ABOUT}</DrawerDescription>
          </DrawerHeader>
          <div className="overflow-y-auto px-4 pb-4">{list}</div>
        </DrawerContent>
      </Drawer>
    )
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="data-[side=right]:sm:max-w-lg">
        <SheetHeader className="pr-12">
          <SheetTitle className="wrap-anywhere">{`Rounds of ${name}`}</SheetTitle>
          <SheetDescription>{ABOUT}</SheetDescription>
          <SheetDescription className="type-caption">{SHIPPING(rounds.world)}</SheetDescription>
        </SheetHeader>
        <ScrollArea className="min-h-0 flex-1 px-4 pb-4">{list}</ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
