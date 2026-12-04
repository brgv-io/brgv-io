import type { Field, Limits } from '@brgv/thread'
import { Button } from '@brgv/thread/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Label } from '@brgv/thread/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@brgv/thread/ui/select'
import { Slider } from '@brgv/thread/ui/slider'

type Props = {
  /** Names the group for screen readers. */
  label: string
  fields: Field[]
  values: Record<string, unknown>
  /** How far each number control can go now, by the item's rules, when it has any. */
  limits?: Readonly<Record<string, Limits>>
  onChange: (path: string, value: number | string) => void
  onReset: () => void
}

/** A card for each field, in as many columns as fit, and a button that puts every value back. */
export function Controls({ label, fields, values, limits = {}, onChange, onReset }: Props) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-5">
      <legend className="sr-only">{label}</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-4">
        {fields.map(field => <FieldControl key={field.path} field={field} value={values[field.path]} limits={limits[field.path]} onChange={value => onChange(field.path, value)} />)}
      </div>
      <Button variant="outline" className="self-start" onClick={onReset}>Reset</Button>
    </fieldset>
  )
}

/** One field as a card: its name, its value when it is a number, what it does, its slider or list, and under a slider
 * the least and most it can be set to now, with the other values as they are. */
function FieldControl({ field, value, limits, onChange }: { field: Field; value: unknown; limits?: Limits; onChange: (value: number | string) => void }) {
  const id = `control-${field.path}`
  const says = [field.says && `${id}-says`, limits && `${id}-limits`].filter(Boolean).join(' ') || undefined
  const range = field.type === 'number' ? (limits ?? { min: field.min, max: field.max, allowed: true }) : undefined
  return (
    <Card size="sm" data-control={field.path} className="min-w-0">
      <CardHeader>
        <CardTitle>
          <Label htmlFor={id} className="type-caption font-medium">{field.title}</Label>
        </CardTitle>
        {field.type === 'number' && (
          <CardAction>
            <output htmlFor={id} className="type-mono text-foreground">{String(value)}</output>
          </CardAction>
        )}
        {field.says && <CardDescription id={`${id}-says`} className="type-caption">{field.says}</CardDescription>}
      </CardHeader>
      <CardContent className="mt-auto">
        {field.type === 'number' ? (
          <div className="flex flex-col gap-2">
            <Slider id={id} aria-label={field.title} aria-describedby={says} min={field.min} max={field.max} step={field.step} value={[value as number]} onValueChange={([n]) => onChange(n)} />
            {range && (
              <p id={`${id}-limits`} data-limits={`${range.min} ${range.max}`} className="flex justify-between gap-2 type-mono text-muted-foreground">
                <span>{range.min === range.max ? `only ${range.min}` : `min ${range.min}`}</span>
                {!range.allowed && <span className="type-caption text-foreground">Not allowed now</span>}
                {range.min !== range.max && <span>max {range.max}</span>}
              </p>
            )}
          </div>
        ) : (
          <Select value={value as string} onValueChange={onChange}>
            <SelectTrigger id={id} aria-describedby={says} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {field.options.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}
            </SelectContent>
          </Select>
        )}
      </CardContent>
    </Card>
  )
}
