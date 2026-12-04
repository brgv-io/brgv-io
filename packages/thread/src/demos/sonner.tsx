import { toast } from 'sonner'
import { Button } from '@brgv/thread/ui/button'
import { Toaster } from '@brgv/thread/ui/sonner'
import { Row, Specimen } from './specimen.tsx'

const KINDS = [
  { name: 'Success', show: () => toast.success('Changes saved') },
  { name: 'Info', show: () => toast.info('A new version is ready') },
  { name: 'Warning', show: () => toast.warning('Storage is almost full') },
  { name: 'Error', show: () => toast.error('Changes not saved') },
]

/** Resolves after a short wait, so the loading toast has something to turn into. */
function save() {
  return new Promise<void>(resolve => setTimeout(resolve, 1500))
}

export default function SonnerDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="Plain">
        <Button variant="outline" onClick={() => toast('Item added')}>
          Plain toast
        </Button>
        <Button variant="outline" onClick={() => toast('Meeting moved', { description: 'Now on Monday 7 December 2026 at 10:00.' })}>
          With a description
        </Button>
      </Row>
      <Row label="Kinds">
        {KINDS.map(kind => (
          <Button key={kind.name} variant="outline" onClick={kind.show}>
            {kind.name}
          </Button>
        ))}
      </Row>
      <Row label="With an action">
        <Button variant="outline" onClick={() => toast('Item archived', { action: { label: 'Undo', onClick: () => toast('Item restored') } })}>
          With an action
        </Button>
      </Row>
      <Row label="Loading, then done">
        <Button variant="outline" onClick={() => toast.promise(save, { loading: 'Saving changes', success: 'Changes saved', error: 'Changes not saved' })}>
          Save and wait
        </Button>
      </Row>
      <Toaster />
    </Specimen>
  )
}
