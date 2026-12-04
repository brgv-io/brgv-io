import { Checkbox } from '@brgv/thread/ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from '@brgv/thread/ui/field'
import { Label } from '@brgv/thread/ui/label'
import { Row, Specimen } from './specimen.tsx'

export default function CheckboxDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Off and on" className="gap-6">
        <Checkbox aria-label="Off" />
        <Checkbox aria-label="On" defaultChecked />
      </Row>
      <Row label="With a label">
        <div className="flex items-center gap-2">
          <Checkbox id="checkbox-demo-remember" defaultChecked />
          <Label htmlFor="checkbox-demo-remember">Remember me</Label>
        </div>
      </Row>
      <Row label="With a label and description">
        <Field orientation="horizontal">
          <Checkbox id="checkbox-demo-updates" />
          <FieldContent>
            <FieldLabel htmlFor="checkbox-demo-updates">Send me updates</FieldLabel>
            <FieldDescription>One short email when something changes.</FieldDescription>
          </FieldContent>
        </Field>
      </Row>
      <Row label="As a card">
        <FieldLabel htmlFor="checkbox-demo-card">
          <Field orientation="horizontal">
            <Checkbox id="checkbox-demo-card" defaultChecked />
            <FieldContent>
              <FieldTitle>Keep a copy</FieldTitle>
              <FieldDescription>Saved to your drafts as you type.</FieldDescription>
            </FieldContent>
          </Field>
        </FieldLabel>
      </Row>
      <Row label="Disabled" className="gap-6">
        <Checkbox aria-label="Disabled, off" disabled />
        <Checkbox aria-label="Disabled, on" disabled defaultChecked />
        <div className="flex items-center gap-2">
          <Checkbox id="checkbox-demo-locked" disabled defaultChecked />
          <Label htmlFor="checkbox-demo-locked">Can’t be changed</Label>
        </div>
      </Row>
      <Row label="Invalid" className="gap-6">
        <Checkbox aria-label="Invalid, off" aria-invalid />
        <Checkbox aria-label="Invalid, on" aria-invalid defaultChecked />
        <Field orientation="horizontal" data-invalid className="w-auto">
          <Checkbox id="checkbox-demo-terms" aria-invalid />
          <FieldLabel htmlFor="checkbox-demo-terms">Accept the terms</FieldLabel>
        </Field>
      </Row>
    </Specimen>
  )
}
