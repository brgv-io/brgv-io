import { useState } from 'react'
import { CalculatorIcon, CalendarIcon, CreditCardIcon, SettingsIcon, SmileIcon, UserIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList, CommandSeparator, CommandShortcut } from '@brgv/thread/ui/command'
import { Row, Specimen } from './specimen.tsx'

const FRUIT = ['Apple', 'Banana', 'Cherry']
const BOX = 'w-full overflow-hidden rounded-xl border'

function Results() {
  return (
    <CommandList>
      <CommandEmpty>No results found.</CommandEmpty>
      <CommandGroup heading="Suggestions">
        <CommandItem>
          <CalendarIcon />
          Calendar
        </CommandItem>
        <CommandItem>
          <SmileIcon />
          Search emoji
        </CommandItem>
        <CommandItem disabled>
          <CalculatorIcon />
          Calculator (disabled)
        </CommandItem>
      </CommandGroup>
      <CommandSeparator />
      <CommandGroup heading="Settings">
        <CommandItem>
          <UserIcon />
          Profile
          <CommandShortcut>⌘P</CommandShortcut>
        </CommandItem>
        <CommandItem>
          <CreditCardIcon />
          Billing
          <CommandShortcut>⌘B</CommandShortcut>
        </CommandItem>
        <CommandItem>
          <SettingsIcon />
          Settings
          <CommandShortcut>⌘S</CommandShortcut>
        </CommandItem>
      </CommandGroup>
    </CommandList>
  )
}

export default function CommandDemo() {
  const [query, setQuery] = useState('plum')
  const [open, setOpen] = useState(false)
  return (
    <Specimen className="max-w-sm">
      <Row label="Search, two groups, icons, shortcuts, a disabled item">
        <div className={BOX}>
          <Command>
            <CommandInput aria-label="Search commands" placeholder="Type a command or search" />
            <Results />
          </Command>
        </div>
      </Row>
      <Row label="Nothing found">
        <div className={BOX}>
          <Command>
            <CommandInput aria-label="Search with no match" placeholder="Type a command or search" value={query} onValueChange={setQuery} />
            <Results />
          </Command>
        </div>
      </Row>
      <Row label="A list alone, the chosen one ticked">
        <div className={BOX}>
          <Command label="Fruit">
            <CommandList>
              <CommandGroup heading="Fruit">
                {FRUIT.map(fruit => (
                  <CommandItem key={fruit} data-checked={fruit === 'Banana'}>
                    {fruit}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </div>
      </Row>
      <Row label="In a dialog">
        <Button variant="outline" onClick={() => setOpen(true)}>
          Open commands
        </Button>
        <CommandDialog open={open} onOpenChange={setOpen} title="Commands" description="Search for a command to run.">
          <Command>
            <CommandInput aria-label="Search commands in the dialog" placeholder="Type a command or search" />
            <Results />
          </Command>
        </CommandDialog>
      </Row>
    </Specimen>
  )
}
