import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from '@brgv/thread/ui/field'
import { Label } from '@brgv/thread/ui/label'
import { RadioGroup, RadioGroupItem } from '@brgv/thread/ui/radio-group'
import { Row, Specimen } from './specimen.tsx'

const SPANS = [
  { value: 'day', name: 'Day', says: 'A summary every morning.' },
  { value: 'week', name: 'Week', says: 'A summary every Monday.' },
  { value: 'month', name: 'Month', says: 'A summary on the first of the month.' },
]

/** Three options, each with a plain label, in a group called `label`. */
function Options({ label, invalid, ...group }: { label: string; defaultValue?: string; disabled?: boolean; invalid?: boolean; className?: string }) {
  const id = `radio-group-demo-${label.toLowerCase().replace(/ /g, '-')}`
  return (
    <RadioGroup aria-label={label} {...group}>
      {SPANS.map(span => (
        <div key={span.value} className="flex items-center gap-2">
          <RadioGroupItem id={`${id}-${span.value}`} value={span.value} aria-invalid={invalid} />
          <Label htmlFor={`${id}-${span.value}`}>{span.name}</Label>
        </div>
      ))}
    </RadioGroup>
  )
}

export default function RadioGroupDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="None chosen">
        <Options label="None chosen" />
      </Row>
      <Row label="One chosen">
        <Options label="One chosen" defaultValue="week" />
      </Row>
      <Row label="In a line">
        <Options label="In a line" defaultValue="week" className="flex flex-wrap gap-x-6" />
      </Row>
      <Row label="With descriptions">
        <RadioGroup aria-label="With descriptions" defaultValue="day" className="gap-3">
          {SPANS.map(span => (
            <Field key={span.value} orientation="horizontal">
              <RadioGroupItem id={`radio-group-demo-described-${span.value}`} value={span.value} />
              <FieldContent>
                <FieldLabel htmlFor={`radio-group-demo-described-${span.value}`}>{span.name}</FieldLabel>
                <FieldDescription>{span.says}</FieldDescription>
              </FieldContent>
            </Field>
          ))}
        </RadioGroup>
      </Row>
      <Row label="As cards">
        <RadioGroup aria-label="As cards" defaultValue="week">
          {SPANS.map(span => (
            <FieldLabel key={span.value} htmlFor={`radio-group-demo-card-${span.value}`}>
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldTitle>{span.name}</FieldTitle>
                  <FieldDescription>{span.says}</FieldDescription>
                </FieldContent>
                <RadioGroupItem id={`radio-group-demo-card-${span.value}`} value={span.value} />
              </Field>
            </FieldLabel>
          ))}
        </RadioGroup>
      </Row>
      <Row label="Disabled">
        <Options label="Disabled" defaultValue="week" disabled />
      </Row>
      <Row label="Invalid">
        <Options label="Invalid" invalid />
      </Row>
    </Specimen>
  )
}
