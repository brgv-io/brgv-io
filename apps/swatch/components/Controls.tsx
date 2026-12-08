import { useEffect, useState } from 'react'
import type { Field, Limits } from '@brgv/item'
import { colourOf, colours } from '@brgv/thread'
import { Button } from '@brgv/thread/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Label } from '@brgv/thread/ui/label'
import { RadioGroup, RadioGroupItem } from '@brgv/thread/ui/radio-group'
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
  /** What the item is called where its defaults live, e.g. `motifs/tile`; given, a Copy settings button copies the
   * values that differ from their defaults as a note asking for them to become the defaults. */
  copyAs?: string
  /** The fields the copied note covers, when they are more than the ones shown: an item made in steps shows one
   * step's controls and copies every step's. */
  copyFields?: Field[]
  /** What the Reset button says, when it does not put every value back. */
  resetLabel?: string
}

/** The values that differ from their defaults, as a note to paste into a request to make them the defaults. */
export function settingsNote(name: string, fields: Field[], values: Record<string, unknown>): string {
  const changed = Object.fromEntries(fields.filter(f => values[f.path] !== f.default).map(f => [f.path, values[f.path]]))
  if (!Object.keys(changed).length) return `${name}: every control is at its default.`
  return `Make these the defaults for ${name}:\n${JSON.stringify(changed, null, 2)}`
}

/** A card for each field, in as many columns as fit, and a button that puts every value back. */
export function Controls({ label, fields, values, limits = {}, onChange, onReset, copyAs, copyFields, resetLabel = 'Reset' }: Props) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-5">
      <legend className="sr-only">{label}</legend>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-4">
        {fields.map(field => <FieldControl key={field.path} field={field} value={values[field.path]} limits={limits[field.path]} onChange={value => onChange(field.path, value)} />)}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="outline" onClick={onReset}>{resetLabel}</Button>
        {copyAs && <CopySettings note={() => settingsNote(copyAs, copyFields ?? fields, values)} />}
      </div>
    </fieldset>
  )
}

/** A list whose every option is a colour role is picked from swatches; its words drop the role's group prefix. */
const isColours = (field: Field) => field.type !== 'number' && field.options.every(option => Object.hasOwn(colours, option))
const colourName = (role: unknown) => String(role ?? '').replace(/^tile-/, '').replace(/^./, c => c.toUpperCase())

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
        {isColours(field) && (
          <CardAction>
            <output htmlFor={id} className="type-mono text-foreground">{colourName(value as string)}</output>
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
        ) : isColours(field) ? (
          <RadioGroup id={id} aria-label={field.title} aria-describedby={says} value={value as string} onValueChange={onChange} className="flex flex-wrap gap-3">
            {field.options.map(option => (
              <RadioGroupItem
                key={option}
                value={option}
                aria-label={colourName(option)}
                title={colourName(option)}
                style={{ backgroundColor: colourOf(option) }}
                className="size-8 cursor-pointer border-foreground/25 data-checked:border-foreground/25 data-checked:ring-2 data-checked:ring-foreground data-checked:ring-offset-2 data-checked:ring-offset-card *:data-[slot=radio-group-indicator]:hidden"
              />
            ))}
          </RadioGroup>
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

/** Copies the settings note, and says for a moment that it did, or that the browser would not let it. */
function CopySettings({ note }: { note: () => string }) {
  const [said, setSaid] = useState<'' | 'Copied' | 'Copying was blocked'>('')
  useEffect(() => {
    if (!said) return
    const timeout = setTimeout(() => setSaid(''), 2000)
    return () => clearTimeout(timeout)
  }, [said])
  return (
    <>
      <Button
        variant="outline"
        data-copied={said === 'Copied' || undefined}
        onClick={() => {
          // Off a secure origin there is no clipboard at all, so writeText would throw before any promise.
          const write = navigator.clipboard?.writeText(note()) ?? Promise.reject()
          write.then(() => setSaid('Copied'), () => setSaid('Copying was blocked'))
        }}
      >
        {said === 'Copied' ? 'Copied' : 'Copy settings'}
      </Button>
      <span role="status" className="type-caption text-muted-foreground">{said === 'Copying was blocked' ? said : ''}</span>
    </>
  )
}
