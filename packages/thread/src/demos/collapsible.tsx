import { useState } from 'react'
import { ChevronDownIcon, ChevronUpIcon, ChevronsUpDownIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@brgv/thread/ui/collapsible'
import { Row, Specimen } from './specimen.tsx'

function File({ children }: { children: string }) {
  return <div className="rounded-lg border px-3 py-2 text-sm">{children}</div>
}

/** Three files: one always shown, two that fold away. */
function Files({ label, ...state }: { label: string; defaultOpen?: boolean; disabled?: boolean }) {
  return (
    <Collapsible {...state} className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium">Three files</span>
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="icon" aria-label={`${label}: show or hide two files`}>
            <ChevronsUpDownIcon />
          </Button>
        </CollapsibleTrigger>
      </div>
      <File>notes.txt</File>
      <CollapsibleContent className="flex flex-col gap-2">
        <File>plan.txt</File>
        <File>list.txt</File>
      </CollapsibleContent>
    </Collapsible>
  )
}

function Details() {
  const [open, setOpen] = useState(false)
  const Chevron = open ? ChevronUpIcon : ChevronDownIcon
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="flex flex-col items-start gap-3">
      <CollapsibleTrigger asChild>
        <Button variant="outline">
          {open ? 'Hide details' : 'Show details'}
          <Chevron data-icon="inline-end" />
        </Button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <p className="text-sm text-muted-foreground">The details stay out of the way until they are asked for, and fold back when they are not.</p>
      </CollapsibleContent>
    </Collapsible>
  )
}

export default function CollapsibleDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Closed" className="flex-col items-stretch">
        <Files label="Closed" />
      </Row>
      <Row label="Open by default" className="flex-col items-stretch">
        <Files label="Open by default" defaultOpen />
      </Row>
      <Row label="A button that says what it does" className="flex-col items-stretch">
        <Details />
      </Row>
      <Row label="Disabled" className="flex-col items-stretch">
        <Files label="Disabled" disabled />
      </Row>
    </Specimen>
  )
}
