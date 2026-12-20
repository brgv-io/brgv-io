/* The page of an element an agent is building (W-036): its name, marked in progress, its one line, the family
   controls every element has (W-039), its own controls, and the frame, which draws the element as built so far. The page follows the agent: each time it sends the
   element's code, the controls and the frame are made again from it. The page keeps one set of values, which the
   controls show and the frame draws from. Code that cannot be loaded or drawn is said, and the last build that drew
   stays, with its own controls.

   Under its name, where it stands (W-047): not made yet, or made from the build Bhargav approved. Approve build N is
   his yes to the build the frame draws, which makes it the made element; it is there while the latest build drew and
   is not the made one. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ElementInProgress as Element, ElementMade } from '@brgv/api/elements'
import type { Scene3D } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import { Alert, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { Badge } from '@brgv/thread/ui/badge'
import { Button } from '@brgv/thread/ui/button'
import { Controls } from '@brgv/thread/ui/controls'
import { Skeleton } from '@brgv/thread/ui/skeleton'
import { Spinner } from '@brgv/thread/ui/spinner'
import { Workbench } from '@brgv/thread/ui/workbench'
import { ElementView } from '../frame/ElementView.tsx'
import { Frame } from '../frame/Frame.tsx'
import { fieldsOf, valuesFor, type Values } from '../kit/controls.ts'
import { useFamily } from '../kit/family.ts'
import { useBuilding, type Build, type Building } from '../kit/in-progress.ts'
import { approveBuild, useMade } from '../kit/made.ts'
import { whenOf } from '../when.ts'
import { ElementCrumbs, NoElement } from './ElementPage.tsx'
import { FamilyControls } from './FamilyControls.tsx'
import { SavedVersions } from './SavedVersions.tsx'

export function ElementInProgress({ id }: { id: string }) {
  const building = useBuilding(id)
  if (building.state === 'missing') return <NoElement title="No such element">The kit has no element called “{id}”, and none is being built under that name.</NoElement>
  if (building.state === 'unreachable') return <NoElement title="Can't reach brgv.io's server">The kit has no element called “{id}”. An element being built is kept on the server, so it can't be shown until the server is back.</NoElement>
  if (building.state === 'loading') {
    return (
      <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-8 sm:py-12" aria-label="Loading the element">
        <Skeleton className="aspect-video rounded-xl" />
      </main>
    )
  }
  return <Shown building={building} />
}

function Shown({ building }: { building: Extract<Building, { state: 'shown' }> }) {
  const { element, build } = building
  // The last build that drew, and the build that did not, with why.
  const [good, setGood] = useState<Build | null>(null)
  const [failed, setFailed] = useState<{ build: Build; problem: string } | null>(null)
  // A build that cannot be drawn is set aside for the last that could, until a newer one comes.
  const using = build && failed?.build === build && good && good !== build ? good : build

  const fields = useMemo(() => fieldsOf(using?.controls ?? {}), [using])
  const [kept, setKept] = useState<Values>({})
  const values = useMemo(() => valuesFor(fields, kept), [fields, kept])
  const draw = useMemo(() => using && ((scene: Scene3D) => using.draw(scene, values, colourOf)), [using, values])
  const family = useFamily()
  const drawn = useCallback((problem: string | null) => {
    if (!using) return
    if (problem !== null) return setFailed({ build: using, problem })
    setGood(using)
    setFailed(was => (was?.build === using ? null : was))
  }, [using])

  // Only the newest build's failure is said: one a newer build has replaced is over.
  const problem = building.problem ?? (failed?.build === build ? failed.problem : null)
  const stale = problem !== null && using !== null && using.number !== element.build
  const { made: allMade, put } = useMade()
  const made = allMade.get(element.id)
  // He approves only the latest build, and only once the frame has drawn it.
  const drewLatest = problem === null && using !== null && using.number === element.build && good === using

  const column = (
    <>
      <header>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="type-heading wrap-anywhere">{element.name}</h1>
          {made ? <Badge tone="green">Made</Badge> : <Badge variant="secondary">In progress</Badge>}
        </div>
        <p className="type-body wrap-anywhere text-muted-foreground">{element.says}</p>
      </header>
      <Approval element={element} made={made} drewLatest={drewLatest} onMade={put} />
      {problem !== null && (
        <Alert variant="destructive">
          <AlertTitle>{building.problem !== null ? 'The newest code can’t be loaded' : 'The newest code can’t be drawn'}</AlertTitle>
          <AlertDescription className="wrap-anywhere">
            {/[.!?]$/.test(problem) ? problem : `${problem}.`} {stale ? `The frame shows build ${using.number}, the last that drew.` : good ? 'The frame shows the last picture that drew.' : 'Nothing is drawn yet.'}
          </AlertDescription>
        </Alert>
      )}
      <SavedVersions
        element={element.id}
        name={element.name}
        fields={fields}
        values={values}
        look={family.look}
        onPick={(to, look) => {
          setKept(to)
          family.set(look)
        }}
      />
      <FamilyControls name={element.name} family={family} />
      <section aria-labelledby="element-controls" className="flex flex-col gap-3">
        <h2 id="element-controls" className="type-label text-muted-foreground uppercase">Controls</h2>
        {fields.length ? (
          <Controls label={`${element.name}’s controls`} fields={fields} values={values} onChange={(path, value) => setKept({ ...values, [path]: value })} onReset={() => setKept({})} />
        ) : (
          <p className="type-caption text-muted-foreground">No controls yet.</p>
        )}
      </section>
    </>
  )

  return (
    <Workbench side="right" lead={<ElementCrumbs name={element.name} />} controls={column}>
      <Frame title={element.name} drawing={`element ${element.id}, build ${using?.number ?? 0}`}>
        <ElementView label={`${element.name}, as built so far: ${element.says}`} draw={draw} look={family.look} onDrawn={drawn} />
        {!using && <p className="pointer-events-none absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">Nothing drawn yet.</p>}
      </Frame>
    </Workbench>
  )
}

/** Where the element stands, and his yes to its latest build: not made yet; made from the latest build; or made from
 * an older one, with the latest in progress. */
