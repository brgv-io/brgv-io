'use client'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { BookOpen, Clock, FolderGit2, Globe, HardDrive, ListChecks, MemoryStick, PenLine, Repeat, Terminal as TerminalIcon, type LucideIcon } from 'lucide-react'
import type { Docs, Package } from '@brgv/item'
import { FUNCTIONS, byGate, byHand, checksFor, lineOf, type CheckedName, type Fn, type Needs, type PackageName } from '@brgv/cli'
import { GARDEN, type CommandData } from '@brgv/cli/package'
import { choicesOf, itemList, itemShow, type Listed } from '@brgv/cli/read'
import { textOf } from '@brgv/cli/text'
import { Badge } from '@brgv/thread/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@brgv/thread/ui/table'
import { Choices, Count, Files, Panel, Prompt, Raw, Sheet, Steps, Tile, Tiles, type ChoiceShown } from '@/components/sheet'

const GROUP: Readonly<Record<Fn['group'], { icon: LucideIcon; variant: 'secondary' | 'default' | 'outline' }>> = {
  Read: { icon: BookOpen, variant: 'secondary' },
  Write: { icon: PenLine, variant: 'default' },
  Check: { icon: ListChecks, variant: 'outline' },
  World: { icon: Globe, variant: 'default' },
}

export const memory = (mb: number) => (mb >= 1024 ? `${mb / 1024} GB` : `${mb} MB`)

/** One function of the brgv command, as its arguments set it, laid out as cards: the command itself and the two lines
 * that run it, what it promises as tiles, the files it may write, then what it answers. A command that only reads
 * answers live: its own code runs here on the package swatch has loaded. A command that writes shows what is there
 * now, and check shows what it checks, for any package it takes, loaded here or not: both need a checkout to run. */
export function CommandView({ data }: { data: unknown }) {
  const { fn, args } = data as CommandData
  const f = FUNCTIONS.find(each => each.name === fn) as Fn | undefined
  const pkg = GARDEN[args.package as PackageName] as Package | undefined
  if (!f || (!pkg && f.name !== 'check')) return <p className="grid h-full place-items-center p-4 type-body">No such command.</p>
  const writes = f.writes.map(file => file.replace('<component>', args.component ?? '<component>'))
  const group = GROUP[f.group]
  return (
    <Sheet label={lineOf(f)}>
      <Card data-command={f.name}>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Badge variant={group.variant}><group.icon aria-hidden data-icon="inline-start" />{f.group}</Badge>
            <span className="type-caption text-muted-foreground">{f.level}</span>
          </div>
          <CardTitle className="[font-family:var(--font-label)] text-xl/7 font-medium text-foreground">{lineOf(f)}</CardTitle>
        </CardHeader>
        <CardContent>
          <Prompt lines={[{ label: 'By hand', line: byHand(f, args) }, { label: 'By the gate', line: byGate(f, args) }]} />
        </CardContent>
      </Card>
      <Promises f={f} writes={writes.length} />
      {writes.length > 0 && (
        <Panel icon={PenLine} title="Writes" says="The only files it may change, from the repository's top." action={<Count>{writes.length}</Count>}>
          <Files paths={writes} />
        </Panel>
      )}
      <Outcome f={f} pkg={pkg} args={args} />
    </Sheet>
  )
}

/** What a function promises, as tiles: whether it is safe to repeat, and what it needs to run. */
export function Promises({ f, writes }: { f: Pick<Fn, 'safeToRepeat' | 'repeat' | 'needs'>; writes?: number }) {
  return (
    <Tiles>
      <Tile icon={Repeat} term="Safe to repeat" value={f.safeToRepeat ? 'Yes' : 'No'} tone={f.safeToRepeat ? 'good' : 'warn'} note={f.repeat} />
      <NeedsTiles needs={f.needs} />
      {writes !== undefined && <Tile icon={PenLine} term="Writes" value={writes ? `${writes} file${writes === 1 ? '' : 's'}` : 'Nothing'} />}
    </Tiles>
  )
}

