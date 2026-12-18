/* A world's page: the Workbench mirrored, its column at the left and the frame at the right. The column leads with the
   title row (the way back, undo and redo, Plan, Rounds and Save round) and the world's five steps, of which Brief and
   Terrain are built; then what went wrong, if anything did (a newer round, the server out of reach), and the step's own
   column. The frame shows the Brief's board, or Terrain drawn. */
import { useCallback, useEffect, useState } from 'react'
import { Grid3x3, History, Redo2, Undo2 } from 'lucide-react'
import { add, remove } from '@brgv/api/references'
import { World, show, type SavedBrief } from '@brgv/api/worlds'
import { STEPS, type StepName } from '@brgv/world'
import { Alert, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@brgv/thread/ui/breadcrumb'
import { Button } from '@brgv/thread/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@brgv/thread/ui/empty'
import { Skeleton } from '@brgv/thread/ui/skeleton'
import { Spinner } from '@brgv/thread/ui/spinner'
import { Stepper } from '@brgv/thread/ui/stepper'
import { Tooltip, TooltipContent, TooltipTrigger } from '@brgv/thread/ui/tooltip'
import { Workbench } from '@brgv/thread/ui/workbench'
import { Board } from '../frame/Board.tsx'
import { Frame } from '../frame/Frame.tsx'
import { WorldView } from '../frame/WorldView.tsx'
import { versionOf } from '../library/index.ts'
import { pictureOf } from '../pictures.ts'
import { usePlan } from '../plans/index.ts'
import { go, hashOf, type Route } from '../route.ts'
import { call, isUnreachable, PICTURE_WAIT } from '../server/index.ts'
import { timeOf } from '../when.ts'
import { saveRound } from '../rounds/actions.ts'
import { startDraft, useRounds } from '../rounds/index.ts'
import { NewerRound } from '../rounds/NewerRound.tsx'
import { RoundsSheet } from '../rounds/RoundsSheet.tsx'
import { BriefColumn } from './Brief.tsx'
import { ElementColumn, FIRST_VIEW, pickedIn, type ElementView } from './Element.tsx'
import { HomeCrumb } from './HomeCrumb.tsx'
import { labelIn, TerrainColumn } from './Terrain.tsx'
import { useDraft, type DraftOf } from './useDraft.ts'

const STEP_LIST = STEPS.map(step => ({ ...step, controls: [] }))
/** The steps not built yet: they show, marked next, and can't be gone to. */
const SOON: StepName[] = ['stations', 'path', 'camera']

/** The world as the server last showed it, kept on this device, so a world opens while the server can't be reached. */
const KEPT = (id: string) => `brgv-lab:world:${id}`
function keep(world: World) {
  try {
    localStorage.setItem(KEPT(world.id), JSON.stringify({ world, at: new Date().toISOString() }))
  } catch {
    // Not kept: the page still works.
  }
}
function kept(id: string): { world: World; at: string } | null {
  try {
    const text = localStorage.getItem(KEPT(id))
    const stored = text ? (JSON.parse(text) as { world?: unknown; at?: unknown }) : null
    const world = World.safeParse(stored?.world)
    return world.success && typeof stored?.at === 'string' ? { world: world.data, at: stored.at } : null
  } catch {
    return null
  }
}

type Loaded = { state: 'loading' } | { state: 'open'; world: World; offline?: string } | { state: 'refused'; problems: readonly string[] }

/** What the Check line says draws the frame. */
const DRAWING = '@brgv/world/draw'

export function WorldPage({ route }: { route: Extract<Route, { page: 'world' }> }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
  useEffect(() => {
    let gone = false
    call(show, { world: route.world }).then(async answer => {
      if (gone) return
      if (answer.ok) {
        keep(answer.world)
        await startDraft(answer.world.id)
        return void (!gone && setLoaded({ state: 'open', world: answer.world }))
      }
      const last = isUnreachable(answer) ? kept(route.world) : null
      if (last) await startDraft(last.world.id)
      if (gone) return
      setLoaded(last ? { state: 'open', world: last.world, offline: last.at } : { state: 'refused', problems: isUnreachable(answer) ? ["Can't reach brgv.io's server, and this world has not been opened on this device before."] : answer.problems })
    })
    return () => void (gone = true)
  }, [route.world])

  if (loaded.state === 'loading') {
    return (
      <div className="flex flex-col gap-4 p-8" aria-label="Opening the world">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    )
  }
  if (loaded.state === 'refused') {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-12">
        <Alert variant="destructive">
          <AlertTitle>The world can't be opened</AlertTitle>
          <AlertDescription>{loaded.problems.join(' ')}</AlertDescription>
        </Alert>
        <Button variant="outline" className="self-start" onClick={() => go({ page: 'gallery' })}>Back to the worlds</Button>
      </main>
    )
  }
  return <Opened world={loaded.world} offline={loaded.offline} route={route} />
}

