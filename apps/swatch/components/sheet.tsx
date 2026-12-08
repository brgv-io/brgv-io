'use client'
/* The pieces a frame lays reading matter out with, when what it shows is facts and text rather than a picture: a
   column that scrolls, cards with a header, a terminal line, tiles for short facts, rows of files, numbered steps,
   a component's choices as cards, and the raw text folded away under its own heading. They are built from thread's
   own Card, Badge, Tabs, Table, Collapsible and Code block, so a frame reads in the brand's own components. */
import { useState, type ComponentType, type ReactNode } from 'react'
import { ChevronRight, FileCode2, type LucideProps } from 'lucide-react'
import { Badge } from '@brgv/thread/ui/badge'
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton, CodeBlockHeader, CodeBlockTitle } from '@brgv/thread/ui/code-block'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@brgv/thread/ui/collapsible'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { Tabs, TabsList, TabsTrigger } from '@brgv/thread/ui/tabs'
import { FILL } from '@/lib/scroll'

type Icon = ComponentType<LucideProps>
const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ')

/** The frame's contents as one column that scrolls, never wider than reads well, laid out by its own width. */
export function Sheet({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ScrollArea className={`h-full ${FILL}`}>
      <div aria-label={label} className="@container mx-auto flex w-full max-w-3xl flex-1 flex-col gap-3 p-3 sm:gap-4 sm:p-4 lg:p-8">{children}</div>
    </ScrollArea>
  )
}

/** A card with a header: an icon, a title, a line under it, and something on its right such as a count. */
export function Panel({ icon: I, title, says, action, children, className, ...rest }: {
  icon?: Icon
  title: ReactNode
  says?: ReactNode
  action?: ReactNode
  children?: ReactNode
  className?: string
} & Record<`data-${string}`, string>) {
  return (
    <Card className={cx('gap-3', className)} {...rest}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 type-label text-foreground">
          {I && <I aria-hidden className="size-3.5 text-muted-foreground" />}
          {title}
        </CardTitle>
        {says && <CardDescription className="type-caption">{says}</CardDescription>}
        {action && <CardAction>{action}</CardAction>}
      </CardHeader>
      {children && <CardContent className="flex min-w-0 flex-col gap-3">{children}</CardContent>}
    </Card>
  )
}

/** A count, as a panel's action shows it. */
export const Count = ({ children }: { children: ReactNode }) => <Badge variant="secondary" className="tabular-nums">{children}</Badge>

/** One or more ways to type a command, each a tab, with the one shown ready to copy. A long line scrolls sideways in
 * its own box. */
export function Prompt({ lines }: { lines: readonly { label: string; line: string }[] }) {
  const [shown, setShown] = useState(lines[0].label)
  const line = (lines.find(l => l.label === shown) ?? lines[0]).line
  return (
    <CodeBlock data-prompt={shown} className="bg-muted/40">
      <CodeBlockHeader>
        {lines.length > 1 ? (
          <Tabs value={shown} onValueChange={setShown}>
            <TabsList variant="line" className="h-7">
              {lines.map(l => <TabsTrigger key={l.label} value={l.label} className="text-xs">{l.label}</TabsTrigger>)}
            </TabsList>
          </Tabs>
        ) : (
          <CodeBlockTitle>{lines[0].label}</CodeBlockTitle>
        )}
        <CodeBlockActions>
          <CodeBlockCopyButton value={line} />
        </CodeBlockActions>
      </CodeBlockHeader>
      <CodeBlockContent className="text-sm">
        <span><span aria-hidden className="text-muted-foreground select-none">$ </span>{line}</span>
      </CodeBlockContent>
    </CodeBlock>
  )
}

/** Short facts side by side, as many to a row as the frame has room for. */
export function Tiles({ children, className }: { children: ReactNode; className?: string }) {
  return <dl className={cx('grid grid-cols-2 gap-2 @md:grid-cols-3', className)}>{children}</dl>
}

/** One short fact: what it is, its value, and a line on it. `tone` marks a value worth noticing. */
export function Tile({ icon: I, term, value, note, tone }: { icon: Icon; term: string; value: ReactNode; note?: ReactNode; tone?: 'good' | 'warn' }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 rounded-lg bg-muted/40 p-3 ring-1 ring-foreground/5">
      <dt className="flex items-center gap-1.5 type-caption text-muted-foreground">
        <I aria-hidden className="size-3.5" />
        {term}
      </dt>
      <dd className={cx('text-base font-medium tabular-nums', tone === 'good' && 'text-primary', tone === 'warn' && 'text-destructive')}>{value}</dd>
      {note && <dd className="type-caption text-muted-foreground">{note}</dd>}
    </div>
  )
}

