import { MailIcon } from 'lucide-react'
import { Checkbox } from '@brgv/thread/ui/checkbox'
import { Input } from '@brgv/thread/ui/input'
import { Label } from '@brgv/thread/ui/label'
import { Switch } from '@brgv/thread/ui/switch'
import { Row, Specimen } from './specimen.tsx'

export default function LabelDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Alone">
        <Label>Email address</Label>
      </Row>
      <Row label="With an icon">
        <Label>
          <MailIcon className="size-4" />
          Email address
        </Label>
      </Row>
      <Row label="Over an input" className="flex-col items-stretch gap-2">
        <Label htmlFor="label-demo-name">Name</Label>
        <Input id="label-demo-name" placeholder="Your name" />
      </Row>
      <Row label="Beside a checkbox or a switch" className="gap-x-8">
        <div className="flex items-center gap-2">
          <Checkbox id="label-demo-remember" />
          <Label htmlFor="label-demo-remember">Remember me</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch id="label-demo-sound" />
          <Label htmlFor="label-demo-sound">Sound</Label>
        </div>
      </Row>
      <Row label="After a disabled control">
        <div className="flex items-center gap-2">
          <Checkbox id="label-demo-locked" disabled />
          <Label htmlFor="label-demo-locked">Can’t be changed</Label>
        </div>
      </Row>
      {/* A label also dims inside any `group` marked data-disabled="true". */}
      <Row label="In a disabled group">
        <div className="group flex w-full flex-col gap-2" data-disabled="true">
          <Label htmlFor="label-demo-closed">Name</Label>
          <Input id="label-demo-closed" defaultValue="Can’t be changed" disabled />
        </div>
      </Row>
    </Specimen>
  )
}