function Approval({ element, made, drewLatest, onMade }: { element: Element; made: ElementMade | undefined; drewLatest: boolean; onMade: (made: ElementMade) => void }) {
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState<readonly string[] | null>(null)
  // What was wrong with a yes is about the build it was given to: a newer build starts clean.
  useEffect(() => setProblems(null), [element.build])
  const current = made !== undefined && made.build === element.build
  const yes = async () => {
    setBusy(true)
    const answer = await approveBuild(element.id, element.build)
    setBusy(false)
    if (!answer.ok) return setProblems(answer.problems)
    setProblems(null)
    onMade(answer.made)
  }

  return (
    <section aria-labelledby="element-made" className="flex flex-col gap-3">
      <h2 id="element-made" className="type-label text-muted-foreground uppercase">Made</h2>
      <p role="status" className="type-body wrap-anywhere">
        {made
          ? `Made from build ${made.build}, which you approved ${whenOf(made.approvedAt)}.${current ? '' : ` Build ${element.build} is newer, and in progress until you approve it.`}`
          : element.build === 0
            ? 'Not made yet. Nothing is built yet to approve.'
            : 'Not made yet. Approving keeps the build the frame draws as the made element, for worlds to be built from.'}
      </p>
      {problems && (
        <Alert variant="destructive">
          <AlertTitle>The build wasn’t approved</AlertTitle>
          <AlertDescription className="wrap-anywhere">{problems.join(' ')}</AlertDescription>
        </Alert>
      )}
      {!current && element.build > 0 && (
        <Button className="self-start" disabled={busy || !drewLatest} onClick={() => void yes()}>
          {busy && <Spinner data-icon="inline-start" />}
          {busy ? 'Approving…' : `Approve build ${element.build}`}
        </Button>
      )}
      {!current && element.build > 0 && !drewLatest && !busy && <p className="type-caption text-muted-foreground">{`Build ${element.build} can be approved once the frame has drawn it.`}</p>}
    </section>
  )
}
