import { Input } from '@brgv/thread/ui/input'
import { Label } from '@brgv/thread/ui/label'
import { Row, Specimen } from './specimen.tsx'

export default function InputDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Empty">
        <Input aria-label="Empty" placeholder="Email address" />
      </Row>
      <Row label="Filled">
        <Input aria-label="Filled" defaultValue="name@example.com" />
      </Row>
      <Row label="With a label" className="flex-col items-stretch gap-2">
        <Label htmlFor="input-demo-name">Name</Label>
        <Input id="input-demo-name" placeholder="Your name" />
      </Row>
      <Row label="Disabled">
        <Input aria-label="Disabled" defaultValue="Can’t be changed" disabled />
      </Row>
      <Row label="Invalid">
        <Input aria-label="Invalid" defaultValue="not an address" aria-invalid />
      </Row>
      <Row label="Kinds" className="flex-col items-stretch">
        <Input aria-label="Password" type="password" defaultValue="password" />
        <Input aria-label="Number" type="number" defaultValue={42} />
        <Input aria-label="Date" type="date" defaultValue="2026-12-03" />
        <Input aria-label="File" type="file" />
      </Row>
    </Specimen>
  )
}
