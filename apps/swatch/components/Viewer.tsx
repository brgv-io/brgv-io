'use client'
import { useMemo, useState } from 'react'
import { fieldsOf, limitsOf, valueAt, withValues, type Docs as ItemDocs, type Field } from '@brgv/thread'
import { Controls } from '@/components/Controls'
import { Docs } from '@/components/Docs'
import { PLAYGROUNDS, RENDERERS } from '@/components/renderers'
import { COLUMN, TEXT } from '@/lib/column'
import { findItem } from '@/lib/items'

/** An item's page, one column that scrolls: the item drawn first in a bordered frame, then its name, its controls, and its docs when its package
 * gives them. The column widens on larger screens and the frame grows with it; the text under it keeps a reading
 * width, and the controls fill the column in as many columns as fit. The page keeps clear of the navigation's bar
 * (`--bar`). Control values live here only; nothing is saved. */
export function Viewer({ pkg, id, docs }: { pkg: string; id: string; docs?: ItemDocs }) {
  const { item } = findItem(pkg, id)!
  const fields = useMemo(() => fieldsOf(item.controls), [item])
  const playFields = useMemo(() => playFieldsOf(docs), [docs])
  const itemDefaults = useMemo(() => item.controls.parse({}), [item])
  const playDefaults = useMemo(() => Object.fromEntries(playFields.map(f => [f.path, f.default])), [playFields])
  const [values, setValues] = useState<Record<string, unknown>>({ ...itemDefaults, ...playDefaults })
  // What the item is drawn from: its own data, or what its frame has made of it since.
  const [base, setBase] = useState<unknown>(item.data)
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
  const Renderer = RENDERERS[item.kind]
  const Playground = PLAYGROUNDS[item.kind]
  const played = docs?.playground && Playground && {
    node: <Playground data={item.data} props={propsOf(playFields, values)} />,
    code: codeOf(docs.playground.code, playFields, values),
    controls: <Controls label="Playground props" fields={playFields} values={values} onChange={change} onReset={() => setValues(v => ({ ...v, ...playDefaults }))} />,
  }

  return (
    <main id="main" tabIndex={-1} className="h-full overflow-y-auto bg-background pl-(--bar) outline-none">
      <div className="flex min-h-full flex-col">
        <div className={`${COLUMN} pt-4 sm:pt-8`}>
          <section aria-label="Preview" className="relative grid h-[clamp(16rem,60svh,24rem)] grid-rows-[minmax(0,1fr)] overflow-hidden rounded-xl border sm:h-[clamp(20rem,60svh,28rem)] lg:h-[clamp(24rem,60svh,40rem)] 2xl:h-[clamp(28rem,65svh,60rem)]">
            {Renderer ? <Renderer data={data} set={adopt} /> : <p className="grid place-items-center p-4 type-body">No renderer for this kind yet.</p>}
          </section>
        </div>
        <header className={`${COLUMN} ${TEXT} pt-8`}>
          <h1 className="type-heading">{item.name}</h1>
          <p className="type-body text-muted-foreground">{item.says}</p>
        </header>
        {fields.length > 0 && (
          <section aria-labelledby="controls" className={`${COLUMN} flex flex-col gap-4 pt-8`}>
            <h2 id="controls" className="type-heading">Controls</h2>
            <Controls label={`${item.name} controls`} fields={fields} values={values} limits={limits} onChange={change} onReset={() => { setBase(item.data); setValues(v => ({ ...v, ...itemDefaults })) }} />
          </section>
        )}
        {docs && <Docs docs={docs} playground={played || undefined} />}
      </div>
    </main>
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
