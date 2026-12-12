/* One element of Terrain, opened: "← Terrain · Dunes ▾" (▾ jumps to another element), its own smaller stepper in a light
   box, and only the stage shown's controls. A stage with a picker shows it first, then only the picked slot's
   settings; which slot is picked is the viewer's, never the record's. Every change goes through the draft. */
import { ArrowLeft } from 'lucide-react'
import { controlsFor, fieldsOf, valueAt, withValues, type Control, type Field } from '@brgv/item'
import { settingsOf, type ElementVersion, type Stage, type WorldRecord } from '@brgv/world'
import { Alert, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { Button } from '@brgv/thread/ui/button'
import { Controls } from '@brgv/thread/ui/controls'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@brgv/thread/ui/select'
import { Stepper } from '@brgv/thread/ui/stepper'
import { versionOf } from '../library/index.ts'
import { Checked, labelIn } from './Terrain.tsx'

/** Every setting a stage owns: its own, then each slot's. */
const pathsOf = (stage: Stage): string[] => [...stage.controls, ...Object.values(stage.pick?.slots ?? {}).flat()]

/** The picker's place among the controls: not a setting's path, since its value is the viewer's. */
export const PICKER = 'picked'

/** What a viewer has chosen for one opened element: the stage shown, and for each stage with a picker, its slot. */
export interface ElementView {
  readonly stage: number
  readonly picked: Readonly<Record<string, string>>
}
export const FIRST_VIEW: ElementView = { stage: 0, picked: {} }

/** The slot picked in a stage: the viewer's choice, or the first. */
export function pickedIn(version: ElementVersion, stage: number, view: ElementView): string | undefined {
  const at = version.stages[stage]
  const pick = at?.pick
  return pick ? (view.picked[at.value] ?? Object.keys(pick.slots)[0]) : undefined
}

/** The controls a stage shows: its own, then its picker and the picked slot's, as the item contract orders them. */
function fieldsFor(version: ElementVersion, stage: number, settings: object, picked: string | undefined): Field[] {
  const leaves = new Map(settingsOf(version).map(each => [each.path, each.control as Control]))
  const of = (paths: readonly string[]) => fieldsOf(controlsFor(settings, Object.fromEntries(paths.map(path => [path, leaves.get(path)!]))))
  const at = version.stages[stage]!
  const pick = at.pick
  if (!pick) return of(at.controls)
  const slots = Object.keys(pick.slots)
  return [
    ...of(at.controls),
    { path: PICKER, title: pick.title, says: pick.says, type: 'select', options: slots, default: slots[0]! },
    ...of(pick.slots[picked ?? slots[0]!] ?? []),
  ]
}

export interface ElementColumnProps {
  readonly record: WorldRecord
  readonly at: number
  readonly view: ElementView
  readonly onView: (view: ElementView) => void
  readonly change: (make: (record: WorldRecord) => WorldRecord, key?: string) => void
  readonly onOpen: (at: number) => void
  readonly onBack: () => void
}

export function ElementColumn({ record, at, view, onView, change, onOpen, onBack }: ElementColumnProps) {
  const placedHere = record.terrain[at]!
  const version = versionOf(placedHere)
  const label = labelIn(record, at)

  const header = (
    <div className="flex min-w-0 items-center gap-1">
      <Button variant="ghost" size="sm" onClick={onBack}>
        <ArrowLeft data-icon="inline-start" />
        Terrain
      </Button>
      <span aria-hidden className="text-muted-foreground">·</span>
      <Select value={String(at)} onValueChange={value => onOpen(Number(value))}>
        <SelectTrigger aria-label="Element" className="border-transparent bg-transparent dark:bg-transparent">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {record.terrain.map((_, i) => <SelectItem key={i} value={String(i)}>{labelIn(record, i)}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  )

  if (!version) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Alert variant="destructive">
          <AlertTitle>{`${label} can't be opened`}</AlertTitle>
          <AlertDescription>The library does not hold this version of it whole, so it can't be set or drawn here.</AlertDescription>
        </Alert>
        <Checked record={record} />
      </div>
    )
  }

  const stage = Math.min(view.stage, version.stages.length - 1)
  const current = version.stages[stage]!
  const settings = placedHere.settings
  const picked = pickedIn(version, stage, view)
  const fields = fieldsFor(version, stage, settings, picked)
  const values = Object.fromEntries(fields.map(field => [field.path, field.path === PICKER ? picked : valueAt(settings, field.path)]))
  const set = (make: (settings: Record<string, unknown>) => Record<string, unknown>, key?: string) =>
    change(now => ({ ...now, terrain: now.terrain.map((each, i) => (i === at ? { ...each, settings: make(each.settings) } : each)) }), key)

  return (
    <div className="flex flex-col gap-6">
      {header}
      <div className="rounded-xl bg-muted/50 p-4">
        <Stepper size="sm" steps={version.stages.map(({ pick: _, ...step }) => step)} at={stage} onStep={next => onView({ ...view, stage: next })} />
      </div>
      <Checked record={record} />
      <Controls
        label={`${label}: ${current.title}`}
        fields={fields}
        values={values}
        onChange={(path, value) => {
          if (path === PICKER) return onView({ ...view, picked: { ...view.picked, [current.value]: String(value) } })
          set(now => withValues(now, { [path]: value }), `${at}:${path}`)
        }}
        onReset={() => set(now => withValues(now, Object.fromEntries(pathsOf(current).map(path => [path, valueAt(version.defaults, path)]))))}
        resetLabel={`Reset ${current.title.toLowerCase()}`}
      />
    </div>
  )
}
