import { PlusIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { Kbd } from '@brgv/thread/ui/kbd'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@brgv/thread/ui/tooltip'
import { Row, Specimen } from './specimen.tsx'

const SIDES = [
  { side: 'top', name: 'Top' },
  { side: 'right', name: 'Right' },
  { side: 'bottom', name: 'Bottom' },
  { side: 'left', name: 'Left' },
] as const

export default function TooltipDemo() {
  return (
    // Every tooltip needs a provider above it; the component does not add one itself.
    <TooltipProvider>
      <Specimen className="max-w-sm">
        <Row label="On an icon button">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline" size="icon" aria-label="Add item">
                <PlusIcon />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Add item</TooltipContent>
          </Tooltip>
        </Row>
        <Row label="Each side">
          {SIDES.map(({ side, name }) => (
            <Tooltip key={side}>
              <TooltipTrigger asChild>
                <Button variant="outline">{name}</Button>
              </TooltipTrigger>
              <TooltipContent side={side}>On the {side}</TooltipContent>
            </Tooltip>
          ))}
        </Row>
        <Row label="With a keyboard shortcut">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline">Save</Button>
            </TooltipTrigger>
            <TooltipContent>
              Save changes <Kbd>⌘S</Kbd>
            </TooltipContent>
          </Tooltip>
        </Row>
        <Row label="Long words wrap">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline">Archive</Button>
            </TooltipTrigger>
            <TooltipContent>Archived items leave the list but stay in search, and can be brought back at any time.</TooltipContent>
          </Tooltip>
        </Row>
        <Row label="On a disabled button">
          <Tooltip>
            {/* A disabled button takes no pointer or focus, so the wrapper is the trigger. */}
            <TooltipTrigger asChild>
              <span tabIndex={0} className="inline-block w-fit">
                <Button variant="outline" disabled>
                  Publish
                </Button>
              </span>
            </TooltipTrigger>
            <TooltipContent>Nothing to publish yet</TooltipContent>
          </Tooltip>
        </Row>
      </Specimen>
    </TooltipProvider>
  )
}
