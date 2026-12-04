import { ArrowDownIcon, ArrowUpIcon, CommandIcon, CornerDownLeftIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { Kbd, KbdGroup } from '@brgv/thread/ui/kbd'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@brgv/thread/ui/tooltip'
import { Row, Specimen } from './specimen.tsx'

const KEYS = ['K', '⌘', '⇧', 'Ctrl', 'Esc', 'Enter', 'Space']

export default function KbdDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="Single keys">
        {KEYS.map(key => (
          <Kbd key={key}>{key}</Kbd>
        ))}
      </Row>
      <Row label="Icons as keys">
        <Kbd>
          <CommandIcon aria-label="Command" />
        </Kbd>
        <Kbd>
          <ArrowUpIcon aria-label="Up" />
        </Kbd>
        <Kbd>
          <ArrowDownIcon aria-label="Down" />
        </Kbd>
        <Kbd>
          <CornerDownLeftIcon aria-hidden />
          Enter
        </Kbd>
      </Row>
      <Row label="A combination" className="gap-6">
        <KbdGroup>
          <Kbd>⌘</Kbd>
          <Kbd>K</Kbd>
        </KbdGroup>
        <KbdGroup>
          <Kbd>Ctrl</Kbd>
          <span>+</span>
          <Kbd>Shift</Kbd>
          <span>+</span>
          <Kbd>P</Kbd>
        </KbdGroup>
      </Row>
      <Row label="In a line of words">
        <p className="text-sm text-muted-foreground">
          Press <Kbd>⌘</Kbd> <Kbd>K</Kbd> to search, then <Kbd>Enter</Kbd> to open the first result or <Kbd>Esc</Kbd> to close.
        </p>
      </Row>
      <Row label="Inside a button">
        <Button variant="outline">
          Search
          <Kbd data-icon="inline-end">⌘K</Kbd>
        </Button>
        <Button>
          Send
          <Kbd data-icon="inline-end">Enter</Kbd>
        </Button>
        <Button variant="secondary" disabled>
          Save
          <Kbd data-icon="inline-end">⌘S</Kbd>
        </Button>
      </Row>
      <Row label="Inside a tooltip">
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="outline">Show the shortcut</Button>
            </TooltipTrigger>
            <TooltipContent>
              Save changes <Kbd>⌘S</Kbd>
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </Row>
    </Specimen>
  )
}