function Opened({ world, offline, route }: { world: World; offline?: string; route: Extract<Route, { page: 'world' }> }) {
  const [brief, setBrief] = useState<SavedBrief>(world.brief)
  const draft = useDraft(world.id)
  const { rounds, state: roundsState, newer } = useRounds(world.id)
  // A plan an agent registered waits for his yes on the plan's own page (W-043): the dot says one is waiting.
  const { planned } = usePlan(world.id)
  const waiting = planned.state === 'shown' && planned.plan !== null && planned.plan.approvedAt === null
  const [sheet, setSheet] = useState(false)
  const [triangles, setTriangles] = useState<number | null>(null)
  const [views, setViews] = useState<Record<number, ElementView>>({})
  const [adding, setAdding] = useState(0)
  const [pictureProblems, setPictureProblems] = useState<string[]>([])

  const step: StepName = route.step === 'brief' ? 'brief' : 'terrain'
  const element = step === 'terrain' && route.element !== undefined && route.element < draft.record.terrain.length ? route.element : undefined
  const goStep = (next: StepName) => go({ page: 'world', world: world.id, step: next })
  const open = (at: number) => go({ page: 'world', world: world.id, step: 'terrain', element: at })

  /** A newer Brief from the server takes the place of the one shown; an older one, arriving late, does not. */
  const onBrief = useCallback((next: SavedBrief) => setBrief(now => (next.revision >= now.revision ? next : now)), [])

  const addPictures = async (files: File[]) => {
    setAdding(n => n + files.length)
    for (const file of files) {
      const read = await pictureOf(file)
      const answer = read.ok ? await call(add, { world: world.id, picture: read.picture }, PICTURE_WAIT) : null
      if (!read.ok) setPictureProblems(now => [...now, read.problem])
      else if (answer && !answer.ok) setPictureProblems(now => [...now, `${file.name} wasn't added: ${answer.problems.join(' ')}`])
      else if (answer?.ok) onBrief(answer.brief)
      setAdding(n => n - 1)
    }
  }
  const removePicture = async (name: string) => {
    const answer = await call(remove, { world: world.id, picture: name })
    if (answer.ok) onBrief(answer.brief)
    else setPictureProblems(now => [...now, `The picture wasn't taken out: ${answer.problems.join(' ')}`])
  }

  useUndoKeys(draft)

  // What a viewer chose for each element is kept by its place in Terrain, so it goes when the places change.
  const places = draft.record.terrain.map(each => each.element).join(' ')
  useEffect(() => setViews({}), [places])

  const view = element !== undefined ? (views[element] ?? FIRST_VIEW) : undefined
  const lead = (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Breadcrumb>
          <BreadcrumbList>
            <HomeCrumb />
            <BreadcrumbItem>
              <BreadcrumbLink href={hashOf({ page: 'gallery' })}>World lab</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator />
            <BreadcrumbItem>
              <BreadcrumbPage className="wrap-anywhere">{brief.name}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
        <div className="flex flex-wrap items-center gap-1">
          <Button variant="ghost" size="icon-sm" aria-label="Undo" disabled={!draft.canUndo} onClick={draft.undo}><Undo2 /></Button>
          <Button variant="ghost" size="icon-sm" aria-label="Redo" disabled={!draft.canRedo} onClick={draft.redo}><Redo2 /></Button>
          <Button variant="outline" size="sm" aria-label={waiting ? 'Plan, with a plan waiting for your yes' : 'Plan'} onClick={() => go({ page: 'world', world: world.id, plan: true })}>
            <Grid3x3 data-icon="inline-start" />
            Plan
            <Dot shown={waiting} />
          </Button>
          <Button variant="outline" size="sm" aria-label={newer ? 'Rounds, with a newer round' : 'Rounds'} onClick={() => setSheet(true)}>
            <History data-icon="inline-start" />
            Rounds
            <Dot shown={!!newer} />
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={draft.changed ? -1 : 0} className="flex">
                <Button size="sm" aria-label={draft.changed ? 'Save round, with changes no round holds' : 'Save round'} disabled={!draft.changed || roundsState.busy !== null} onClick={() => void saveRound(rounds)}>
                  {roundsState.busy === 'saving' && <Spinner data-icon="inline-start" />}
                  {roundsState.busy === 'saving' ? 'Saving…' : 'Save round'}
                  {roundsState.busy !== 'saving' && <Dot shown={draft.changed} />}
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>
              {draft.changed
                ? 'Keeps the whole world as a round, named from what changed, with a still and this device’s Check numbers.'
                : draft.base ? `Nothing to save: the draft is as “${draft.base.name}” left it.` : 'Nothing to save yet: add an element to Terrain first.'}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
      <Stepper steps={STEP_LIST} at={STEPS.findIndex(each => each.value === step)} onStep={at => goStep(STEPS[at]!.value)} dense soon={SOON} />
      {(offline || roundsState.reachable === false) && (
        <Alert>
          <AlertTitle>Can't reach brgv.io's server</AlertTitle>
          <AlertDescription>{`${offline ? `This is the world as of ${timeOf(offline)}. ` : ''}Terrain keeps working and its draft is kept on this device. Saving a round waits until the server is back; the Brief is saved when it is.`}</AlertDescription>
        </Alert>
      )}
      {newer && <NewerRound rounds={rounds} newer={newer} changed={draft.changed} busy={roundsState.busy !== null} />}
      {draft.problems && (
        <Alert variant="destructive">
          <AlertTitle>The draft on this device can't be read</AlertTitle>
          <AlertDescription>{`${draft.problems.join(' ')} Terrain starts empty; the stored draft stays until the first change.`}</AlertDescription>
        </Alert>
      )}
      {!draft.kept && (
        <Alert variant="destructive">
          <AlertTitle>The draft isn't being kept</AlertTitle>
          <AlertDescription>This device's storage refused the last change, so quitting now would lose it.</AlertDescription>
        </Alert>
      )}
    </div>
  )

  let column
  let frame
  if (step === 'brief') {
    column = <BriefColumn world={world.id} brief={brief} onBrief={onBrief} pictureProblems={pictureProblems} onPictureProblemsSeen={() => setPictureProblems([])} />
    frame = <Board name={brief.name} description={brief.description} references={brief.references} adding={adding} onAdd={addPictures} onRemove={removePicture} />
  } else if (element !== undefined && view) {
    const label = labelIn(draft.record, element)
    const version = versionOf(draft.record.terrain[element]!)
    const stage = version ? Math.min(view.stage, version.stages.length - 1) : 0
    const picked = version ? pickedIn(version, stage, view) : undefined
    column = (
      <ElementColumn
        record={draft.record}
        at={element}
        view={view}
        onView={next => setViews(now => ({ ...now, [element]: next }))}
        change={draft.change}
        onOpen={open}
        onBack={() => goStep('terrain')}
      />
    )
    frame = (
      <Frame title={[brief.name, 'Terrain', label, version?.stages[stage]!.title].filter(Boolean).join(' · ')} drawing={DRAWING} triangles={version ? triangles : null}>
        {version ? (
          // At its last stage the element is seen in the whole of Terrain; before that, by itself, made that far.
          <WorldView record={draft.record} shown={{ at: element, stage: version.stages[stage]!.value }} {...(picked !== undefined ? { picked } : {})} label={`${label}, at its ${version.stages[stage]!.title} stage`} onTriangles={setTriangles} />
        ) : null}
      </Frame>
    )
  } else {
    column = <TerrainColumn record={draft.record} change={draft.change} onOpen={open} onRemoved={() => setViews({})} />
    frame = (
      <Frame title={`${brief.name} · Terrain`} drawing={DRAWING} triangles={draft.record.terrain.length > 0 ? triangles : null}>
        {draft.record.terrain.length > 0 ? (
          <WorldView record={draft.record} label={`${brief.name}'s Terrain`} onTriangles={setTriangles} />
        ) : (
          <Empty className="size-full">
            <EmptyHeader>
              <EmptyTitle>Nothing to draw yet</EmptyTitle>
              <EmptyDescription>Terrain is drawn here as its elements are added.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </Frame>
    )
  }

  return (
    <>
      <Workbench side="right" lead={lead} controls={column}>
        {frame}
      </Workbench>
      <RoundsSheet name={brief.name} rounds={rounds} state={roundsState} open={sheet} onOpenChange={setSheet} />
    </>
  )
}

/** ⌘Z and ⇧⌘Z undo and redo the draft, except while typing, where they undo the typing. */
/** The dot on Plan (a plan waiting for his yes), on Rounds (a newer round) and on Save round (changes no round holds). Its room is kept when it is hidden,
 * so the title row doesn't move as it comes and goes. */
function Dot({ shown }: { shown: boolean }) {
  return <span aria-hidden className={shown ? 'size-1.5 rounded-full bg-current' : 'invisible size-1.5'} />
}

function useUndoKeys(draft: DraftOf) {
  const { undo, redo } = draft
  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable]')) return
      event.preventDefault()
      if (event.shiftKey) redo()
      else undo()
    }
    addEventListener('keydown', pressed)
    return () => removeEventListener('keydown', pressed)
  }, [undo, redo])
}
