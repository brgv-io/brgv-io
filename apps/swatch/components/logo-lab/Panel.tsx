'use client'
import { useEffect, useId, useState } from 'react'
import { ArrowDown, ArrowUp } from 'lucide-react'
import { DEFAULTS, PALETTE, RANGES } from '@brgv/logo'
import type { Settings } from '@brgv/logo'
import { COLOUR_NAMES, GROUPS, QUICK, changed, slotNames } from '@brgv/logo/controls'
import type { Choice, Control, Group, Range, Section, Toggle } from '@brgv/logo/controls'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@brgv/thread/ui/accordion'
import { Button } from '@brgv/thread/ui/button'
import { Input } from '@brgv/thread/ui/input'
import { Label } from '@brgv/thread/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@brgv/thread/ui/select'
import { Slider } from '@brgv/thread/ui/slider'
import { Switch } from '@brgv/thread/ui/switch'
import { cn } from '@brgv/thread/lib/utils'

export type Change = (patch: Partial<Settings>, ms?: number) => void
/** What the panel can ask of the lab beyond changing settings. */
export interface Actions { quick: (patch: Partial<Settings>) => void; wiggle: () => void; reset: (group: Group) => void; picked: (key: keyof Settings, value: unknown) => void; allowed: boolean }

const HEADING = '[font:var(--type-label)] tracking-(--label-tracking) text-muted-foreground uppercase'
const digits = (step: number) => step >= 1 ? 0 : step >= .1 ? 1 : 2
const UNIT_WORDS = { '°': 'degrees', '%': 'percent', s: 'seconds' } as const

/** One group of controls: what it is for, its sections (folding ones for a long group), and its reset. */
export function GroupPanel({ group, s, change, actions }: { group: Group; s: Settings; change: Change; actions: Actions }) {
  const sections = group.sections.filter(sec => !sec.show || sec.show(s))
  return (
    <div className="flex flex-col gap-6">
      <p className="type-caption text-muted-foreground">{group.says}</p>
      {group.note?.show(s) && <Note text={group.note.text} />}
      {group.layout === 'folds' ? (
        <Accordion type="multiple" defaultValue={[group.sections[0].title]} className="-mt-2">
          {sections.map(sec => {
            const n = changed(sec, s)
            return (
              <AccordionItem key={sec.title} value={sec.title} className="border-border">
                <AccordionTrigger className="items-center py-3">
                  <span className="flex flex-1 items-baseline justify-between gap-3 pr-3">
                    <span className="type-body">{sec.title}</span>
                    {n > 0 && <span className="type-caption text-muted-foreground">{n} on</span>}
                  </span>
                </AccordionTrigger>
                <AccordionContent className="pb-5">
                  <Controls section={sec} s={s} change={change} actions={actions} />
                </AccordionContent>
              </AccordionItem>
            )
          })}
        </Accordion>
      ) : sections.map(sec => (
        <section key={sec.title} className="flex flex-col gap-4">
          <h3 className={cn(HEADING, 'flex justify-between gap-3')}>
            {sec.title}
            {changed(sec, s) > 0 && <span className="normal-case tracking-normal">{changed(sec, s)} changed</span>}
          </h3>
          <Controls section={sec} s={s} change={change} actions={actions} />
        </section>
      ))}
      <Button variant="outline" className="self-start" onClick={() => actions.reset(group)}>{group.reset.label}</Button>
    </div>
  )
}

function Controls({ section, s, change, actions }: { section: Section; s: Settings; change: Change; actions: Actions }) {
  return (
    <div className="flex flex-col gap-5">
      {section.controls.filter(c => !c.show || c.show(s)).map((c, i) => <One key={'key' in c ? c.key : `${c.kind}${i}`} c={c} s={s} change={change} actions={actions} />)}
    </div>
  )
}

