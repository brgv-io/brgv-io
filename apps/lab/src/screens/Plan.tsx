/* A world's plan, on the world's own page (W-040 to W-044). Bhargav says what he wants in words, to an agent; the
   agent registers a plan, and it shows here for his yes. The column says what the plan is: what he said, with the
   Brief's pictures as his inspirations; the floor's size, read and never set; the elements, each marked as one the kit
   has or one to build; and what the agent assumed. The frame draws it, live. Approve plan is his yes to this plan of
   how the world looks, and to nothing else. To change the plan he says so in words, and the agent registers it again:
   nothing here is filled in. */
import { useEffect, useState } from 'react'
import { show, type World } from '@brgv/api/worlds'
import type { Plan } from '@brgv/api/plans'
import { Alert, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { Attachment, AttachmentMedia } from '@brgv/thread/ui/attachment'
import { Badge } from '@brgv/thread/ui/badge'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@brgv/thread/ui/breadcrumb'
import { Button } from '@brgv/thread/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@brgv/thread/ui/empty'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemTitle } from '@brgv/thread/ui/item'
import { Skeleton } from '@brgv/thread/ui/skeleton'
import { Spinner } from '@brgv/thread/ui/spinner'
import { Workbench } from '@brgv/thread/ui/workbench'
import { Frame } from '../frame/Frame.tsx'
import { PlanView } from '../frame/PlanView.tsx'
import { usePicture } from '../pictures.ts'
import { isOlder, usePlan, type PlanOf } from '../plans/index.ts'
import { useMade } from '../kit/made.ts'
import { floorLine, rowsOf } from '../plans/plan.ts'
import { go, hashOf } from '../route.ts'
import { call, isUnreachable } from '../server/index.ts'
import { whenOf } from '../when.ts'
import { HomeCrumb } from './HomeCrumb.tsx'

/** What draws the frame, as the Check line names it to the control center. */
const DRAWING = 'lab plan'

type Loaded = { state: 'loading' } | { state: 'open'; world: World } | { state: 'refused'; problems: readonly string[] }

export function PlanPage({ world: id }: { world: string }) {
  const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
  useEffect(() => {
    let gone = false
    setLoaded({ state: 'loading' })
    call(show, { world: id }).then(answer => {
      if (gone) return
      setLoaded(answer.ok ? { state: 'open', world: answer.world } : { state: 'refused', problems: isUnreachable(answer) ? ["Can't reach brgv.io's server. A plan is kept there, so it can't be shown until the server is back."] : answer.problems })
    })
    return () => void (gone = true)
  }, [id])

  if (loaded.state === 'loading') {
    return (
      <div className="flex flex-col gap-4 p-8" aria-label="Opening the plan">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    )
  }
  if (loaded.state === 'refused') {
    return (
      <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-12">
        <Alert variant="destructive">
          <AlertTitle>The plan can't be opened</AlertTitle>
          <AlertDescription>{loaded.problems.join(' ')}</AlertDescription>
        </Alert>
        <Button variant="outline" className="self-start" onClick={() => go({ page: 'gallery' })}>Back to the worlds</Button>
      </main>
    )
  }
  return <Opened world={loaded.world} />
}