function NeedsTiles({ needs }: { needs: Needs }) {
  return (
    <>
      <Tile icon={MemoryStick} term="Memory" value={memory(needs.memoryMb)} />
      <Tile icon={Clock} term="Takes" value={`about ${needs.seconds} s`} />
      <Tile icon={HardDrive} term="Disk" value={needs.diskMb ? `${needs.diskMb} MB` : 'None'} note="Beyond the checkout." />
      <Tile icon={FolderGit2} term="Checkout" value={needs.checkout ? 'Needed' : 'Not needed'} note={needs.checkout ? "Runs in the task's checkout." : undefined} />
    </>
  )
}

/** What the command answers, or what it works on now. */
function Outcome({ f, pkg, args }: { f: Fn; pkg: Package | undefined; args: CommandData['args'] }) {
  const docs = useDocs(pkg, f.name === 'item_show')
  if (!pkg) return f.name === 'check' ? <Checks f={f} args={args} /> : null
  const component = args.component ? pkg.items.find(item => item.id === `component/${args.component}`) : undefined
  const live = 'Its own code, run here on the package swatch has loaded.'
  switch (f.name) {
    case 'item_list': {
      const answer = itemList(pkg)
      return (
        <Panel icon={TerminalIcon} title="Answers" says={`${live} With --json, the same as JSON.`} action={<Count>{answer.items.length} items</Count>} data-answer={f.name}>
          <ItemTable items={answer.items} />
          <Raw title="As the terminal shows it" text={textOf(answer, f.name)} />
        </Panel>
      )
    }
    case 'item_show': {
      if (!docs) return <Panel icon={TerminalIcon} title="Answers" says={`Reading ${pkg.name}’s docs…`} />
      const shown = itemShow(pkg, docs, args.id ?? '')
      if (!shown.ok) return <Panel icon={TerminalIcon} title="Answers" says={shown.problems.join(' ')} />
      const demo = shown.kind === 'component' ? ` In a checkout it also gives the demo’s code, from packages/thread/src/demos/${shown.id.slice('component/'.length)}.tsx.` : ''
      return (
        <>
          <Panel icon={TerminalIcon} title={<span className="font-sans text-base normal-case tracking-normal">{shown.name}</span>} says={shown.says} data-answer={f.name}
            action={<span className="flex gap-1"><Badge variant="secondary">{shown.kind}</Badge>{shown.group && <Badge variant="outline">{shown.group}</Badge>}</span>}>
            <p className="type-caption text-muted-foreground">{live} With --json, the same as JSON.{demo}</p>
          </Panel>
          <Panel title="Choices" says="In the form item choices takes." action={<Count>{Object.keys(shown.choices).length}</Count>}>
            <Choices choices={shown.choices as Record<string, ChoiceShown>} />
          </Panel>
          {shown.docs && shown.docs.parts.length > 0 && <Parts docs={shown.docs} />}
          <Raw title="As the terminal shows it" text={textOf(shown, f.name)} />
        </>
      )
    }
    case 'item_choices': {
      if (!component) return null
      const choices = choicesOf(component)
      return (
        <Panel icon={TerminalIcon} title="Now" says={`${component.name}’s choices now. Given again, they change nothing.`} action={<Count>{Object.keys(choices).length}</Count>} data-answer={f.name}>
          <Choices choices={choices as Record<string, ChoiceShown>} />
          <Raw title="As choices.json" text={JSON.stringify(choices, null, 2)} />
        </Panel>
      )
    }
    case 'demo_write': {
      if (!component) return null
      const keys = Object.keys(choicesOf(component))
      return (
        <Panel icon={TerminalIcon} title="Now" says="What the new demo must take, by the choices the component has now." data-answer={f.name}>
          {keys.length ? (
            <>
              <p className="type-body">{component.name}’s demo takes {keys.length === 1 ? 'its choice' : `its ${keys.length} choices`} as props:</p>
              <div className="flex flex-wrap gap-1">{keys.map(key => <Badge key={key} variant="outline" className="type-mono">{key}</Badge>)}</div>
            </>
          ) : (
            <p className="type-body">{component.name} has no choices, so its demo takes none.</p>
          )}
        </Panel>
      )
    }
    case 'check':
      return <Checks f={f} args={args} />
  }
  return null
}

