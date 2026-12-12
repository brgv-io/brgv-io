/* The Brief, in the column: the world's name and description, saved straight to the server on their own a moment after
   each change (W-014), never in rounds and never undone. The column says when it was saved. If another device saved
   the Brief in between, the server refuses the change and sends the newer Brief, which is shown in its place. Its
   pictures are managed on the board, in the frame. */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Check } from 'lucide-react'
import { brief as saveBrief, type SavedBrief } from '@brgv/api/worlds'
import { DESCRIPTION_MOST, NAME_MOST } from '@brgv/world'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { Button } from '@brgv/thread/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@brgv/thread/ui/field'
import { Input } from '@brgv/thread/ui/input'
import { Spinner } from '@brgv/thread/ui/spinner'
import { Textarea } from '@brgv/thread/ui/textarea'
import { call, isUnreachable } from '../server/index.ts'
import { onDayOf, timeOf } from '../when.ts'

/** How long after the last key the Brief is saved, in ms; and how long between tries while the server can't be reached. */
const SETTLE = 800
const RETRY = 5000

type Status = 'saved' | 'waiting' | 'saving' | 'unreachable' | 'refused'

export interface BriefColumnProps {
  readonly world: string
  readonly brief: SavedBrief
  readonly onBrief: (brief: SavedBrief) => void
  /** What went wrong with pictures added or taken out on the board. */
  readonly pictureProblems: readonly string[]
  readonly onPictureProblemsSeen: () => void
}

export function BriefColumn({ world, brief, onBrief, pictureProblems, onPictureProblemsSeen }: BriefColumnProps) {
  const [name, setName] = useState(brief.name)
  const [description, setDescription] = useState(brief.description)
  const [status, setStatus] = useState<Status>('saved')
  const [problems, setProblems] = useState<readonly string[]>([])
  const [newer, setNewer] = useState<SavedBrief | null>(null)
  const saving = useRef(false)
  const now = useRef({ name, description, brief })
  now.current = { name, description, brief }
  const changed = name !== brief.name || description !== brief.description

  const save = useCallback(async () => {
    const { name, description, brief } = now.current
    if (saving.current || (name === brief.name && description === brief.description)) return
    if (!name.trim()) {
      setProblems(['A world needs a name: the Brief is saved once it has one.'])
      return setStatus('refused')
    }
    saving.current = true
    setStatus('saving')
    const answer = await call(saveBrief, { world, from: brief.revision, name, description })
    saving.current = false
    if (answer.ok) {
      setProblems([])
      onBrief(answer.brief)
      return setStatus('saved')
    }
    if (isUnreachable(answer)) return setStatus('unreachable')
    if ('brief' in answer && answer.brief) {
      setNewer(answer.brief)
      setName(answer.brief.name)
      setDescription(answer.brief.description)
      onBrief(answer.brief)
      return setStatus('saved')
    }
    setProblems(answer.problems)
    setStatus('refused')
  }, [world, onBrief])

  // A moment after the last change, or a while after the server could not be reached, the Brief is saved.
  useEffect(() => {
    if (!changed || status === 'saving' || status === 'refused') return
    const wait = setTimeout(save, status === 'unreachable' ? RETRY : SETTLE)
    return () => clearTimeout(wait)
  }, [name, description, changed, status, save])

  const edited = () => {
    setStatus('waiting')
    setProblems([])
  }

  return (
    <div className="flex flex-col gap-6">
      <FieldGroup>
        <Field data-invalid={status === 'refused'}>
          <FieldLabel htmlFor="brief-name">Name</FieldLabel>
          <Input
            id="brief-name"
            value={name}
            maxLength={NAME_MOST}
            aria-invalid={status === 'refused'}
            onChange={event => {
              setName(event.target.value)
              edited()
            }}
            onBlur={save}
          />
          <FieldDescription>Name it for what it is, not for the product in it. The world's id, {world}, stays when it is renamed.</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="brief-description">Description</FieldLabel>
          <Textarea
            id="brief-description"
            value={description}
            maxLength={DESCRIPTION_MOST}
            rows={8}
            onChange={event => {
              setDescription(event.target.value)
              edited()
            }}
            onBlur={save}
          />
          <FieldDescription>What it is and what it means. Every later step is judged against this.</FieldDescription>
        </Field>
        {problems.length > 0 && <FieldError>{problems.join(' ')}</FieldError>}
      </FieldGroup>

      <p role="status" className="type-caption flex items-center gap-1.5 text-muted-foreground">
        {status === 'saved' && !changed && (
          <>
            <Check aria-hidden className="size-3.5" />
            {`Brief saved · ${timeOf(brief.savedAt)}`}
          </>
        )}
        {(status === 'saving' || ((status === 'waiting' || status === 'saved') && changed)) && (
          <>
            <Spinner className="size-3.5" />
            Saving…
          </>
        )}
        {status === 'unreachable' && "Not saved yet: can't reach brgv.io's server. It is saved when the server is back."}
        {status === 'refused' && 'Not saved.'}
      </p>

      {newer && (
        <Alert>
          <AlertTitle>The Brief changed elsewhere</AlertTitle>
          <AlertDescription>
            {`The Brief changed ${onDayOf(newer.savedAt)} at ${timeOf(newer.savedAt)}, so this change wasn't saved. The newer Brief is shown above; make your change again.`}
          </AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={() => setNewer(null)}>OK</Button>
          </AlertAction>
        </Alert>
      )}
      {pictureProblems.length > 0 && (
        <Alert variant="destructive">
          <AlertTitle>Pictures</AlertTitle>
          <AlertDescription>{pictureProblems.join(' ')}</AlertDescription>
          <AlertAction>
            <Button size="sm" variant="outline" onClick={onPictureProblemsSeen}>OK</Button>
          </AlertAction>
        </Alert>
      )}
      <p className="type-caption text-muted-foreground">References are on the board: add pictures there, or drop them on it.</p>
    </div>
  )
}
