'use client'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { fieldsOf, limitsOf, valueAt, withValues, type Docs as ItemDocs, type Field } from '@brgv/item'
import { ScrollArea, ScrollBar } from '@brgv/thread/ui/scroll-area'
import { ToggleGroup, ToggleGroupItem } from '@brgv/thread/ui/toggle-group'
import { Controls } from '@/components/Controls'
import { Docs } from '@/components/Docs'
import { Page } from '@/components/Page'
import { Stepper } from '@/components/Stepper'
import { PLAYGROUNDS, RENDERERS } from '@/components/renderers'
import { COLUMN, TEXT } from '@/lib/column'
import { findItem } from '@/lib/items'

/** An item's page, one column that scrolls: the item drawn first in a bordered frame, then its name, its controls, and its docs when its package
 * gives them. The column widens on larger screens and the frame grows with it; the text under it keeps a reading
 * width, and the controls fill the column in as many columns as fit. The page keeps clear of the navigation's bar
 * (`--bar`). The frame can be zoomed, to look at the item up close (`Zoom`), and slowed, to watch its motion (`useSlow`).
 * An item made in steps (`steps`) shows them in order, as a stepper, and under it only the controls of the step it is on.
 * They are the frame's, not the item's: they change nothing but what the frame shows. Control values, the zoom and the
 * speed live here only; nothing is saved. */
export function Viewer({ pkg, id, docs }: { pkg: string; id: string; docs?: ItemDocs }) {
  const { item } = findItem(pkg, id)!
  const fields = useMemo(() => fieldsOf(item.controls), [item])
  const playFields = useMemo(() => playFieldsOf(docs), [docs])
  const itemDefaults = useMemo(() => item.controls.parse({}), [item])
  const playDefaults = useMemo(() => Object.fromEntries(playFields.map(f => [f.path, f.default])), [playFields])
  const [values, setValues] = useState<Record<string, unknown>>({ ...itemDefaults, ...playDefaults })
  // What the item is drawn from: its own data, or what its frame has made of it since.
  const [base, setBase] = useState<unknown>(item.data)
  const [zoom, setZoom] = useState(1)
  const [slow, setSlow] = useState(1)
  const frame = useRef<HTMLElement>(null)
  useSlow(frame, slow)
  const data = useMemo(() => withValues(base, item.controls.parse(values)), [base, item, values])
  // A change also brings every value the item works out from the others up to date, so each control shows what is drawn.
  const change = (path: string, value: unknown) => setValues(v => (item.follow ? item.follow({ ...v, [path]: value }) : { ...v, [path]: value }))
  // The frame may change what it draws by itself, as a look's Surprise me does. The controls then take the values it now
  // draws from, so the values and the frame never disagree; Reset goes back to the item's own data.
  const adopt = (next: unknown) => {
    setBase(next)
    const taken = Object.fromEntries(fields.map(f => [f.path, valueAt(next, f.path)]))
    setValues(v => (item.follow ? item.follow({ ...v, ...taken }) : { ...v, ...taken }))
  }
  // How far each control can go now, by the item's own rules.
  const limits = useMemo(() => limitsOf(item, values), [item, values])
  // An item made in steps shows its steps in order and, under them, only the controls of the step it is on.
  const stepAt = item.steps ? Math.max(0, item.steps.steps.findIndex(step => step.value === values[item.steps!.control])) : 0
  const step = item.steps?.steps[stepAt]
  const shown = step ? step.controls.flatMap(path => fields.filter(f => f.path === path)) : fields
  const Renderer = RENDERERS[item.kind]
  const Playground = PLAYGROUNDS[item.kind]
  const played = docs?.playground && Playground && {
    node: <Playground data={item.data} props={propsOf(playFields, values)} />,
    code: codeOf(docs.playground.code, playFields, values),
    controls: <Controls label="Playground props" fields={playFields} values={values} onChange={change} onReset={() => setValues(v => ({ ...v, ...playDefaults }))} copyAs={`${pkg}/${id} playground`} />,
  }

  return (
    <Page>
      <div className="flex flex-1 flex-col">
        <div className={`${COLUMN} pt-4 sm:pt-8`}>
          <section ref={frame} aria-label="Preview" style={{ '--slow': slow } as CSSProperties} className="relative grid h-[clamp(16rem,60svh,24rem)] grid-rows-[minmax(0,1fr)] overflow-clip rounded-xl border sm:h-[clamp(20rem,60svh,28rem)] lg:h-[clamp(24rem,60svh,40rem)] 2xl:h-[clamp(28rem,65svh,60rem)]">
            <Zoom zoom={zoom}>
              {Renderer ? <Renderer data={data} set={adopt} /> : <p className="grid place-items-center p-4 type-body">No renderer for this kind yet.</p>}
            </Zoom>
          </section>
          <div className="mt-2 flex flex-wrap items-center justify-end gap-x-6 gap-y-2">
            <FrameSetting name="Speed" value={slow} onChange={setSlow} options={SPEEDS} />
            <FrameSetting name="Zoom" value={zoom} onChange={setZoom} options={ZOOMS} />
          </div>
        </div>
        <header className={`${COLUMN} ${TEXT} pt-8`}>
          <h1 className="type-heading">{item.name}</h1>
          <p className="type-body text-muted-foreground">{item.says}</p>
        </header>
        {fields.length > 0 && (
          <section aria-labelledby="controls" className={`${COLUMN} flex flex-col gap-4 pt-8`}>
            <h2 id="controls" className="type-heading">Controls</h2>
            {item.steps && step && <Stepper steps={item.steps.steps} at={stepAt} onStep={i => change(item.steps!.control, item.steps!.steps[i]!.value)} />}
            {step
              ? <Controls label={`${item.name}, ${step.title} controls`} fields={shown} values={values} limits={limits} onChange={change} resetLabel={`Reset ${step.title.toLowerCase()}`}
                  onReset={() => setValues(v => ({ ...v, ...Object.fromEntries(shown.map(f => [f.path, itemDefaults[f.path]])) }))} copyAs={`${pkg}/${id}`} copyFields={fields.filter(f => f.path !== item.steps!.control)} />
              : <Controls label={`${item.name} controls`} fields={fields} values={values} limits={limits} onChange={change} onReset={() => { setBase(item.data); setValues(v => ({ ...v, ...itemDefaults })) }} copyAs={`${pkg}/${id}`} />}
          </section>
        )}
        {docs && <Docs docs={docs} playground={played || undefined} />}
      </div>
    </Page>
  )
}

