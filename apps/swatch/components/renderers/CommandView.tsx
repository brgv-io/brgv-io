'use client'
import { useEffect, useState, type ReactNode } from 'react'
import type { Docs, Package } from '@brgv/item'
import { FUNCTIONS, byGate, byHand, checksFor, type CheckedName, type Fn, type PackageName } from '@brgv/cli'
import { GARDEN, type CommandData } from '@brgv/cli/package'
import { choicesOf, itemList, itemShow } from '@brgv/cli/read'
import { needsText, textOf } from '@brgv/cli/text'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { FILL } from '@/lib/scroll'

/** One function of the brgv command, as its arguments set it: the line a person types and the one the gate runs, what
 * it promises (safe to repeat, its level, its needs, what it writes), then what it answers. A command that only reads
 * answers live: its own code runs here on the package swatch has loaded. A command that writes shows what is there now,
 * and check shows what it checks, for any package it takes, loaded here or not: both need a checkout to run. */
export function CommandView({ data }: { data: unknown }) {
  const { fn, args } = data as CommandData
  const f = FUNCTIONS.find(each => each.name === fn) as Fn | undefined
  const pkg = GARDEN[args.package as PackageName] as Package | undefined
  if (!f || (!pkg && f.name !== 'check')) return <p className="grid h-full place-items-center p-4 type-body">No such command.</p>
  const writes = f.writes.map(file => file.replace('<component>', args.component ?? '<component>'))
  return (
    <ScrollArea className={`h-full ${FILL}`}>
      <div className="flex flex-1 flex-col gap-8 p-4 lg:p-12">
        <div className="flex flex-col gap-2">
          <p className="type-label text-muted-foreground">{f.group}</p>
          <p className="type-mono text-lg wrap-anywhere text-foreground" data-line="by hand"><span aria-hidden className="text-muted-foreground">$ </span>{byHand(f, args)}</p>
        </div>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-6 gap-y-2">
          <Fact term="By the gate"><span className="type-mono wrap-anywhere" data-line="by the gate">{byGate(f, args)}</span></Fact>
          <Fact term="Safe to repeat">{f.safeToRepeat ? 'Yes.' : 'No.'} {f.repeat}</Fact>
          <Fact term="Level">{f.level}</Fact>
          <Fact term="Needs">{needsText(f.needs)}</Fact>
          <Fact term="Writes">{writes.length ? <span className="type-mono wrap-anywhere">{writes.join('  ')}</span> : 'Nothing.'}</Fact>
        </dl>
        <Outcome f={f} pkg={pkg} args={args} />
      </div>
    </ScrollArea>
  )
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div className="contents">
      <dt className="type-label text-muted-foreground">{term}</dt>
      <dd className="type-body">{children}</dd>
    </div>
  )
}

/** A box as wide as the frame, whose contents scroll sideways inside it when they are wider: a terminal's lines are
 * not wrapped, and must not widen the frame's other text. */
export function Wide({ children }: { children: ReactNode }) {
  return <div className="w-0 min-w-full overflow-x-auto pb-2">{children}</div>
}

/** Under a heading, text as the terminal shows it. */
function Terminal({ title, says, text, name }: { title: string; says: string; text: string; name: string }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3 border-t pt-6">
      <header className="flex flex-col gap-1">
        <h3 className="type-label text-muted-foreground">{title}</h3>
        <p className="type-caption text-muted-foreground">{says}</p>
      </header>
      <Wide>
        <pre data-answer={name} className="type-mono text-sm leading-relaxed whitespace-pre text-foreground">{text}</pre>
      </Wide>
    </section>
  )
}

/** What the command answers, or what it works on now. */
function Outcome({ f, pkg, args }: { f: Fn; pkg: Package | undefined; args: CommandData['args'] }) {
  const docs = useDocs(pkg, f.name === 'item_show')
  if (!pkg) return f.name === 'check' ? <Checks f={f} args={args} /> : null
  const component = args.component && pkg.items.find(item => item.id === `component/${args.component}`)
  switch (f.name) {
    case 'item_list':
      return <Terminal name={f.name} title="Answers" says="Its own code, run here on the package swatch has loaded. With --json, the same as JSON." text={textOf(itemList(pkg), f.name)} />
    case 'item_show': {
      if (!docs) return <p className="border-t pt-6 type-caption text-muted-foreground">Reading {pkg.name}’s docs…</p>
      const shown = itemShow(pkg, docs, args.id ?? '')
      const demo = shown.ok && shown.kind === 'component' ? ` In a checkout it also gives the demo’s code, from packages/thread/src/demos/${shown.id.slice('component/'.length)}.tsx.` : ''
      return <Terminal name={f.name} title="Answers" says={`Its own code, run here on the package swatch has loaded. With --json, the same as JSON.${demo}`} text={textOf(shown, f.name)} />
    }
    case 'item_choices': {
      if (!component) return null
      return <Terminal name={f.name} title="Now" says={`${component.name}’s choices now, as choices.json. Given again, they change nothing.`} text={JSON.stringify(choicesOf(component), null, 2)} />
    }
    case 'demo_write': {
      if (!component) return null
      const keys = Object.keys(choicesOf(component))
      const text = keys.length ? `${component.name}’s demo takes ${keys.length === 1 ? 'its choice' : `its ${keys.length} choices`} as props: ${keys.join(', ')}.` : `${component.name} has no choices, so its demo takes none.`
      return <Terminal name={f.name} title="Now" says="What the new demo must take, by the choices the component has now." text={text} />
    }
    case 'check':
      return <Checks f={f} args={args} />
  }
  return null
}

/** The checks check runs on the package, in order. */
function Checks({ f, args }: { f: Fn; args: CommandData['args'] }) {
  return <Terminal name={f.name} title="Checks" says="In this order. It answers pass or fail, with a sentence for each problem." text={checksFor(args.package as CheckedName).map(c => `${c.name.padEnd(10)} ${c.says}`).join('\n')} />
}

/** The package's docs, loaded when first asked for, or nothing while they load or when they are not wanted. */
function useDocs(pkg: Package | undefined, wanted: boolean) {
  const [docs, setDocs] = useState<{ pkg: Package; docs: Readonly<Record<string, Docs>> } | null>(null)
  useEffect(() => {
    if (!wanted || !pkg?.docs) return
    let gone = false
    pkg.docs().then(loaded => { if (!gone) setDocs({ pkg, docs: loaded }) })
    return () => { gone = true }
  }, [pkg, wanted])
  return docs && docs.pkg === pkg ? docs.docs : undefined
}
