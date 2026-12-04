import { CheckIcon, ChevronRightIcon, FileTextIcon, FolderSearchIcon, type LucideIcon, PencilLineIcon, SearchIcon, TriangleAlertIcon } from 'lucide-react'
import { Trace, TraceCollapsible, TraceCollapsibleContent, TraceCollapsibleTrigger, TraceDescription, TraceIcon, TraceLine, TraceTitle } from '@brgv/thread/ui/trace'
import { Row, Specimen } from './specimen.tsx'

type Status = 'running' | 'pending' | 'error'

function Line({ icon: Icon, title, note, status, more }: { icon?: LucideIcon; title: string; note?: string; status?: Status; more?: boolean }) {
  return (
    <TraceLine status={status}>
      {Icon && (
        <TraceIcon>
          <Icon />
        </TraceIcon>
      )}
      <TraceTitle>{title}</TraceTitle>
      {note && <TraceDescription>{note}</TraceDescription>}
      {more && (
        <TraceIcon>
          <ChevronRightIcon />
        </TraceIcon>
      )}
    </TraceLine>
  )
}

/** A step whose line opens to show the lines under it. */
function Step({ open, status }: { open?: boolean; status?: Status }) {
  return (
    <TraceCollapsible defaultOpen={open}>
      <TraceCollapsibleTrigger>
        <Line icon={FolderSearchIcon} title={status === 'error' ? 'Read 2 of 3 files' : 'Read 3 files'} note="4 s" status={status} />
      </TraceCollapsibleTrigger>
      <TraceCollapsibleContent>
        <Trace>
          <Line icon={FileTextIcon} title="plan.md" note="120 lines" />
          <Line icon={FileTextIcon} title="budget.csv" note="48 lines" />
          <Line icon={FileTextIcon} title="notes.md" note={status === 'error' ? 'Not found' : '212 lines'} status={status} />
        </Trace>
      </TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

export default function TraceDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="Each status: none, running, pending, error" className="flex-col items-stretch">
        <Trace>
          <Line icon={CheckIcon} title="Read the brief" note="2 s" />
          <Line icon={SearchIcon} title="Searching the notes" note="12 s" status="running" />
          <Line icon={PencilLineIcon} title="Write the summary" note="Next" status="pending" />
          <Line icon={TriangleAlertIcon} title="Could not open the folder" note="Failed" status="error" />
        </Trace>
      </Row>
      <Row label="Titles only" className="flex-col items-stretch">
        <Trace>
          <Line title="Read the brief" />
          <Line title="Searching the notes" status="running" />
          <Line title="Write the summary" status="pending" />
          <Line title="Could not open the folder" status="error" />
        </Trace>
      </Row>
      <Row label="A step that opens, closed" className="flex-col items-stretch">
        <Trace>
          <Step />
        </Trace>
      </Row>
      <Row label="A step that opens, open by default" className="flex-col items-stretch">
        <Trace>
          <Step open />
        </Trace>
      </Row>
      <Row label="A failed step, open" className="flex-col items-stretch">
        <Trace>
          <Step open status="error" />
        </Trace>
      </Row>
      <Row label="A line as a link" className="flex-col items-stretch">
        <Trace>
          <a href="#trace">
            <Line icon={FileTextIcon} title="Open plan.md" more />
          </a>
        </Trace>
      </Row>
    </Specimen>
  )
}
