import { Fragment } from 'react'
import { ScrollArea, ScrollBar } from '@brgv/thread/ui/scroll-area'
import { Separator } from '@brgv/thread/ui/separator'
import { Row, Specimen } from './specimen.tsx'

const MESSAGES = Array.from({ length: 30 }, (_, index) => `Message ${index + 1}`)
const BOXES = Array.from({ length: 10 }, (_, index) => index + 1)

function List({ count }: { count: number }) {
  return (
    <div className="flex flex-col gap-2 p-3 text-sm">
      {MESSAGES.slice(0, count).map((message, index) => (
        <Fragment key={message}>
          {index > 0 && <Separator />}
          <span>{message}</span>
        </Fragment>
      ))}
    </div>
  )
}

function Boxes({ rows }: { rows: number }) {
  return (
    <div className="flex w-max flex-col gap-3 p-3">
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="flex gap-3">
          {BOXES.map(box => (
            <div key={box} className="flex size-20 shrink-0 items-center justify-center rounded-lg bg-muted text-sm text-muted-foreground">
              {row * BOXES.length + box}
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

type Choices = {
  thumb?: 'hatched' | 'filled' | 'outlined'
  blend?: 'along' | 'fixed'
  glow?: 'on' | 'off'
  echoes?: number
  taper?: 'tapered' | 'even'
  thickness?: number
  line?: number
}

export default function ScrollAreaDemo({ glow, taper, ...choices }: Choices) {
  const look = { ...choices, glow: glow !== 'off', taper: taper !== 'even' }
  return (
    <Specimen className="max-w-sm">
      <Row label="Tall list" className="flex-col items-stretch">
        <div className="h-48 overflow-hidden rounded-lg border">
          <ScrollArea className="h-full" {...look}>
            <List count={30} />
          </ScrollArea>
        </div>
      </Row>
      <Row label="Wide row, scrolling sideways" className="flex-col items-stretch">
        <div className="overflow-hidden rounded-lg border">
          <ScrollArea {...look}>
            <Boxes rows={1} />
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>
      </Row>
      <Row label="Both ways" className="flex-col items-stretch">
        <div className="h-48 overflow-hidden rounded-lg border">
          <ScrollArea className="h-full" {...look}>
            <Boxes rows={4} />
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        </div>
      </Row>
      <Row label="Nothing to scroll" className="flex-col items-stretch">
        <div className="h-32 overflow-hidden rounded-lg border">
          <ScrollArea className="h-full" {...look}>
            <List count={3} />
          </ScrollArea>
        </div>
      </Row>
    </Specimen>
  )
}
