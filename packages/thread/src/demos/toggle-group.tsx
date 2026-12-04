import { AlignCenterIcon, AlignLeftIcon, AlignRightIcon, BoldIcon, ItalicIcon, UnderlineIcon } from 'lucide-react'
import { ToggleGroup, ToggleGroupItem } from '@brgv/thread/ui/toggle-group'
import { Row, Specimen } from './specimen.tsx'

const SPANS = ['Day', 'Week', 'Month']

function Alignment() {
  return (
    <>
      <ToggleGroupItem value="left" aria-label="Align left">
        <AlignLeftIcon />
      </ToggleGroupItem>
      <ToggleGroupItem value="center" aria-label="Align centre">
        <AlignCenterIcon />
      </ToggleGroupItem>
      <ToggleGroupItem value="right" aria-label="Align right">
        <AlignRightIcon />
      </ToggleGroupItem>
    </>
  )
}

function Spans() {
  return SPANS.map(span => (
    <ToggleGroupItem key={span} value={span}>
      {span}
    </ToggleGroupItem>
  ))
}

export default function ToggleGroupDemo() {
  return (
    <Specimen>
      <Row label="One at a time">
        <ToggleGroup size="icon" type="single" defaultValue="left">
          <Alignment />
        </ToggleGroup>
        <ToggleGroup type="single" defaultValue="Week">
          <Spans />
        </ToggleGroup>
      </Row>
      <Row label="Several at once">
        <ToggleGroup size="icon" type="multiple" defaultValue={['bold', 'italic']}>
          <ToggleGroupItem value="bold" aria-label="Bold">
            <BoldIcon />
          </ToggleGroupItem>
          <ToggleGroupItem value="italic" aria-label="Italic">
            <ItalicIcon />
          </ToggleGroupItem>
          <ToggleGroupItem value="underline" aria-label="Underline">
            <UnderlineIcon />
          </ToggleGroupItem>
        </ToggleGroup>
      </Row>
      <Row label="Outline">
        <ToggleGroup size="icon" type="single" variant="outline" defaultValue="left">
          <Alignment />
        </ToggleGroup>
        <ToggleGroup type="single" variant="outline" defaultValue="Week">
          <Spans />
        </ToggleGroup>
      </Row>
      <Row label="Joined">
        <ToggleGroup size="icon" type="single" variant="outline" spacing={0} defaultValue="left">
          <Alignment />
        </ToggleGroup>
        <ToggleGroup type="single" variant="outline" spacing={0} defaultValue="Week">
          <Spans />
        </ToggleGroup>
      </Row>
      <Row label="Upright">
        <ToggleGroup type="single" variant="outline" spacing={0} orientation="vertical" defaultValue="Week">
          <Spans />
        </ToggleGroup>
      </Row>
      <Row label="Disabled">
        <ToggleGroup type="single" variant="outline" defaultValue="Week" disabled>
          <Spans />
        </ToggleGroup>
      </Row>
    </Specimen>
  )
}
