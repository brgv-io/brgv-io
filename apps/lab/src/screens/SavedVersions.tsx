/* An element's saved versions, the same on every element's page: the element at one set of control values, in one
   look, under a name. Picking one sets the controls and the frame to it. "Save as" saves the controls as they are
   now, under a new name or over one there is. The one named as shown is the one whose values the page has now, so
   moving a control leaves none shown. */
import { useState, type FormEvent } from 'react'
import { savedIdFrom, SAVED_NAME_MOST } from '@brgv/api/elements'
import type { Field as ControlField } from '@brgv/item'
import type { FamilyLook } from '@brgv/loom'
import { Button } from '@brgv/thread/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@brgv/thread/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel } from '@brgv/thread/ui/field'
import { Input } from '@brgv/thread/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@brgv/thread/ui/select'
import type { Values } from '../kit/controls.ts'
import { settingOf, shownOf, useSaved } from '../kit/saved.ts'

export interface SavedVersionsProps {
  /** The element's id and its name. */
  readonly element: string
  readonly name: string
  /** The element's controls, and what the page has them at now, with its look. */
  readonly fields: readonly ControlField[]
  readonly values: Values
  readonly look: FamilyLook
  /** Sets the page to a saved version: its values, and its look. */
  readonly onPick: (values: Values, look: FamilyLook) => void
}

export function SavedVersions({ element, name, fields, values, look, onPick }: SavedVersionsProps) {
  const { versions, save, remove } = useSaved(element)
  const [asking, setAsking] = useState(false)
  const [as, setAs] = useState('')
  const [busy, setBusy] = useState(false)
  const [problems, setProblems] = useState<readonly string[]>([])
  const shown = versions ? shownOf(versions, fields, values, look) : undefined
  const over = versions?.find(each => each.id === savedIdFrom(as))

  const open = () => {
    setAs(shown?.name ?? '')
    setProblems([])
    setAsking(true)
  }
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    const wrong = await save(as, values, look)
    setBusy(false)
    if (wrong) return setProblems(wrong)
    setAsking(false)
  }
  const pick = (id: string) => {
    const version = versions?.find(each => each.id === id)
    if (!version) return
    const setting = settingOf(fields, version)
    onPick(setting.values, setting.look ?? look)
  }
  const putAway = async () => {
    if (!shown || busy) return
    setBusy(true)
    const wrong = await remove(shown.id)
    setBusy(false)
    setProblems(wrong ?? [])
  }

  return (
    <section aria-labelledby="element-saved" className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h2 id="element-saved" className="type-label text-muted-foreground uppercase">Saved versions</h2>
        <p className="type-caption text-muted-foreground">
          {versions === null
            ? 'Saved versions are kept on brgv.io’s server, which hasn’t answered.'
            : shown
              ? `Showing ${shown.name}.`
              : versions.length
                ? 'These controls aren’t saved under a name.'
                : 'Set the controls, then save them under a name.'}
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {!!versions?.length && (
          <Select value={shown?.id ?? ''} onValueChange={pick}>
            <SelectTrigger aria-label="Saved version" className="min-w-0 flex-1">
              <SelectValue placeholder="Pick a saved version" />
            </SelectTrigger>
            <SelectContent>
              {versions.map(each => <SelectItem key={each.id} value={each.id}>{each.name}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
        <Button variant="outline" disabled={versions === null} onClick={open}>Save as…</Button>
        {shown && <Button variant="ghost" disabled={busy} onClick={putAway}>Remove</Button>}
      </div>
      {!asking && problems.length > 0 && <p role="alert" className="type-caption text-destructive">{problems.join(' ')}</p>}

      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <form onSubmit={submit} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Save {name} as</DialogTitle>
              <DialogDescription>Saves the controls and the look as they are now. The element’s code is not copied, so a saved version follows it.</DialogDescription>
            </DialogHeader>
            <Field data-invalid={problems.length > 0}>
              <FieldLabel htmlFor="saved-name">Name</FieldLabel>
              <Input id="saved-name" value={as} maxLength={SAVED_NAME_MOST} autoFocus autoComplete="off" aria-invalid={problems.length > 0} onChange={event => setAs(event.target.value)} />
              {over && <FieldDescription>{over.name} is already saved: this saves over it.</FieldDescription>}
              {problems.length > 0 && <FieldError>{problems.join(' ')}</FieldError>}
            </Field>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setAsking(false)}>Cancel</Button>
              <Button type="submit" disabled={busy || savedIdFrom(as) === ''}>{over ? 'Save over' : 'Save'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  )
}
