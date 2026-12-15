'use client'
import { useEffect, useState } from 'react'
import { Info } from 'lucide-react'
import type { Field, Limits } from '@brgv/item'
import { colourOf } from '../colour.ts'
import { colours } from '../tokens.ts'
import { Button } from '@brgv/thread/ui/button'
import { Label } from '@brgv/thread/ui/label'
import { RadioGroup, RadioGroupItem } from '@brgv/thread/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@brgv/thread/ui/select'
import { Slider } from '@brgv/thread/ui/slider'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@brgv/thread/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@brgv/thread/ui/tooltip'

type Props = {
  /** Names the group for screen readers. */
  label: string
  /** The controls to draw, in order: each a number in a range or one of a list, at its path (`fieldsOf` in `@brgv/item`). */
  fields: Field[]
  /** Each control's value now, by its path. */
  values: Record<string, unknown>
  /** How far each number control can go now, by the item's rules, when it has any. */
  limits?: Readonly<Record<string, Limits>>
  /** Called with a control's path and its new value when it is changed. */
  onChange: (path: string, value: number | string) => void
  /** Called when the Reset button is pressed. */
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

/** The controls of an item, drawn from its fields: a compact row for each, in as many columns as fit (one in a narrow
 * column), and a button that puts every value back. It keeps no value itself: what it shows is `values`, and a change
 * is handed back with `onChange`, so the controls and what they change never disagree.
 * When the item sorts its controls into groups, each group is a tab, in the order its first control comes, and the
 * controls in no group sit above the tabs. The tab picked stays as the item changes, while the item has it. */
export function Controls({ label, fields, values, limits = {}, onChange, onReset, copyAs, copyFields, resetLabel = "Reset" }: Props) {
  const groups = [...new Set(fields.flatMap(field => (field.group ? [field.group] : [])))]
  const [picked, pick] = useState<string>()
  const tab = picked && groups.includes(picked) ? picked : groups[0]
  const row = { values, limits, onChange }
  const loose = fields.filter(field => !field.group)
  return (
    <TooltipProvider delayDuration={150}>
      <fieldset data-slot="controls" className="flex min-w-0 flex-col gap-5 border-t">
        <legend className="sr-only">{label}</legend>
        {!groups.length && <Rows fields={fields} {...row} />}
        {groups.length > 0 && (
          <>
            {loose.length > 0 && <Rows fields={loose} {...row} />}
            <Tabs value={tab} onValueChange={pick} className="gap-0">
              <TabsList aria-label={`${label}, by group`} className="w-full">
                {groups.map(group => <TabsTrigger key={group} value={group}>{group}</TabsTrigger>)}
              </TabsList>
              {groups.map(group => <TabsContent key={group} value={group}><Rows fields={fields.filter(field => field.group === group)} {...row} /></TabsContent>)}
            </Tabs>
          </>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={onReset}>{resetLabel}</Button>
          {copyAs && <CopySettings note={() => settingsNote(copyAs, copyFields ?? fields, values)} />}
        </div>
      </fieldset>
    </TooltipProvider>
  )
}

/** A row for each field, in as many columns as fit. */
function Rows({ fields, values, limits, onChange }: { fields: Field[] } & Required<Pick<Props, 'values' | 'limits' | 'onChange'>>) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] gap-x-8">
      {fields.map(field => <FieldControl key={field.path} field={field} value={values[field.path]} limits={limits[field.path]} onChange={value => onChange(field.path, value)} />)}
    </div>
  )
}

/** A list whose every option is a colour role is picked from swatches; its words drop the role's group prefix. */
const isColours = (field: Field) => field.type !== 'number' && field.options.every(option => Object.hasOwn(colours, option))
const colourName = (role: unknown) => String(role ?? '').replace(/^tile-/, '').replace(/^./, c => c.toUpperCase())

/** One field as a compact row, its name in label type. A number is the white pill slider, its name above and its value
 * inside; when the item's rules hold it nearer than its whole range, a line under it says how far it can go now. A list
 * sits on its name's line; a colour has its name and value on one line and its swatches under them. What a control does
 * shows in a tooltip on hovering or focusing the info button at the end of its name's line, and is read with the
 * control by a screen reader. */
function FieldControl({ field, value, limits, onChange }: { field: Field; value: unknown; limits?: Limits; onChange: (value: number | string) => void }) {
  const id = `control-${field.path}`
  const held = field.type === 'number' && limits !== undefined && (!limits.allowed || limits.min !== field.min || limits.max !== field.max)
  const says = [field.says && `${id}-says`, held && `${id}-limits`].filter(Boolean).join(' ') || undefined
  const info = field.says && (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-xs" aria-label={`What ${field.title} does`} aria-describedby={`${id}-says`} className="shrink-0 text-muted-foreground hover:text-foreground">
          <Info aria-hidden="true" />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top" className="type-caption">{field.says}</TooltipContent>
    </Tooltip>
  )
  return (
    <div data-control={field.path} className="relative flex min-w-0 flex-col gap-2 border-b py-3">
      {field.type === 'number' ? (
        <>
          {/* At the end of the pill's name line, centred on it: the 16px line starts under the row's 12px padding, so a
            24px button starts 8px down. */}
          {info && <span className="absolute end-0 top-2 flex">{info}</span>}
          <Slider id={id} label={field.title} aria-describedby={says} className={info ? '[&>span]:pe-7' : undefined}
            min={field.min} max={field.max} step={field.step} value={[value as number]} onValueChange={([n]) => onChange(n)} />
        </>
      ) : (
        <div className="flex min-h-7 items-center gap-1">
          <Label htmlFor={id} className="min-w-0 truncate text-muted-foreground [font:var(--type-label)] tracking-(--label-tracking) uppercase">{field.title}</Label>
          {info}
          <span className="flex-1" />
          {isColours(field) && <output htmlFor={id} className="shrink-0 type-mono text-foreground">{colourName(value as string)}</output>}
          {!isColours(field) && (
            <Select value={value as string} onValueChange={onChange}>
              <SelectTrigger id={id} aria-describedby={says} className="max-w-[60%] min-w-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {field.options.map(option => <SelectItem key={option} value={option}>{option}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </div>
      )}
      {field.says && <p id={`${id}-says`} hidden>{field.says}</p>}
      {held && limits && (
        <p id={`${id}-limits`} className={limits.allowed ? 'type-caption text-muted-foreground' : 'type-caption text-foreground'}>
          {limits.allowed ? `It can go from ${limits.min} to ${limits.max} now.` : `Not allowed now: it can go from ${limits.min} to ${limits.max}.`}
        </p>
      )}
      {field.type !== 'number' && isColours(field) && (
        <RadioGroup id={id} aria-label={field.title} aria-describedby={says} value={value as string} onValueChange={onChange} className="flex flex-wrap gap-2">
          {field.options.map(option => (
            <RadioGroupItem
              key={option}
              value={option}
              aria-label={colourName(option)}
              title={colourName(option)}
              style={{ backgroundColor: colourOf(option) }}
              className="size-7 cursor-pointer border-foreground/25 data-checked:border-foreground/25 data-checked:ring-2 data-checked:ring-foreground data-checked:ring-offset-2 data-checked:ring-offset-background *:data-[slot=radio-group-indicator]:hidden"
            />
          ))}
        </RadioGroup>
      )}
    </div>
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
