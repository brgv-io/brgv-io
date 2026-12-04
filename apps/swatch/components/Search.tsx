'use client'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@brgv/thread/ui/command'
import { withCommand } from '@brgv/thread/ui/wheel-menu'
import type { Node } from '@/lib/tree'

/** Every item under `nodes`, with the names of the levels that lead to it. */
const itemsUnder = (nodes: readonly Node[], trail: readonly string[] = []): { node: Node; trail: readonly string[] }[] =>
  nodes.flatMap(node => (node.href ? [{ node, trail }] : itemsUnder(node.children, [...trail, node.name])))

/** A search over every item of every package, opened with ⌘F from anywhere. Choosing an item goes to it. */
export function Search({ tree, open, onOpenChange }: { tree: readonly Node[]; open: boolean; onOpenChange: (open: boolean) => void }) {
  const router = useRouter()
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!withCommand(e) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 'f') return
      e.preventDefault()
      onOpenChange(true)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onOpenChange])

  return (
    <CommandDialog title="Search" description="Search every item of every package." open={open} onOpenChange={onOpenChange}>
      <Command>
        <CommandInput placeholder="Search items" />
        <CommandList>
          <CommandEmpty>No items match.</CommandEmpty>
          {tree.map(pkg => (
            <CommandGroup key={pkg.id} heading={pkg.name}>
              {itemsUnder(pkg.children).map(({ node, trail }) => (
                <CommandItem
                  key={node.id}
                  data-href={node.href}
                  value={[...trail, node.name, node.href].join(' ')}
                  onSelect={() => {
                    onOpenChange(false)
                    router.push(node.href!)
                  }}
                >
                  {node.name}
                  <span className="ml-auto type-caption text-muted-foreground">{trail.join(' · ')}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  )
}
