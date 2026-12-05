import { useState } from 'react'
import { Button } from '@brgv/thread/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@brgv/thread/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@brgv/thread/ui/dropdown-menu'
import { Compare, Sheet } from './compare.tsx'

/** A press shows a fixed panel with the entrance it had before the rule; each press plays it again. */
function Replay({ label, entrance, children }: { label: string; entrance: string; children: React.ReactNode }) {
  const [plays, setPlays] = useState(0)
  return (
    <div className="flex w-full flex-col items-start gap-3">
      <Button variant="outline" onClick={() => setPlays(plays + 1)}>
        {label}
      </Button>
      {plays > 0 && (
        <div key={plays} data-sample="entrance" className={`w-full max-w-64 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 animate-in fade-in-0 ${entrance}`}>
          {children}
        </div>
      )}
    </div>
  )
}

export default function Arrival() {
  return (
    <Sheet>
      <Compare
        label="A layer: a dialog"
        className="items-start"
        before={
          <Replay label="Open" entrance="zoom-in-95 duration-100">
            It grows out of nowhere, from 95%.
          </Replay>
        }
        after={
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">Open</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>It rises into place</DialogTitle>
                <DialogDescription>Three echoes trail under it and merge as it stops.</DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button>Close</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        }
      />
      <Compare
        label="A quick answer: a menu"
        className="items-start"
        before={
          <Replay label="Open" entrance="zoom-in-95 slide-in-from-top-2 duration-100">
            It grows and slides down.
          </Replay>
        }
        after={
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline">Open</Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem>It only fades in</DropdownMenuItem>
              <DropdownMenuItem>No zoom</DropdownMenuItem>
              <DropdownMenuItem>No travel</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      />
    </Sheet>
  )
}