/** The checks check runs on the package, in order. */
function Checks({ f, args }: { f: Fn; args: CommandData['args'] }) {
  const checks = checksFor(args.package as CheckedName)
  return (
    <Panel icon={ListChecks} title="Checks" says="In this order. It answers pass or fail, with a sentence for each problem." action={<Count>{checks.length}</Count>} data-answer={f.name}>
      <Steps steps={checks} />
    </Panel>
  )
}

/** A package's items as a table: id, name, kind and the choices a viewer can change, with a count of each kind. */
function ItemTable({ items }: { items: readonly Listed[] }) {
  const kinds = useMemo(() => {
    const counted = new Map<string, number>()
    for (const item of items) counted.set(item.kind, (counted.get(item.kind) ?? 0) + 1)
    return [...counted]
  }, [items])
  const [kind, setKind] = useState<string | null>(null)
  const shown = kind ? items.filter(item => item.kind === kind) : items
  return (
    <>
      <div role="group" aria-label="Show one kind" className="flex flex-wrap gap-1">
        {kinds.map(([name, count]) => (
          <button key={name} type="button" aria-pressed={kind === name} onClick={() => setKind(kind === name ? null : name)} className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Badge variant={kind === name ? 'default' : 'outline'} className="cursor-pointer">{name} <span className="tabular-nums opacity-60">{count}</span></Badge>
          </button>
        ))}
      </div>
      <div className="max-h-96 overflow-auto rounded-lg ring-1 ring-foreground/5">
        <Table>
          <TableCaption className="sr-only">The package's items</TableCaption>
          <TableHeader className="sticky top-0 bg-card">
            <TableRow>
              <TableHead>Item</TableHead>
              <TableHead>Group</TableHead>
              <TableHead>Choices</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map(item => (
              <TableRow key={item.id} data-item={item.id}>
                <TableCell>
                  <div className="flex flex-col">
                    <span className="text-foreground">{item.name}</span>
                    <span className="type-mono text-xs text-muted-foreground">{item.id}</span>
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">{item.group ?? '–'}</TableCell>
                <TableCell>
                  {item.choices.length ? (
                    <div className="flex flex-wrap gap-1">{item.choices.map(c => <Badge key={c} variant="secondary" className="type-mono">{c}</Badge>)}</div>
                  ) : <span className="text-muted-foreground">–</span>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  )
}

/** An item's parts, a card each, with its props as rows: name, type, default and what it does. */
function Parts({ docs }: { docs: Docs }) {
  return (
    <Panel title="Parts and their props" says="From docs.json." action={<Count>{docs.parts.length}</Count>}>
      <div className="flex flex-col gap-2">
        {docs.parts.map(part => (
          <div key={part.name} data-part={part.name} className="overflow-hidden rounded-lg ring-1 ring-foreground/5">
            <div className="flex items-baseline justify-between gap-2 bg-muted/40 px-3 py-2">
              <span className="type-mono text-sm text-foreground">{part.name}</span>
              {part.renders && <span className="min-w-0 truncate type-caption text-muted-foreground">draws {part.renders}</span>}
            </div>
            {part.props.length > 0 && (
              <Table>
                <TableBody>
                  {part.props.map(p => (
                    <TableRow key={p.name}>
                      <TableCell className="align-top">
                        <span className="type-mono text-xs text-foreground">{p.name}</span>
                        {p.default && <Def>{p.default}</Def>}
                      </TableCell>
                      <TableCell className="type-mono text-xs whitespace-normal wrap-anywhere text-muted-foreground">{p.type}{p.says && <span className="mt-1 block font-sans text-muted-foreground">{p.says}</span>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        ))}
      </div>
    </Panel>
  )
}

const Def = ({ children }: { children: ReactNode }) => <span className="mt-1 block type-caption text-muted-foreground">default <span className="type-mono">{children}</span></span>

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
