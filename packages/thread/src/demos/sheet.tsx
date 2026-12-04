import { Button } from '@brgv/thread/ui/button'
import { Input } from '@brgv/thread/ui/input'
import { Label } from '@brgv/thread/ui/label'
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle, SheetTrigger } from '@brgv/thread/ui/sheet'
import { Row, Specimen } from './specimen.tsx'

const SIDES = [
  { side: 'top', name: 'Top' },
  { side: 'right', name: 'Right' },
  { side: 'bottom', name: 'Bottom' },
  { side: 'left', name: 'Left' },
] as const

function Details({ side, name }: (typeof SIDES)[number]) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="outline">{name}</Button>
      </SheetTrigger>
      <SheetContent side={side}>
        <SheetHeader>
          <SheetTitle>Project details</SheetTitle>
          <SheetDescription>Change the name or the note, then save.</SheetDescription>
        </SheetHeader>
        <div className="flex flex-col gap-4 px-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`sheet-demo-name-${side}`}>Name</Label>
            <Input id={`sheet-demo-name-${side}`} defaultValue="Untitled" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`sheet-demo-note-${side}`}>Note</Label>
            <Input id={`sheet-demo-note-${side}`} placeholder="A few words" />
          </div>
        </div>
        <SheetFooter>
          <SheetClose asChild>
            <Button>Save</Button>
          </SheetClose>
          <SheetClose asChild>
            <Button variant="outline">Cancel</Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

export default function SheetDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Each side, with a form">
        {SIDES.map(entry => (
          <Details key={entry.side} {...entry} />
        ))}
      </Row>
      <Row label="Words only, no close button">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline">What changed</Button>
          </SheetTrigger>
          <SheetContent showCloseButton={false}>
            <SheetHeader>
              <SheetTitle>What changed</SheetTitle>
              <SheetDescription>Every component now has a page of its own, showing each of its variants and states.</SheetDescription>
            </SheetHeader>
            <SheetFooter>
              <SheetClose asChild>
                <Button variant="outline">Close</Button>
              </SheetClose>
            </SheetFooter>
          </SheetContent>
        </Sheet>
      </Row>
    </Specimen>
  )
}
