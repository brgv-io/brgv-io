import { Label } from '@brgv/thread/ui/label'
import { Textarea } from '@brgv/thread/ui/textarea'
import { Row, Specimen } from './specimen.tsx'

export default function TextareaDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Empty">
        <Textarea aria-label="Empty" placeholder="Your message" />
      </Row>
      <Row label="Filled, growing with its words">
        <Textarea aria-label="Filled" defaultValue={'A first line.\nA second line.\nA third line, and the box grows to hold it.'} />
      </Row>
      <Row label="With a label" className="flex-col items-stretch gap-2">
        <Label htmlFor="textarea-demo-note">Note</Label>
        <Textarea id="textarea-demo-note" placeholder="Anything to add" />
      </Row>
      <Row label="Disabled">
        <Textarea aria-label="Disabled" defaultValue="Can’t be changed" disabled />
      </Row>
      <Row label="Invalid">
        <Textarea aria-label="Invalid" defaultValue="Too short" aria-invalid />
      </Row>
    </Specimen>
  )
}
