/* Starting a world: its Brief in a card, the first of the five steps. The world is made on the server when "Next:
   Terrain" is pressed, with its name and description, and then its pictures go up one by one. Until then nothing
   leaves the lab. */
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { ArrowRight, ImagePlus, X } from 'lucide-react'
import { create } from '@brgv/api/worlds'
import { add } from '@brgv/api/references'
import { DESCRIPTION_MOST, NAME_MOST, STEPS, worldIdFrom } from '@brgv/world'
import { Alert, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { Attachment, AttachmentAction, AttachmentActions, AttachmentContent, AttachmentDescription, AttachmentMedia, AttachmentTitle, AttachmentTrigger } from '@brgv/thread/ui/attachment'
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '@brgv/thread/ui/breadcrumb'
import { Button } from '@brgv/thread/ui/button'
import { Card, CardContent, CardFooter } from '@brgv/thread/ui/card'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@brgv/thread/ui/field'
import { Input } from '@brgv/thread/ui/input'
import { Spinner } from '@brgv/thread/ui/spinner'
import { Stepper } from '@brgv/thread/ui/stepper'
import { Textarea } from '@brgv/thread/ui/textarea'
import { ACCEPT, filesOf, pictureOf } from '../pictures.ts'
import { go, hashOf } from '../route.ts'
import { call, isUnreachable, PICTURE_WAIT } from '../server/index.ts'
import { HomeCrumb } from './HomeCrumb.tsx'

const STEP_LIST = STEPS.map(step => ({ ...step, controls: [] }))
const LATER = STEPS.slice(1).map(step => step.value)

/** A picture chosen before the world exists, shown from the device. */
interface Chosen {
  readonly file: File
  readonly url: string
}

export function NewWorld() {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [chosen, setChosen] = useState<Chosen[]>([])
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState<{ name?: readonly string[]; pictures?: readonly string[]; server?: readonly string[] }>({})
  /** The world, once it is made, when some of its pictures did not go up. */
  const [made, setMade] = useState<string | null>(null)
  const chooser = useRef<HTMLInputElement>(null)
  const id = useMemo(() => worldIdFrom(name), [name])

  // The pictures' addresses on the device are let go when the page goes, or one is taken out.
  const shown = useRef(chosen)
  shown.current = chosen
  useEffect(() => () => shown.current.forEach(each => URL.revokeObjectURL(each.url)), [])
  const takeOut = (one: Chosen) => {
    URL.revokeObjectURL(one.url)
    setChosen(now => now.filter(each => each !== one))
  }

  const choose = (files: File[]) => setChosen(now => [...now, ...files.map(file => ({ file, url: URL.createObjectURL(file) }))])
  const dropped = (event: DragEvent) => {
    event.preventDefault()
    choose(filesOf(event.dataTransfer.files))
  }

  async function next() {
    setBusy(true)
    setProblems({})
    const answer = await call(create, { name, description })
    if (!answer.ok) {
      setBusy(false)
      return setProblems(isUnreachable(answer) ? { server: ["Can't reach brgv.io's server, so the world can't be made yet. The Brief stays here: try again when the server is back."] } : { name: answer.problems })
    }
    const world = answer.world.id
    const failed: string[] = []
    for (const { file } of chosen) {
      const read = await pictureOf(file)
      if (!read.ok) {
        failed.push(read.problem)
        continue
      }
      const added = await call(add, { world, picture: read.picture }, PICTURE_WAIT)
      if (!added.ok) failed.push(`${file.name} wasn't added: ${added.problems.join(' ')}`)
    }
    setBusy(false)
    if (failed.length) {
      setMade(world)
      return setProblems({ pictures: failed })
    }
    go({ page: 'world', world, step: 'terrain' })
  }

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-6 px-4 py-8 sm:px-8 sm:py-12">
      <Breadcrumb>
        <BreadcrumbList>
          <HomeCrumb />
          <BreadcrumbItem>
            <BreadcrumbLink href={hashOf({ page: 'gallery' })}>World lab</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage>New world</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <Card>
        <CardContent>
          <Stepper steps={STEP_LIST} at={0} onStep={() => undefined} dense soon={LATER} />
        </CardContent>
        <CardContent>
          <FieldGroup>
            <Field data-invalid={!!problems.name}>
              <FieldLabel htmlFor="name">Name</FieldLabel>
              <Input id="name" value={name} maxLength={NAME_MOST} autoFocus aria-invalid={!!problems.name} onChange={event => setName(event.target.value)} />
              <FieldDescription>
                Name it for what it is, such as Dunes or Green mountain, not for the product in it.{id && ` Its id will be ${id}, and stays when it is renamed.`}
              </FieldDescription>
              {problems.name && <FieldError>{problems.name.join(' ')}</FieldError>}
            </Field>
            <Field>
              <FieldLabel htmlFor="description">Description</FieldLabel>
              <Textarea id="description" value={description} maxLength={DESCRIPTION_MOST} rows={5} onChange={event => setDescription(event.target.value)} />
              <FieldDescription>What it is and what it means. Its first line is what the Gallery shows.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel>References</FieldLabel>
              <div className="flex flex-wrap gap-3" onDragOver={event => event.preventDefault()} onDrop={dropped}>
                {chosen.map(each => (
                  <Attachment key={each.url} size="sm">
                    <AttachmentMedia variant="image">
                      <img src={each.url} alt="" />
                    </AttachmentMedia>
                    <AttachmentContent>
                      <AttachmentTitle>{each.file.name}</AttachmentTitle>
                    </AttachmentContent>
                    <AttachmentActions>
                      <AttachmentAction aria-label={`Take out ${each.file.name}`} onClick={() => takeOut(each)}>
                        <X />
                      </AttachmentAction>
                    </AttachmentActions>
                  </Attachment>
                ))}
                <Attachment state="idle" size="sm">
                  <AttachmentMedia><ImagePlus /></AttachmentMedia>
                  <AttachmentContent>
                    <AttachmentTitle>Drop pictures here, or Add pictures</AttachmentTitle>
                    <AttachmentDescription>PNG, JPEG or WebP</AttachmentDescription>
                  </AttachmentContent>
                  <AttachmentTrigger aria-label="Add pictures" onClick={() => chooser.current?.click()} />
                </Attachment>
              </div>
              <Input
                ref={chooser}
                type="file"
                accept={ACCEPT}
                multiple
                className="sr-only"
                tabIndex={-1}
                aria-hidden
                onChange={event => {
                  choose(filesOf(event.target.files))
                  event.target.value = ''
                }}
              />
            </Field>
          </FieldGroup>
        </CardContent>
        {(problems.server || problems.pictures) && (
          <CardContent>
            <Alert variant="destructive">
              <AlertTitle>{problems.server ? 'Not made yet' : `${problems.pictures!.length === 1 ? 'A picture' : 'Some pictures'} didn't go up`}</AlertTitle>
              <AlertDescription>
                {(problems.server ?? problems.pictures)!.join(' ')}
                {made && ' The world is made: add them again from its Brief.'}
              </AlertDescription>
            </Alert>
          </CardContent>
        )}
        <CardFooter className="justify-end gap-3">
          <Button variant="outline" onClick={() => go({ page: 'gallery' })}>Cancel</Button>
          {made ? (
            <Button onClick={() => go({ page: 'world', world: made, step: 'brief' })}>
              Open the world
              <ArrowRight data-icon="inline-end" />
            </Button>
          ) : (
            <Button disabled={!id || busy} onClick={next}>
              {busy ? <Spinner data-icon="inline-start" /> : null}
              Next: Terrain
              <ArrowRight data-icon="inline-end" />
            </Button>
          )}
        </CardFooter>
      </Card>
    </main>
  )
}
