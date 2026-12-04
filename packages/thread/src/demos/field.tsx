import { Checkbox } from '@brgv/thread/ui/checkbox'
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSeparator, FieldSet, FieldTitle } from '@brgv/thread/ui/field'
import { Input } from '@brgv/thread/ui/input'
import { Switch } from '@brgv/thread/ui/switch'
import { Textarea } from '@brgv/thread/ui/textarea'
import { Row, Specimen } from './specimen.tsx'

const WAYS = [
  { id: 'email', name: 'Email' },
  { id: 'text', name: 'Text message' },
  { id: 'post', name: 'Post' },
]
const NARROW = 'max-w-sm flex-col items-stretch'

export default function FieldDemo() {
  return (
    <Specimen>
      <Row label="Label and description" className={NARROW}>
        <Field>
          <FieldLabel htmlFor="field-demo-name">Name</FieldLabel>
          <Input id="field-demo-name" placeholder="Your name" />
          <FieldDescription>Shown beside your messages.</FieldDescription>
        </Field>
      </Row>
      <Row label="Invalid, with one error or several" className={NARROW}>
        <FieldGroup>
          <Field data-invalid>
            <FieldLabel htmlFor="field-demo-email">Email address</FieldLabel>
            <Input id="field-demo-email" defaultValue="not an address" aria-invalid />
            <FieldError>Enter a full email address.</FieldError>
          </Field>
          <Field data-invalid>
            <FieldLabel htmlFor="field-demo-code">Code</FieldLabel>
            <Input id="field-demo-code" defaultValue="abc" aria-invalid />
            <FieldError errors={[{ message: 'Use at least eight characters.' }, { message: 'Include a number.' }]} />
          </Field>
        </FieldGroup>
      </Row>
      <Row label="Disabled" className={NARROW}>
        <Field data-disabled>
          <FieldLabel htmlFor="field-demo-note">Note</FieldLabel>
          <Textarea id="field-demo-note" defaultValue="Can’t be changed" disabled />
          <FieldDescription>Notes close after a week.</FieldDescription>
        </Field>
      </Row>
      <Row label="Beside its control" className={NARROW}>
        <FieldGroup>
          <Field orientation="horizontal">
            <Checkbox id="field-demo-updates" defaultChecked />
            <FieldContent>
              <FieldLabel htmlFor="field-demo-updates">Send me updates</FieldLabel>
              <FieldDescription>One short email when something changes.</FieldDescription>
            </FieldContent>
          </Field>
          <Field orientation="horizontal">
            <FieldContent>
              <FieldLabel htmlFor="field-demo-sound">Sound</FieldLabel>
              <FieldDescription>Play a sound for each new message.</FieldDescription>
            </FieldContent>
            <Switch id="field-demo-sound" />
          </Field>
        </FieldGroup>
      </Row>
      <Row label="Side by side when there is room">
        <FieldGroup>
          <Field orientation="responsive">
            <FieldContent>
              <FieldLabel htmlFor="field-demo-project">Project name</FieldLabel>
              <FieldDescription>Stacked on a phone, in a line on a wide screen.</FieldDescription>
            </FieldContent>
            <Input id="field-demo-project" placeholder="Rename project" />
          </Field>
        </FieldGroup>
      </Row>
      <Row label="A set with a legend, then a separator" className={NARROW}>
        <FieldGroup>
          <FieldSet>
            <FieldLegend>Ways to reach you</FieldLegend>
            <FieldDescription>Choose as many as you like.</FieldDescription>
            <FieldGroup data-slot="checkbox-group">
              {WAYS.map(way => (
                <Field key={way.id} orientation="horizontal">
                  <Checkbox id={`field-demo-way-${way.id}`} defaultChecked={way.id === 'email'} />
                  <FieldLabel htmlFor={`field-demo-way-${way.id}`}>{way.name}</FieldLabel>
                </Field>
              ))}
            </FieldGroup>
          </FieldSet>
          <FieldSeparator>or</FieldSeparator>
          <Field orientation="horizontal">
            <FieldLabel htmlFor="field-demo-pause">Pause everything</FieldLabel>
            <Switch id="field-demo-pause" />
          </Field>
        </FieldGroup>
      </Row>
      <Row label="As a card" className={NARROW}>
        <FieldLabel htmlFor="field-demo-copy">
          <Field orientation="horizontal">
            <FieldContent>
              <FieldTitle>Keep a copy</FieldTitle>
              <FieldDescription>Saved to your drafts as you type.</FieldDescription>
            </FieldContent>
            <Switch id="field-demo-copy" defaultChecked />
          </Field>
        </FieldLabel>
      </Row>
    </Specimen>
  )
}
