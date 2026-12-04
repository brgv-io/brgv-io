import { FolderIcon, InboxIcon, PlusIcon, SearchIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@brgv/thread/ui/empty'
import { Row, Specimen } from './specimen.tsx'

export default function EmptyDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="Every part, media as an icon" className="flex-col items-stretch">
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FolderIcon />
            </EmptyMedia>
            <EmptyTitle>No projects yet</EmptyTitle>
            <EmptyDescription>Projects you start or import are listed here.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <div className="flex flex-wrap gap-2">
              <Button>
                <PlusIcon data-icon="inline-start" />
                New project
              </Button>
              <Button variant="outline">Import</Button>
            </div>
          </EmptyContent>
        </Empty>
      </Row>
      <Row label="Media as it comes" className="flex-col items-stretch">
        <Empty>
          <EmptyHeader>
            <EmptyMedia>
              <InboxIcon className="size-10" />
            </EmptyMedia>
            <EmptyTitle>Inbox empty</EmptyTitle>
            <EmptyDescription>New messages show up here as they arrive.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline">Refresh</Button>
          </EmptyContent>
        </Empty>
      </Row>
      <Row label="Words only" className="flex-col items-stretch">
        <Empty>
          <EmptyHeader>
            <EmptyTitle>Nothing archived</EmptyTitle>
            <EmptyDescription>Items you archive are kept here for thirty days.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </Row>
      <Row label="Small, inside a box" className="flex-col items-stretch">
        <div className="flex rounded-lg border">
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <SearchIcon />
              </EmptyMedia>
              <EmptyTitle>No results</EmptyTitle>
              <EmptyDescription>Try a shorter search.</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button variant="outline">Clear search</Button>
            </EmptyContent>
          </Empty>
        </div>
      </Row>
    </Specimen>
  )
}