function One({ c, s, change, actions }: { c: Control; s: Settings; change: Change; actions: Actions }) {
  const sub = 'sub' in c && c.sub ? 'border-l border-border pl-4' : ''
  switch (c.kind) {
    case 'range': return <div className={sub}><RangeControl c={c} value={s[c.key]} change={change} /></div>
    case 'select': return <div className={sub}><ChoiceControl c={c} value={s[c.key]} change={change} picked={actions.picked} /></div>
    case 'switch': return <div className={sub}><ToggleControl c={c} value={s[c.key]} change={change} picked={actions.picked} /></div>
    case 'note': return <Note text={c.text} />
    case 'colours': return <Colours s={s} change={change} />
    case 'stops': return <Stops s={s} change={change} />
    case 'quick': return (
      <div role="group" aria-label="Ready-made motions" className="flex flex-wrap gap-2">
        {QUICK.map(([name, patch]) => <Button key={name} variant="outline" size="sm" onClick={() => actions.quick(patch)}>{name}</Button>)}
      </div>
    )
    case 'wiggle': return <Button variant="outline" className="self-start" onClick={actions.wiggle}>Wiggle it</Button>
    case 'reduced': return actions.allowed ? null : <Note text="Your system asks for less motion, so nothing moves by itself. Press Play to allow motion here." />
  }
}

const Note = ({ text }: { text: string }) => <p className="type-caption text-muted-foreground">{text}</p>

/** A number: its name, the exact value to type, and a slider. */
function RangeControl({ c, value, change }: { c: Range; value: number; change: Change }) {
  const id = useId(), [min, max] = RANGES[c.key], shown = String(+value.toFixed(Math.max(1, digits(c.step))))
  const set = (v: number) => { if (Number.isFinite(v)) change({ [c.key]: Math.min(max, Math.max(min, v)) }, c.blend ?? 0) }
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className="type-caption font-medium">{c.label}</Label>
        <NumberBox label={`${c.label}, exact value`} value={shown} min={min} max={max} step={c.step} unit={c.unit} onCommit={set} />
      </div>
      <Slider id={id} aria-label={c.label} aria-valuetext={`${shown}${c.unit ? ' ' + UNIT_WORDS[c.unit] : ''}`} aria-describedby={c.hint ? `${id}-hint` : undefined}
        min={min} max={max} step={c.step} value={[value]} onValueChange={([v]) => set(v)} />
      {c.hint && <p id={`${id}-hint`} className="type-caption text-muted-foreground">{c.hint}</p>}
    </div>
  )
}

/** The exact value of a number, typed. It takes the value when the field is left or Enter is pressed. */
function NumberBox({ label, value, min, max, step, unit, onCommit }: { label: string; value: string; min: number; max: number; step: number; unit?: string; onCommit: (v: number) => void }) {
  const [text, setText] = useState(value), [editing, setEditing] = useState(false)
  useEffect(() => { if (!editing) setText(value) }, [value, editing])
  const commit = () => { setEditing(false); onCommit(parseFloat(text)); setText(value) }
  return (
    <span className="flex items-center gap-1.5">
      <Input type="number" aria-label={label} min={min} max={max} step={step} value={text} className="h-7 w-20 px-2 text-right type-mono"
        onFocus={() => setEditing(true)} onChange={e => setText(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }} />
      <span className="w-3 type-mono text-muted-foreground" aria-hidden="true">{unit}</span>
    </span>
  )
}

function ChoiceControl({ c, value, change, picked }: { c: Choice; value: string; change: Change; picked: Actions['picked'] }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id} className="type-caption font-medium">{c.label}</Label>
      <Select value={value} onValueChange={v => { change({ [c.key]: v }, 260); picked(c.key, v) }}>
        <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {c.options.map(([v, name]) => <SelectItem key={v} value={v}>{name}</SelectItem>)}
        </SelectContent>
      </Select>
      {c.hint && <p className="type-caption text-muted-foreground">{c.hint}</p>}
    </div>
  )
}

function ToggleControl({ c, value, change, picked }: { c: Toggle; value: boolean; change: Change; picked: Actions['picked'] }) {
  const id = useId()
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className="type-caption font-medium">{c.label}</Label>
        <Switch id={id} checked={value} aria-describedby={c.hint ? `${id}-hint` : undefined} onCheckedChange={v => { change({ [c.key]: v }, 260); picked(c.key, v) }} />
      </div>
      {c.hint && <p id={`${id}-hint`} className="type-caption text-muted-foreground">{c.hint}</p>}
    </div>
  )
}

