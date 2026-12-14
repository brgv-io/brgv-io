/* The one rename dialog, for a round's ⋯ in the Rounds sheet and the Rename in a save's toast. A round's name is the
   one thing about it that can change (W-017). */
import { useEffect, useState, type FormEvent } from 'react'
import { ROUND_NAME_MOST } from '@brgv/api/rounds'
import { Button } from '@brgv/thread/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@brgv/thread/ui/dialog'
import { Field, FieldError, FieldLabel } from '@brgv/thread/ui/field'
import { Input } from '@brgv/thread/ui/input'
import { Spinner } from '@brgv/thread/ui/spinner'
import { doneRenaming, useRenaming } from './actions.ts'
import { roundsOf } from './index.ts'

export function RenameRound() {
  const renaming = useRenaming()
  const [name, setName] = useState('')
  const [problems, setProblems] = useState<readonly string[]>([])
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setName(renaming?.round.name ?? '')
    setProblems([])
    setSaving(false)
  }, [renaming])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!renaming || saving) return
    if (name.trim() === renaming.round.name) return doneRenaming()
    if (!name.trim()) return setProblems(['A round needs a name.'])
    setSaving(true)
    const outcome = await roundsOf(renaming.world).rename(renaming.round.id, name.trim())
    setSaving(false)
    if (outcome.ok) return doneRenaming()
    setProblems(outcome.unreachable ? ["Not renamed: brgv.io's server can't be reached. Try again when it is back."] : outcome.problems)
  }

  return (
    <Dialog open={renaming !== null} onOpenChange={open => void (!open && doneRenaming())}>
      <DialogContent>
        <form className="flex flex-col gap-4" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>Rename round</DialogTitle>
            <DialogDescription>Its name is the one thing about a round that can change.</DialogDescription>
          </DialogHeader>
          <Field data-invalid={problems.length > 0}>
            <FieldLabel htmlFor="round-name">Name</FieldLabel>
            <Input id="round-name" value={name} maxLength={ROUND_NAME_MOST} autoFocus aria-invalid={problems.length > 0} onChange={event => setName(event.target.value)} />
            {problems.length > 0 && <FieldError>{problems.join(' ')}</FieldError>}
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={doneRenaming}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving && <Spinner data-icon="inline-start" />}
              Rename
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
