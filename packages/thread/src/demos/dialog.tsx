import { Button } from '@brgv/thread/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@brgv/thread/ui/dialog'
import { Input } from '@brgv/thread/ui/input'
import { Label } from '@brgv/thread/ui/label'
import { Row, Specimen } from './specimen.tsx'

export default function DialogDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="With a form">
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">Rename project</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Rename project</DialogTitle>
              <DialogDescription>The new name shows everywhere the project is listed.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor="dialog-demo-name">Name</Label>
              <Input id="dialog-demo-name" defaultValue="Untitled" />
            </div>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="outline">Cancel</Button>
              </DialogClose>
              <DialogClose asChild>
                <Button>Save</Button>
              </DialogClose>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </Row>
      <Row label="Words only, no close button">
        <Dialog>
          <DialogTrigger asChild>
            <Button variant="outline">What changed</Button>
          </DialogTrigger>
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>What changed</DialogTitle>
              <DialogDescription>Every component now has a page of its own, showing each of its variants and states.</DialogDescription>
            </DialogHeader>
            <DialogFooter showCloseButton />
          </DialogContent>
        </Dialog>
      </Row>
    </Specimen>
  )
}