function Opened({ world }: { world: World }) {
  const planOf = usePlan(world.id)
  const { planned } = planOf
  const plan = planned.state === 'shown' ? planned.plan : null
  const name = world.brief.name

  const lead = (
    <Breadcrumb>
      <BreadcrumbList>
        <HomeCrumb />
        <BreadcrumbItem>
          <BreadcrumbLink href={hashOf({ page: 'gallery' })}>World lab</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbLink href={hashOf({ page: 'world', world: world.id })} className="wrap-anywhere">{name}</BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>Plan</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )

  return (
    <Workbench side="right" lead={lead} controls={plan ? <PlanColumn plan={plan} references={world.brief.references} planOf={planOf} /> : <NoPlan planned={planned} />}>
      <Frame title={plan ? `${name} · Plan ${plan.number}` : `${name} · Plan`} drawing={DRAWING}>
        {plan ? (
          <PlanView plan={plan} name={name} />
        ) : planned.state !== 'shown' ? null : (
          <Empty className="size-full">
            <EmptyHeader>
              <EmptyTitle>Nothing to draw yet</EmptyTitle>
              <EmptyDescription>The plan is drawn here once an agent registers it.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </Frame>
    </Workbench>
  )
}

/** The column while there is no plan to show: none registered, the server away, or a server that refused. */
function NoPlan({ planned }: { planned: PlanOf['planned'] }) {
  return (
    <>
      <header className="flex flex-col gap-1">
        <h1 className="type-heading">Plan</h1>
        {planned.state === 'loading' && <p role="status" className="type-caption flex items-center gap-1.5 text-muted-foreground"><Spinner />Asking the server for the plan…</p>}
      </header>
      {planned.state === 'shown' && (
        <Empty className="border">
          <EmptyHeader>
            <EmptyTitle>No plan yet</EmptyTitle>
            <EmptyDescription>Say what you want in this world, in words, to an agent. It writes a plan and registers it, and the plan shows here for your yes.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {planned.state === 'unreachable' && (
        <Alert>
          <AlertTitle>Can't reach brgv.io's server</AlertTitle>
          <AlertDescription>A plan is kept on the server, so it shows here when the server is back.</AlertDescription>
        </Alert>
      )}
      {planned.state === 'refused' && (isOlder(planned.problems) ? (
        <Alert>
          <AlertTitle>The server doesn't know plans yet</AlertTitle>
          <AlertDescription>brgv.io's server was built before plans. Once it is rebuilt, a plan an agent registers shows here.</AlertDescription>
        </Alert>
      ) : (
        <Alert variant="destructive">
          <AlertTitle>The server can't show a plan</AlertTitle>
          <AlertDescription className="wrap-anywhere">{planned.problems.join(' ')}</AlertDescription>
        </Alert>
      ))}
    </>
  )
}

/** One of the Brief's pictures, as an inspiration: looked at here, and added or taken out on the Brief. */
function Inspiration({ name }: { name: string }) {
  const url = usePicture(name)
  return (
    <Attachment orientation="vertical" state={url === undefined ? 'processing' : url === null ? 'error' : 'done'} className="w-full">
      <AttachmentMedia variant="image">
        {url ? <img src={url} alt="An inspiration, from the Brief" /> : url === undefined ? <Spinner /> : null}
      </AttachmentMedia>
    </Attachment>
  )
}

const Title = ({ id, children }: { id: string; children: string }) => <h2 id={id} className="type-label text-muted-foreground uppercase">{children}</h2>

function PlanColumn({ plan, references, planOf }: { plan: Plan; references: readonly string[]; planOf: PlanOf }) {
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState<readonly string[] | null>(null)
  // What was wrong with a yes is about the plan it was given to: a newer plan starts clean.
  useEffect(() => setProblems(null), [plan.number])
  const floor = floorLine(plan.floor)
  const { made } = useMade()
  const rows = rowsOf(plan, made)
  const approved = plan.approvedAt !== null

  const approve = async () => {
    setBusy(true)
    setProblems(await planOf.approve())
    setBusy(false)
  }

  return (
    <>
      <header className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="type-heading">Plan</h1>
          {approved ? <Badge tone="green">Approved</Badge> : <Badge variant="outline">Waiting for your yes</Badge>}
        </div>
        <p className="type-caption wrap-anywhere text-muted-foreground">{`Plan ${plan.number}. Registered by ${plan.registeredBy}, from your words, ${whenOf(plan.registeredAt)}.`}</p>
      </header>

      <section aria-labelledby="plan-said" className="flex flex-col gap-3">
        <Title id="plan-said">You said</Title>
        <p className="type-body wrap-anywhere whitespace-pre-line">{`“${plan.said}”`}</p>
        {references.length > 0 && (
          <div role="group" aria-label="Your inspirations, from the Brief" className="grid grid-cols-3 gap-2">
            {references.map(each => <Inspiration key={each} name={each} />)}
          </div>
        )}
      </section>

      <section aria-labelledby="plan-floor" className="flex flex-col gap-1">
        <Title id="plan-floor">Floor</Title>
        <p className="type-body">{floor.tiles} <span className="text-muted-foreground">{`· ${floor.metres}`}</span></p>
      </section>

      <section aria-labelledby="plan-elements" className="flex flex-col gap-3">
        <Title id="plan-elements">Elements</Title>
        <ItemGroup className="gap-2">
          {rows.map(row => (
            <Item key={row.id} variant="outline" size="sm">
              <ItemContent>
                <ItemTitle className="wrap-anywhere">{row.name}</ItemTitle>
                <ItemDescription className="wrap-anywhere">{`${row.says.replace(/\.$/, '')} · ${row.count}`}</ItemDescription>
              </ItemContent>
              <ItemActions>
                {row.have ? <Badge variant="secondary">Have</Badge> : <Badge variant="outline">To build</Badge>}
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
        {rows.some(row => !row.have) && <p className="type-caption text-muted-foreground">In the frame, a plain block with a dashed outline stands for an element not made yet, at its size in tiles.</p>}
      </section>

      <section aria-labelledby="plan-assumed" className="flex flex-col gap-2">
        <Title id="plan-assumed">Assumed</Title>
        {plan.assumed.length ? (
          <ul className="flex flex-col gap-1.5">
            {plan.assumed.map(line => <li key={line} className="type-body wrap-anywhere">{line}</li>)}
          </ul>
        ) : (
          <p className="type-caption text-muted-foreground">Nothing beyond what you said.</p>
        )}
      </section>

      {problems && (
        <Alert variant="destructive">
          <AlertTitle>The plan wasn't approved</AlertTitle>
          <AlertDescription className="wrap-anywhere">{problems.join(' ')}</AlertDescription>
        </Alert>
      )}
      {approved ? (
        <p role="status" className="type-body">{`You approved this plan ${whenOf(plan.approvedAt!)}. Agents take it over from here.`}</p>
      ) : (
        <Button className="self-start" disabled={busy} onClick={() => void approve()}>
          {busy && <Spinner data-icon="inline-start" />}
          {busy ? 'Approving…' : 'Approve plan'}
        </Button>
      )}
      <p className="type-caption text-muted-foreground">To change the plan, say it in words to the agent. It draws the plan again.</p>
    </>
  )
}