/** Files, each a row: its folder quiet, its name plain. */
export function Files({ paths }: { paths: readonly string[] }) {
  return (
    <ul className="flex flex-col divide-y divide-foreground/5 overflow-hidden rounded-lg ring-1 ring-foreground/5">
      {paths.map(path => {
        const cut = path.lastIndexOf('/') + 1
        return (
          <li key={path} className="flex min-w-0 items-center gap-2 bg-muted/30 px-3 py-2 type-mono text-xs">
            <FileCode2 aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="min-w-0 truncate" title={path}>
              <span className="text-muted-foreground">{path.slice(0, cut)}</span>
              <span className="text-foreground">{path.slice(cut)}</span>
            </span>
          </li>
        )
      })}
    </ul>
  )
}

/** Steps in order, each numbered, with its name and what it holds. */
export function Steps({ steps }: { steps: readonly { name: string; says: string }[] }) {
  return (
    <ol className="flex flex-col">
      {steps.map((step, i) => (
        <li key={step.name} data-step={step.name} className="relative flex gap-3 pb-4 last:pb-0">
          {i < steps.length - 1 && <span aria-hidden className="absolute top-7 bottom-0 left-3 w-px bg-foreground/10" />}
          <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium tabular-nums ring-1 ring-foreground/10">{i + 1}</span>
          <div className="flex min-w-0 flex-col gap-0.5 pt-0.5">
            <span className="type-mono text-sm text-foreground">{step.name}</span>
            <span className="type-caption text-muted-foreground">{step.says}</span>
          </div>
        </li>
      ))}
    </ol>
  )
}

/** A control as `brgv item choices` takes it: a list of values, or a number in a range. */
export type ChoiceShown =
  | { readonly title: string; readonly says: string; readonly options: readonly string[]; readonly default?: string }
  | { readonly title: string; readonly says: string; readonly value: number; readonly min: number; readonly max: number; readonly step: number }

/** A component's choices, a card each: its title, the prop it sets, what it does, and its values with the default
 * marked, or its range with the default placed on it. */
export function Choices({ choices }: { choices: Readonly<Record<string, ChoiceShown>> }) {
  const entries = Object.entries(choices)
  if (!entries.length) return <p className="type-caption text-muted-foreground">No choices yet.</p>
  return (
    <div className="grid gap-2 @md:grid-cols-2">
      {entries.map(([key, choice]) => (
        <div key={key} data-choice={key} className="flex min-w-0 flex-col gap-2 rounded-lg bg-muted/30 p-3 ring-1 ring-foreground/5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-foreground">{choice.title}</span>
            <span className="type-mono text-xs text-muted-foreground">{key}</span>
          </div>
          {choice.says && <p className="type-caption text-muted-foreground">{choice.says}</p>}
          {'options' in choice ? <Options choice={choice} /> : <Range choice={choice} />}
        </div>
      ))}
    </div>
  )
}

function Options({ choice }: { choice: { options: readonly string[]; default?: string } }) {
  const chosen = choice.default ?? choice.options[0]
  return (
    <div className="flex flex-wrap gap-1">
      {choice.options.map(option => (
        <Badge key={option} variant={option === chosen ? 'default' : 'outline'} className="type-mono" title={option === chosen ? 'The default' : undefined}>{option}</Badge>
      ))}
    </div>
  )
}

function Range({ choice }: { choice: { value: number; min: number; max: number; step: number } }) {
  const at = choice.max > choice.min ? ((choice.value - choice.min) / (choice.max - choice.min)) * 100 : 0
  return (
    <div className="flex flex-col gap-1.5">
      <div className="relative h-1.5 rounded-full bg-foreground/10">
        <span className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${at}%` }} />
        <span className="absolute top-1/2 size-3 -translate-1/2 rounded-full bg-primary ring-2 ring-background" style={{ left: `${at}%` }} />
      </div>
      <div className="flex justify-between type-mono text-xs text-muted-foreground tabular-nums">
        <span>{choice.min}</span>
        <span className="text-foreground">{choice.value}</span>
        <span>{choice.max}</span>
      </div>
      <span className="type-caption text-muted-foreground">In steps of {choice.step}.</span>
    </div>
  )
}

/** Text word for word, folded away under a heading until asked for, ready to copy when open. */
export function Raw({ title, text, open = false, name }: { title: string; text: string; open?: boolean; name?: string }) {
  return (
    <Collapsible defaultOpen={open} className="group/raw flex flex-col gap-2">
      <CollapsibleTrigger className="flex w-fit items-center gap-1.5 rounded-md type-caption text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring">
        <ChevronRight aria-hidden className="size-3.5 transition-transform group-data-[state=open]/raw:rotate-90" />
        {title}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <CodeBlock size="sm" className="max-h-96 bg-muted/30">
          <CodeBlockActions>
            <CodeBlockCopyButton value={text} />
          </CodeBlockActions>
          <CodeBlockContent data-answer={name}>{text}</CodeBlockContent>
        </CodeBlock>
      </CollapsibleContent>
    </Collapsible>
  )
}
