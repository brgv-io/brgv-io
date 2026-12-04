import { BoxIcon, CalendarIcon, FolderIcon, HouseIcon, InboxIcon, MoreHorizontalIcon, PlusIcon, SettingsIcon } from 'lucide-react'
import { Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupAction, SidebarGroupContent, SidebarGroupLabel, SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuAction, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarProvider, SidebarRail, SidebarTrigger } from '@brgv/thread/ui/sidebar'
import { TooltipProvider } from '@brgv/thread/ui/tooltip'
import { Row, Specimen } from './specimen.tsx'

const PAGES = [
  { name: 'Home', icon: HouseIcon },
  { name: 'Inbox', icon: InboxIcon, unread: 12 },
  { name: 'Calendar', icon: CalendarIcon },
]
const PROJECTS = ['Brochure', 'Website']

function Parts() {
  return (
    <>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Workspace">
              <BoxIcon />
              <span>Workspace</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Pages</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {PAGES.map(page => (
                <SidebarMenuItem key={page.name}>
                  <SidebarMenuButton isActive={page.name === 'Inbox'} tooltip={page.name}>
                    <page.icon />
                    <span>{page.name}</span>
                  </SidebarMenuButton>
                  {page.unread && <SidebarMenuBadge>{page.unread}</SidebarMenuBadge>}
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Projects</SidebarGroupLabel>
          <SidebarGroupAction aria-label="Add a project"><PlusIcon /></SidebarGroupAction>
          <SidebarGroupContent>
            <SidebarMenu>
              {PROJECTS.map(project => (
                <SidebarMenuItem key={project}>
                  <SidebarMenuButton tooltip={project}>
                    <FolderIcon />
                    <span>{project}</span>
                  </SidebarMenuButton>
                  <SidebarMenuAction aria-label={`More for ${project}`}><MoreHorizontalIcon /></SidebarMenuAction>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton tooltip="Settings">
              <SettingsIcon />
              <span>Settings</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  )
}

/** A sidebar that opens and closes, kept inside its box: the transform makes the box, not the screen, the frame its
 * fixed panel is placed in, and `h-full` replaces the panel's screen height. Under 768 px it is a sheet instead. */
function Framed({ name, variant, collapsible }: { name: string; variant?: 'floating' | 'inset'; collapsible?: 'icon' }) {
  return (
    <div className="h-40 w-full transform-gpu overflow-hidden rounded-lg border md:h-96">
      <SidebarProvider className="h-full min-h-0">
        <Sidebar variant={variant} collapsible={collapsible} className="h-full">
          <Parts />
          <SidebarRail />
        </Sidebar>
        <SidebarInset className="min-w-0">
          <div className="flex items-center gap-2 p-2">
            <SidebarTrigger aria-label={`Toggle ${name} sidebar`} />
            <span className="text-sm text-muted-foreground">Page</span>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </div>
  )
}

export default function SidebarDemo() {
  return (
    <TooltipProvider>
      <Specimen>
        <Row label="Always open">
          <div className="h-96 w-full overflow-hidden rounded-lg border">
            <SidebarProvider className="h-full min-h-0">
              <Sidebar collapsible="none"><Parts /></Sidebar>
              <SidebarInset className="min-w-0" />
            </SidebarProvider>
          </div>
        </Row>
        <Row label="Collapses to icons">
          <Framed name="icon" collapsible="icon" />
        </Row>
        <Row label="Floating, slides off the side">
          <Framed name="floating" variant="floating" />
        </Row>
        <Row label="Inset, slides off the side">
          <Framed name="inset" variant="inset" />
        </Row>
      </Specimen>
    </TooltipProvider>
  )
}