type Option = { value: number; name: string; says: string }

// How much the frame can be zoomed.
const ZOOMS: Option[] = [1, 2, 4, 8].map(z => ({ value: z, name: `${z}×`, says: `${z * 100}%` }))

// How much the frame's motion can be slowed: how many times slower it plays.
const SPEEDS: Option[] = [
  { value: 1, name: '1×', says: 'Full speed' },
  { value: 4, name: '¼×', says: 'A quarter of the speed' },
  { value: 10, name: '⅒×', says: 'A tenth of the speed' },
]

/** One of the frame's own settings, under its name, beside the frame. */
function FrameSetting({ name, value, onChange, options }: { name: string; value: number; onChange: (value: number) => void; options: Option[] }) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden="true" className="type-caption text-muted-foreground">{name}</span>
      <ToggleGroup type="single" variant="outline" aria-label={name} value={String(value)} onValueChange={next => next && onChange(Number(next))}>
        {options.map(option => (
          <ToggleGroupItem key={option.value} value={String(option.value)} aria-label={option.says} className="type-mono">
            {option.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
    </div>
  )
}

/** Plays everything in `frame` `slow` times slower, and nothing outside it. The design system's own motion reads the
 * frame's `--slow` as it starts (`slowAt` in thread's `lib/echo.ts`), echoes stepped by hand included; every other
 * animation and transition in the frame is slowed here, each frame, as it appears. What opens over the page instead
 * of in the frame, such as a menu, plays at full speed. */
function useSlow(frame: RefObject<HTMLElement | null>, slow: number) {
  useEffect(() => {
    const box = frame.current
    if (!box) return
    const rate = 1 / slow
    let tick = 0
    const pace = () => {
      for (const animation of box.getAnimations({ subtree: true })) if (animation.playbackRate !== rate) animation.playbackRate = rate
      // Back at full speed, once is enough.
      if (slow !== 1) tick = requestAnimationFrame(pace)
    }
    pace()
    return () => cancelAnimationFrame(tick)
  }, [frame, slow])
}

/** The frame's contents as a magnifier: laid out at the frame's size, as at 1×, and drawn `zoom` times larger, to be
 * scrolled around. Changing the zoom keeps the middle of the view where it is. A canvas is drawn larger as a picture,
 * so it blurs. */
function Zoom({ zoom, children }: { zoom: number; children: ReactNode }) {
  const pan = useRef<HTMLDivElement>(null)
  const was = useRef(zoom)
  useLayoutEffect(() => {
    const box = pan.current
    if (!box || was.current === zoom) return
    const by = zoom / was.current
    was.current = zoom
    box.scrollLeft = (box.scrollLeft + box.clientWidth / 2) * by - box.clientWidth / 2
    box.scrollTop = (box.scrollTop + box.clientHeight / 2) * by - box.clientHeight / 2
  }, [zoom])
  return (
    <ScrollArea viewport={{ ref: pan, 'data-zoom': zoom, className: zoom > 1 ? 'overscroll-contain' : 'overflow-hidden!' }}
      className="size-full [&>[data-slot=scroll-area-viewport]>div]:block! [&>[data-slot=scroll-area-viewport]>div]:size-full">
      <div style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
        <div className="origin-top-left" style={{ width: `${100 / zoom}%`, height: `${100 / zoom}%`, transform: zoom > 1 ? `scale(${zoom})` : undefined }}>
          {children}
        </div>
      </div>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  )
}

const PLAY = 'playground.'

/** A control for each prop the playground takes: its list of values, or no and yes. */
function playFieldsOf(docs: ItemDocs | undefined): Field[] {
  const playground = docs?.playground
  const part = docs?.parts.find(p => p.name === playground?.part)
  if (!playground || !part) return []
  return playground.props.flatMap(name => {
    const prop = part.props.find(p => p.name === name)
    const options = prop?.values ?? (prop?.type === 'boolean' ? ['false', 'true'] : undefined)
    if (!prop || !options) return []
    return [{ path: `${PLAY}${name}`, title: name, ...(prop.says ? { says: prop.says } : {}), type: 'select' as const, options, default: prop.default ?? options[0] }]
  })
}

const valueOf = (option: unknown) => (option === 'true' ? true : option === 'false' ? false : option)

function propsOf(fields: Field[], values: Record<string, unknown>) {
  return Object.fromEntries(fields.map(f => [f.path.slice(PLAY.length), valueOf(values[f.path])]))
}

/** The playground's code with the props that differ from their defaults written in place of `{...props}`. */
function codeOf(code: string, fields: Field[], values: Record<string, unknown>) {
  const attributes = fields
    .filter(f => values[f.path] !== f.default)
    .map(f => {
      const name = f.path.slice(PLAY.length)
      const value = valueOf(values[f.path])
      return value === true ? name : value === false ? `${name}={false}` : `${name}="${value}"`
    })
  return code.replace(/\s*\{\.\.\.props\}/, attributes.map(a => ` ${a}`).join(''))
}
