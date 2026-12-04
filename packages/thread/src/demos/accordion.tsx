import type { ComponentProps } from 'react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@brgv/thread/ui/accordion'
import { Row, Specimen } from './specimen.tsx'

const QUESTIONS = [
  { value: 'rename', asks: 'How do I rename a project?', says: 'Open the project, press its name and type a new one.' },
  { value: 'undo', asks: 'Can I undo a delete?', says: 'Yes, for thirty days. Deleted projects wait in the bin until then.' },
  { value: 'export', asks: 'Where do exports go?', says: 'To the downloads folder of the device you are on.' },
]

/** The three questions; `locked` names one that cannot be opened. */
function Questions({ locked, ...props }: ComponentProps<typeof Accordion> & { locked?: string }) {
  return (
    <Accordion {...props}>
      {QUESTIONS.map(question => (
        <AccordionItem key={question.value} value={question.value} disabled={question.value === locked}>
          <AccordionTrigger>{question.asks}</AccordionTrigger>
          <AccordionContent>{question.says}</AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  )
}

export default function AccordionDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="All closed">
        <Questions type="single" collapsible />
      </Row>
      <Row label="One at a time">
        <Questions type="single" collapsible defaultValue="rename" />
      </Row>
      <Row label="Several at once">
        <Questions type="multiple" defaultValue={['rename', 'export']} />
      </Row>
      <Row label="One item disabled">
        <Questions type="single" collapsible defaultValue="rename" locked="undo" />
      </Row>
    </Specimen>
  )
}
