import { Field, FieldContent, FieldDescription, FieldLabel } from '@brgv/thread/ui/field'
import { Label } from '@brgv/thread/ui/label'
import { Switch } from '@brgv/thread/ui/switch'
import { Row, Specimen } from './specimen.tsx'

export default function SwitchDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Off and on" className="gap-6">
        <Switch aria-label="Off" />
        <Switch aria-label="On" defaultChecked />
      </Row>
      <Row label="With a label" className="gap-x-8">
        <div className="flex items-center gap-3">
          <Switch id="switch-demo-sound" defaultChecked />
          <Label htmlFor="switch-demo-sound">Sound</Label>
        </div>
        <div className="flex items-center gap-3">
          <Switch id="switch-demo-quiet" />
          <Label htmlFor="switch-demo-quiet">Quiet hours</Label>
        </div>
      </Row>
      <Row label="With a label and description">
        <Field orientation="horizontal">
          <FieldContent>
            <FieldLabel htmlFor="switch-demo-updates">Send me updates</FieldLabel>
            <FieldDescription>One short email when something changes.</FieldDescription>
          </FieldContent>
          <Switch id="switch-demo-updates" />
        </Field>
      </Row>
      <Row label="Disabled" className="gap-6">
        <Switch aria-label="Disabled, off" disabled />
        <Switch aria-label="Disabled, on" disabled defaultChecked />
        <div className="flex items-center gap-3">
          <Switch id="switch-demo-locked" disabled defaultChecked />
          <Label htmlFor="switch-demo-locked">Can’t be changed</Label>
        </div>
      </Row>
      <Row label="Invalid" className="gap-6">
        <Switch aria-label="Invalid, off" aria-invalid />
        <Switch aria-label="Invalid, on" aria-invalid defaultChecked />
      </Row>
    </Specimen>
  )
}

