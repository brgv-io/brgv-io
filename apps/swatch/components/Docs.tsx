'use client'
import type { ReactNode } from 'react'
import type { Docs as ItemDocs, Part, Prop } from '@brgv/thread'
import { useHighlightedCode } from '@brgv/thread/hooks/use-highlighted-code'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@brgv/thread/ui/accordion'
import { Badge } from '@brgv/thread/ui/badge'
import { Button } from '@brgv/thread/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@brgv/thread/ui/collapsible'
import { CodeBlock, CodeBlockActions, CodeBlockContent, CodeBlockCopyButton, CodeBlockLine } from '@brgv/thread/ui/code-block'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@brgv/thread/ui/table'
import { COLUMN, TEXT } from '@/lib/column'

/** An item's reference, under its preview: how to import and use it, its examples' code, each part's props, the
 * tokens it reads and where its code is. It draws only what the item's package gives it. */
export function Docs({ docs, playground }: { docs: ItemDocs; playground?: { node: ReactNode; code: string; controls: ReactNode } }) {
  const [first] = docs.examples
  return (
    <article aria-label="Docs" className={`${COLUMN} ${TEXT} flex min-w-0 flex-col gap-14 py-12`}>
      {playground && (
        <Section title="Playground" says="Change its props; the code follows.">
          <div data-playground role="group" aria-label="Live preview" className="flex min-h-48 items-center justify-center overflow-x-auto rounded-xl border p-4 sm:p-8">{playground.node}</div>
          {playground.controls}
          <Code code={playground.code} />
        </Section>
      )}

      <Section title="Usage">
        <Code code={first ? `${docs.import}\n\n${first.code}` : docs.import} />
      </Section>

      {docs.examples.length > 0 && (
        <Section title="Examples" says="The code of each row of the sheet above.">
          <Accordion type="multiple" className="w-full">
            {docs.examples.map((example, i) => (
              <AccordionItem key={i} value={String(i)}>
                <AccordionTrigger>{example.label}</AccordionTrigger>
                <AccordionContent>
                  <Code code={example.code} />
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </Section>
      )}

      <Section title="API">
        {docs.parts.map(part => <PartTable key={part.name} part={part} />)}
      </Section>

      {docs.tokens.length > 0 && (
        <Section title="Tokens" says="The design tokens it reads. Changing one changes it.">
          <ul className="flex flex-wrap gap-2">
            {docs.tokens.map(token => (
              <li key={token}>
                <Badge variant="outline" className="type-mono">{token}</Badge>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <p className="type-caption text-muted-foreground">
        Code: <span className="type-mono">{docs.source}</span>
      </p>
    </article>
  )
}

function Section({ title, says, children }: { title: string; says?: string; children: ReactNode }) {
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h2 className="type-heading">{title}</h2>
        {says && <p className="type-body text-muted-foreground">{says}</p>}
      </header>
      {children}
    </section>
  )
}

function PartTable({ part }: { part: Part }) {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <h3 className="font-mono text-base text-foreground">{part.name}</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 type-caption">
        {part.renders && <Meta term="Draws" value={part.renders} />}
        {part.passes && part.passes !== part.renders && <Meta term="Also takes" value={`every prop of ${part.passes}`} />}
        {part.slot && <Meta term="data-slot" value={part.slot} />}
        {part.attributes.length > 0 && <Meta term="Sets" value={part.attributes.join(', ')} />}
      </dl>
      {part.props.length > 0 ? (
        <>
        <ul aria-label={`Props of ${part.name}`} className="flex flex-col divide-y border-y sm:hidden">
          {part.props.map(prop => (
            <li key={prop.name} className="flex flex-col gap-2 py-3">
              <PropName prop={prop} />
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2 type-caption">
                <dt className="text-muted-foreground">Type</dt>
                <dd className="min-w-0"><PropType prop={prop} /></dd>
                <dt className="text-muted-foreground">Default</dt>
                <dd className="min-w-0"><PropDefault prop={prop} /></dd>
              </dl>
            </li>
          ))}
        </ul>
        <Table className="hidden table-fixed sm:table">
          <TableCaption className="sr-only">Props of {part.name}</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead className="w-2/5">Prop</TableHead>
              <TableHead className="w-2/5">Type</TableHead>
              <TableHead className="w-1/5">Default</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {part.props.map(prop => <PropRow key={prop.name} prop={prop} />)}
          </TableBody>
        </Table>
        </>
      ) : (
        <p className="type-caption text-muted-foreground">No props of its own.</p>
      )}
    </div>
  )
}

function Meta({ term, value }: { term: string; value: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="type-mono wrap-anywhere">{value}</dd>
    </>
  )
}

function PropRow({ prop }: { prop: Prop }) {
  return (
    <TableRow className="align-top">
      <TableCell className="whitespace-normal"><PropName prop={prop} /></TableCell>
      <TableCell className="whitespace-normal"><PropType prop={prop} /></TableCell>
      <TableCell className="whitespace-normal"><PropDefault prop={prop} /></TableCell>
    </TableRow>
  )
}

function PropName({ prop }: { prop: Prop }) {
  return (
    <div>
      <span className="type-mono text-foreground">
        {prop.name}
        {prop.required && (
          <>
            <span aria-hidden className="text-destructive">*</span>
            <span className="sr-only"> (required)</span>
          </>
        )}
      </span>
      {prop.says && <p className="mt-1 type-caption wrap-anywhere text-muted-foreground">{prop.says}</p>}
    </div>
  )
}

function PropType({ prop }: { prop: Prop }) {
  if (!prop.values) return <code className="type-mono wrap-anywhere text-muted-foreground">{prop.type}</code>
  if (prop.values.length <= LONG) return <Values values={prop.values} />
  return (
    <Collapsible className="flex flex-col items-start gap-2">
      <CollapsibleTrigger asChild>
        <Button variant="link" size="sm" className="h-auto p-0 type-mono">{`one of ${prop.values.length} values`}</Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <Values values={prop.values} />
      </CollapsibleContent>
    </Collapsible>
  )
}

function PropDefault({ prop }: { prop: Prop }) {
  if (prop.default === undefined) return <span className="text-muted-foreground"><span aria-hidden>–</span><span className="sr-only">none</span></span>
  return <code className="type-mono wrap-anywhere">{prop.default}</code>
}

/** Past this many, a prop's values are folded away. */
const LONG = 12

function Values({ values }: { values: readonly string[] }) {
  return (
    <span className="flex flex-wrap gap-1">
      {values.map(value => <Badge key={value} variant="secondary" className="type-mono">{value}</Badge>)}
    </span>
  )
}

function Code({ code }: { code: string }) {
  const lines = useHighlightedCode(code, 'tsx')
  return (
    <CodeBlock>
      <CodeBlockActions>
        <CodeBlockCopyButton value={code} />
      </CodeBlockActions>
      <CodeBlockContent>
        {lines.map((line, i) => <CodeBlockLine key={i}>{line}</CodeBlockLine>)}
      </CodeBlockContent>
    </CodeBlock>
  )
}
