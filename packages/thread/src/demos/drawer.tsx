import type { ReactNode } from 'react'
import { Button } from '@brgv/thread/ui/button'
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle, DrawerTrigger } from '@brgv/thread/ui/drawer'
import { Row, Specimen } from './specimen.tsx'

const OTHER_DIRECTIONS = [
  { direction: 'top', name: 'Top' },
  { direction: 'right', name: 'Right' },
  { direction: 'left', name: 'Left' },
] as const

const LINES = [
  'Monday: sort the inbox and answer what is short.',
  'Tuesday: write the outline and send it round.',
  'Wednesday: draw the first three screens.',
  'Thursday: build the list and the empty state.',
  'Friday: test on a phone and note what breaks.',
  'Saturday: nothing planned.',
  'Sunday: read the notes and plan the week.',
  'Next Monday: start again from the top.',
]

function Plan({ opener, direction, children }: { opener: string; direction?: 'top' | 'right' | 'bottom' | 'left'; children?: ReactNode }) {
  return (
    <Drawer direction={direction}>
      <DrawerTrigger asChild>
        <Button variant="outline">{opener}</Button>
      </DrawerTrigger>
      <DrawerContent>
        <DrawerHeader>
          <DrawerTitle>Plan for the week</DrawerTitle>
          <DrawerDescription>One line for each day.</DrawerDescription>
        </DrawerHeader>
        {children}
        <DrawerFooter>
          <DrawerClose asChild>
            <Button>Save</Button>
          </DrawerClose>
          <DrawerClose asChild>
            <Button variant="outline">Cancel</Button>
          </DrawerClose>
        </DrawerFooter>
      </DrawerContent>
    </Drawer>
  )
}

export default function DrawerDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="From the bottom, with a handle">
        <Plan opener="Open drawer">
          <p className="px-4 text-muted-foreground">Drag the handle down, or press outside, to close.</p>
        </Plan>
      </Row>
      <Row label="Other directions">
        {OTHER_DIRECTIONS.map(({ direction, name }) => (
          <Plan key={direction} opener={name} direction={direction}>
            <p className="px-4 text-muted-foreground">This one comes from the {direction}.</p>
          </Plan>
        ))}
      </Row>
      <Row label="Long words scroll">
        <Plan opener="Long drawer">
          <div className="flex flex-col gap-3 overflow-y-auto px-4">
            {LINES.concat(LINES).map((line, index) => (
              <p key={index}>{line}</p>
            ))}
          </div>
        </Plan>
      </Row>
    </Specimen>
  )
}
