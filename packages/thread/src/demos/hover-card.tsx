import type { ComponentProps } from 'react'
import { Button } from '@brgv/thread/ui/button'
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@brgv/thread/ui/hover-card'
import { Row, Specimen } from './specimen.tsx'

const SIDES = [
  { side: 'top', name: 'Top' },
  { side: 'right', name: 'Right' },
  { side: 'bottom', name: 'Bottom' },
  { side: 'left', name: 'Left' },
] as const

const ALIGNMENTS = [
  { align: 'start', name: 'Start' },
  { align: 'center', name: 'Centre' },
  { align: 'end', name: 'End' },
] as const

type PeekProps = Pick<ComponentProps<typeof HoverCardContent>, 'side' | 'align'> & { link: string; openDelay?: number; closeDelay?: number }

function Peek({ link, side, align, openDelay, closeDelay }: PeekProps) {
  return (
    <HoverCard openDelay={openDelay} closeDelay={closeDelay}>
      <HoverCardTrigger asChild>
        <Button variant="link">{link}</Button>
      </HoverCardTrigger>
      <HoverCardContent side={side} align={align}>
        <div className="flex flex-col gap-1.5">
          <h3 className="font-medium">Release notes</h3>
          <p>Every component has a page of its own.</p>
          <p>Each page shows its variants and states.</p>
          <p className="text-xs text-muted-foreground">Updated 1 December 2026</p>
        </div>
      </HoverCardContent>
    </HoverCard>
  )
}

export default function HoverCardDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="On a link, after a short wait">
        <Peek link="Release notes" />
      </Row>
      <Row label="No wait">
        <Peek link="Opens at once" openDelay={0} closeDelay={0} />
      </Row>
      <Row label="Each side">
        {SIDES.map(({ side, name }) => (
          <Peek key={side} link={name} side={side} />
        ))}
      </Row>
      <Row label="Each alignment">
        {ALIGNMENTS.map(({ align, name }) => (
          <Peek key={align} link={name} align={align} />
        ))}
      </Row>
    </Specimen>
  )
}
