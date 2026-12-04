import { useState } from 'react'
import { CopyIcon, FolderInputIcon, PencilIcon, ShareIcon, TrashIcon } from 'lucide-react'
import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
  ContextMenuTrigger,
} from '@brgv/thread/ui/context-menu'
import { Row, Specimen } from './specimen.tsx'

export default function ContextMenuDemo() {
  const [grid, setGrid] = useState(true)
  const [labels, setLabels] = useState(false)
  const [order, setOrder] = useState('name')
  return (
    <Specimen className="max-w-sm">
      <Row label="Right-click, or long-press on a phone" className="flex-col items-stretch">
        <ContextMenu>
          <ContextMenuTrigger className="flex h-32 w-full items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground">
            Right-click here
          </ContextMenuTrigger>
          <ContextMenuContent className="w-52">
            <ContextMenuGroup>
              <ContextMenuLabel>Project</ContextMenuLabel>
              <ContextMenuItem>
                <PencilIcon />
                Rename
                <ContextMenuShortcut>⌘R</ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuItem>
                <CopyIcon />
                Duplicate
                <ContextMenuShortcut>⌘D</ContextMenuShortcut>
              </ContextMenuItem>
              <ContextMenuSub>
                <ContextMenuSubTrigger>
                  <ShareIcon />
                  Share
                </ContextMenuSubTrigger>
                <ContextMenuSubContent>
                  <ContextMenuItem>Copy link</ContextMenuItem>
                  <ContextMenuItem>Send by email</ContextMenuItem>
                </ContextMenuSubContent>
              </ContextMenuSub>
              <ContextMenuItem disabled>
                <FolderInputIcon />
                Move (disabled)
              </ContextMenuItem>
            </ContextMenuGroup>
            <ContextMenuSeparator />
            <ContextMenuGroup>
              <ContextMenuLabel>Show</ContextMenuLabel>
              <ContextMenuCheckboxItem checked={grid} onCheckedChange={setGrid}>
                Grid
              </ContextMenuCheckboxItem>
              <ContextMenuCheckboxItem checked={labels} onCheckedChange={setLabels}>
                Labels
              </ContextMenuCheckboxItem>
            </ContextMenuGroup>
            <ContextMenuSeparator />
            <ContextMenuGroup>
              <ContextMenuLabel>Order by</ContextMenuLabel>
              <ContextMenuRadioGroup value={order} onValueChange={setOrder}>
                <ContextMenuRadioItem value="name">Name</ContextMenuRadioItem>
                <ContextMenuRadioItem value="date">Date</ContextMenuRadioItem>
                <ContextMenuRadioItem value="size">Size</ContextMenuRadioItem>
              </ContextMenuRadioGroup>
            </ContextMenuGroup>
            <ContextMenuSeparator />
            <ContextMenuItem variant="destructive">
              <TrashIcon />
              Delete
              <ContextMenuShortcut>⌘⌫</ContextMenuShortcut>
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      </Row>
    </Specimen>
  )
}
