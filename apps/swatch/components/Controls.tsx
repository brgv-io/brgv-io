import type { Field } from '@brgv/thread'
import { Button } from '@brgv/thread/ui/button'
import { Label } from '@brgv/thread/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@brgv/thread/ui/select'
import { Slider } from '@brgv/thread/ui/slider'

type Props = {
  /** Names the group for screen readers. */
  label: string
  fields: Field[]
  values: Record<string, unknown>
  onChange: (path: string, value: number | string) => void
  onReset: () => void
}

/** A control for each field, in as many columns as fit, and a button that puts every value back. */
export function Controls({ label, fields, values, onChange, onReset }: Props) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-5">
      <legend className="sr-only">{label}</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,12rem),1fr))] gap-x-6 gap-y-5">
        {fields.map(field => <FieldControl key={field.path} field={field} value={values[field.path]} onChange={value => onChange(field.path, value)} />)}
      </div>
      <Button variant="outline" className="self-start" onClick={onReset}>Reset</Button>
    </fieldset>
  )
}

function FieldControl({ field, value, onChange }: { field: Field; value: unknown; onChange: (value: number | string) => void }) {
  const id = `control-${field.path}`
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id} className="type-caption">{field.title}</Label>
        {field.type === 'number' && <output htmlFor={id} className="type-mono text-muted-foreground">{String(value)}</output>}
      </div>
      {field.type === 'number' ? (
        <Slider id={id} aria-label={field.title} min={field.min} max={field.max} step={field.step} value={[value as number]} onValueChange={([n]) => onChange(n)} />
      ) : (
        <Select value={value as string} onValueChange={onChange}>
          <SelectTrigger id={id} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {field.options.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}
          </SelectContent>
        </Select>
      )}
    </div>
  )
}
