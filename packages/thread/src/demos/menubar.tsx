import { useState } from 'react'
import { ClipboardIcon, CopyIcon, ScissorsIcon, TrashIcon } from 'lucide-react'
import {
  Menubar,
  MenubarCheckboxItem,
  MenubarContent,
  MenubarGroup,
  MenubarItem,
  MenubarLabel,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger,
} from '@brgv/thread/ui/menubar'
import { Row, Specimen } from './specimen.tsx'

export default function MenubarDemo() {
  const [sidebar, setSidebar] = useState(true)
  const [statusBar, setStatusBar] = useState(false)
  const [density, setDensity] = useState('comfortable')
  return (
    <Specimen className="max-w-sm">
      <Row label="Items, shortcuts, a submenu, ticks and one-of-a-list">
        <Menubar>
          <MenubarMenu>
            <MenubarTrigger>File</MenubarTrigger>
            <MenubarContent>
              <MenubarItem>
                New file <MenubarShortcut>⌘N</MenubarShortcut>
              </MenubarItem>
              <MenubarItem>
                Open <MenubarShortcut>⌘O</MenubarShortcut>
              </MenubarItem>
              <MenubarSub>
                <MenubarSubTrigger>Share</MenubarSubTrigger>
                <MenubarSubContent>
                  <MenubarItem>Copy link</MenubarItem>
                  <MenubarItem>Send by email</MenubarItem>
                </MenubarSubContent>
              </MenubarSub>
              <MenubarItem disabled>
                Print (disabled) <MenubarShortcut>⌘P</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem variant="destructive">
                <TrashIcon />
                Delete
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>Edit</MenubarTrigger>
            <MenubarContent>
              <MenubarItem inset>
                Undo <MenubarShortcut>⌘Z</MenubarShortcut>
              </MenubarItem>
              <MenubarItem inset>
                Redo <MenubarShortcut>⇧⌘Z</MenubarShortcut>
              </MenubarItem>
              <MenubarSeparator />
              <MenubarItem>
                <ScissorsIcon />
                Cut <MenubarShortcut>⌘X</MenubarShortcut>
              </MenubarItem>
              <MenubarItem>
                <CopyIcon />
                Copy <MenubarShortcut>⌘C</MenubarShortcut>
              </MenubarItem>
              <MenubarItem>
                <ClipboardIcon />
                Paste <MenubarShortcut>⌘V</MenubarShortcut>
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
          <MenubarMenu>
            <MenubarTrigger>View</MenubarTrigger>
            <MenubarContent>
              <MenubarGroup>
                <MenubarLabel inset>Show</MenubarLabel>
                <MenubarCheckboxItem checked={sidebar} onCheckedChange={setSidebar}>
                  Sidebar
                </MenubarCheckboxItem>
                <MenubarCheckboxItem checked={statusBar} onCheckedChange={setStatusBar}>
                  Status bar
                </MenubarCheckboxItem>
              </MenubarGroup>
              <MenubarSeparator />
              <MenubarGroup>
                <MenubarLabel inset>Density</MenubarLabel>
                <MenubarRadioGroup value={density} onValueChange={setDensity}>
                  <MenubarRadioItem value="compact">Compact</MenubarRadioItem>
                  <MenubarRadioItem value="comfortable">Comfortable</MenubarRadioItem>
                  <MenubarRadioItem value="wide">Wide</MenubarRadioItem>
                </MenubarRadioGroup>
              </MenubarGroup>
            </MenubarContent>
          </MenubarMenu>
        </Menubar>
      </Row>
    </Specimen>
  )
}