const PALETTE_KEYS = Object.keys(COLOUR_NAMES) as (keyof typeof PALETTE)[]
export const colourName = (hex: string) => { const k = PALETTE_KEYS.find(n => PALETTE[n] === hex); return k ? COLOUR_NAMES[k] : hex }

/** The four colours in order: each from the palette or picked freely, and moved earlier or later. */
function Colours({ s, change }: { s: Settings; change: Change }) {
  const names = slotNames(s)
  const put = (i: number, hex: string, ms: number) => { const c = s.colors.slice(); c[i] = hex.toUpperCase(); change({ colors: c }, ms) }
  const move = (i: number, d: number) => { const c = s.colors.slice(); [c[i], c[i + d]] = [c[i + d], c[i]]; change({ colors: c }, 300) }
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-2.5">
        {s.colors.map((hex, i) => {
          const known = PALETTE_KEYS.some(k => PALETTE[k] === hex)
          return (
            <li key={i} className="flex items-center gap-2">
              <span className="w-14 shrink-0 type-caption font-medium">{names[i]}</span>
              <input type="color" aria-label={`${names[i]}: custom colour`} value={hex.toLowerCase()} onChange={e => put(i, e.target.value, 0)}
                className="size-(--control-height) shrink-0 cursor-pointer rounded-(--control-radius) border border-border bg-transparent p-1 focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-none [&::-webkit-color-swatch]:rounded-[calc(var(--control-radius)_-_4px)] [&::-webkit-color-swatch]:border-0 [&::-webkit-color-swatch-wrapper]:p-0" />
              <Select value={known ? hex : 'custom'} onValueChange={v => v !== 'custom' && put(i, v, 300)}>
                <SelectTrigger aria-label={`${names[i]}: colour`} className="min-w-0 flex-1"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PALETTE_KEYS.map(k => <SelectItem key={k} value={PALETTE[k]}>{COLOUR_NAMES[k]}</SelectItem>)}
                  <SelectItem value="custom" disabled={known}>Custom</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="icon" aria-label={`Move ${names[i]} colour earlier`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
              <Button variant="outline" size="icon" aria-label={`Move ${names[i]} colour later`} disabled={i === 3} onClick={() => move(i, 1)}><ArrowDown /></Button>
            </li>
          )
        })}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => change({ colors: s.colors.slice().reverse() }, 350)}>Reverse order</Button>
        <Button variant="outline" size="sm" onClick={() => change({ colors: [s.colors[3], s.colors[0], s.colors[1], s.colors[2]] }, 350)}>Shift along</Button>
        <Button variant="outline" size="sm" onClick={() => change({ colors: DEFAULTS.colors.slice() }, 350)}>Brand order</Button>
      </div>
    </div>
  )
}

/** Where each colour sits along the gradient; each stays between its neighbours. */
function Stops({ s, change }: { s: Settings; change: Change }) {
  const names = slotNames(s)
  const put = (i: number, v: number) => {
    if (!Number.isFinite(v)) return
    const st = s.stops.slice(); st[i] = Math.min(i < 3 ? st[i + 1] : 100, Math.max(i ? st[i - 1] : 0, v)); change({ stops: st })
  }
  return (
    <div className="flex flex-col gap-5">
      {s.stops.map((v, i) => <StopRow key={i} label={`${names[i]} (${colourName(s.colors[i])})`} value={v} onChange={n => put(i, n)} />)}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => change({ stops: [0, 33.3, 66.7, 100] }, 300)}>Space evenly</Button>
        <Button variant="outline" size="sm" onClick={() => change({ stops: DEFAULTS.stops.slice() }, 300)}>Your spacing</Button>
      </div>
    </div>
  )
}

function StopRow({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const id = useId(), shown = String(+value.toFixed(1))
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor={id} className="type-caption font-medium">{label}</Label>
        <NumberBox label={`${label}, exact position`} value={shown} min={0} max={100} step={.1} unit="%" onCommit={onChange} />
      </div>
      <Slider id={id} aria-label={label} aria-valuetext={`${shown} percent`} min={0} max={100} step={.1} value={[value]} onValueChange={([v]) => onChange(v)} />
    </div>
  )
}
