/* Terrain, in the column: the world's elements in build order, each a row with its still, its name and how many
   stages it has, and ⋯ to remove it. "+ Add element" opens the library to search. A row opens its element. What the
   record's check says is shown above the rows. */
import { useState } from 'react'
import { Cloud, Ellipsis, Layers, Mountain, Plus, Trash2 } from 'lucide-react'
import { check, placed, type ElementVersion, type WorldRecord } from '@brgv/world'
import { Alert, AlertDescription, AlertTitle } from '@brgv/thread/ui/alert'
import { Badge } from '@brgv/thread/ui/badge'
import { Button } from '@brgv/thread/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@brgv/thread/ui/command'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@brgv/thread/ui/dropdown-menu'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@brgv/thread/ui/item'
import { Popover, PopoverContent, PopoverTrigger } from '@brgv/thread/ui/popover'
import { LIBRARY, addable, versionOf } from '../library/index.ts'

/** An element's name in this world: "Dunes", or "Dunes 2" for the second of two. */
export function labelIn(record: WorldRecord, at: number): string {
  const placedHere = record.terrain[at]!
  const name = versionOf(placedHere)?.name ?? placedHere.element
  const same = record.terrain.map((each, i) => [each, i] as const).filter(([each]) => each.element === placedHere.element)
  return same.length > 1 ? `${name} ${same.findIndex(([, i]) => i === at) + 1}` : name
}

const stagesOf = (version: ElementVersion | undefined) => (version ? `${version.stages.length} ${version.stages.length === 1 ? 'stage' : 'stages'}` : 'not in the library')

/** What the check says about the record, when it says anything. */
export function Checked({ record }: { record: WorldRecord }) {
  const checked = check(record, LIBRARY)
  if (checked.ok) return null
  return (
    <Alert variant="destructive">
      <AlertTitle>The check says</AlertTitle>
      <AlertDescription>
        {checked.problems.map(problem => <p key={problem}>{problem}</p>)}
      </AlertDescription>
    </Alert>
  )
}

function AddElement({ record, onAdd }: { record: WorldRecord; onAdd: (version: ElementVersion) => void }) {
  const [open, setOpen] = useState(false)
  const here = new Set(record.terrain.map(each => each.element))
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" className="self-start">
          <Plus data-icon="inline-start" />
          Add element
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 gap-0 p-0">
        <Command>
          <CommandInput placeholder="Find an element" />
          <CommandList>
            <CommandEmpty>No element by that name.</CommandEmpty>
            <CommandGroup heading="Library">
              {addable().map(version => (
                <CommandItem
                  key={version.id}
                  value={`${version.name} ${version.says}`}
                  onSelect={() => {
                    setOpen(false)
                    onAdd(version)
                  }}
                >
                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-medium">{version.name}</span>
                    <span className="type-caption line-clamp-2 text-muted-foreground">{version.says}</span>
                  </div>
                  {here.has(version.id) && <Badge variant="outline">in this world</Badge>}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
          <p className="type-caption border-t p-3 text-muted-foreground">New kinds are made by agents, outside the lab.</p>
        </Command>
      </PopoverContent>
    </Popover>
  )
}

export interface TerrainColumnProps {
  readonly record: WorldRecord
  readonly change: (make: (record: WorldRecord) => WorldRecord) => void
  readonly onOpen: (at: number) => void
  readonly onRemoved: () => void
}

export function TerrainColumn({ record, change, onOpen, onRemoved }: TerrainColumnProps) {
  const remove = (at: number) => {
    change(now => ({ ...now, terrain: now.terrain.filter((_, i) => i !== at) }))
    onRemoved()
  }
  const add = (version: ElementVersion) => {
    change(now => ({ ...now, terrain: [...now.terrain, placed(version)] }))
    onOpen(record.terrain.length)
  }
  return (
    <div className="flex flex-col gap-4">
      <Checked record={record} />
      {record.terrain.length > 0 ? (
        <ItemGroup className="gap-2">
          {record.terrain.map((each, at) => {
            const version = versionOf(each)
            const label = labelIn(record, at)
            const Icon = version?.gives.includes('shape') ? Mountain : version?.gives.includes('air') ? Cloud : Layers
            return (
              <Item key={at} variant="outline" data-cursor="ring" className="cursor-pointer hover:bg-muted/50" onClick={() => onOpen(at)}>
                <ItemMedia variant="icon">
                  <Icon />
                </ItemMedia>
                <ItemContent>
                  <ItemTitle>
                    <Button variant="link" className="h-auto p-0 text-foreground" onClick={event => (event.stopPropagation(), onOpen(at))}>{label}</Button>
                  </ItemTitle>
                  <ItemDescription>{`${stagesOf(version)} · v${each.version}`}</ItemDescription>
                </ItemContent>
                <ItemActions onClick={event => event.stopPropagation()}>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon-sm" aria-label={`More for ${label}`}>
                        <Ellipsis />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem variant="destructive" onSelect={() => remove(at)}>
                        <Trash2 />
                        Remove
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </ItemActions>
              </Item>
            )
          })}
        </ItemGroup>
      ) : (
        <p className="type-body text-muted-foreground">Terrain has no elements yet. Add one from the library to start the land; each one builds on the land those before it left.</p>
      )}
      <AddElement record={record} onAdd={add} />
    </div>
  )
}
