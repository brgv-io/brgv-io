import type { ComponentProps } from 'react'
import { CalendarIcon, FolderIcon, UserPlusIcon } from 'lucide-react'
import { Marker, MarkerContent, MarkerIcon } from '@brgv/thread/ui/marker'
import { Spinner } from '@brgv/thread/ui/spinner'
import { Row, Specimen } from './specimen.tsx'

export default function MarkerDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="Default" className="flex-col items-stretch">
        <Marker>
          <MarkerContent>Sam joined the chat</MarkerContent>
        </Marker>
      </Row>
      <Row label="Separator" className="flex-col items-stretch">
        <Marker variant="separator">
          <MarkerContent>Thursday 3 December</MarkerContent>
        </Marker>
      </Row>
      <Row label="Border" className="flex-col items-stretch">
        <Marker variant="border">
          <MarkerContent>Moved to the Plans folder</MarkerContent>
        </Marker>
      </Row>
      <Row label="With an icon" className="flex-col items-stretch gap-5">
        <Marker>
          <MarkerIcon>
            <UserPlusIcon />
          </MarkerIcon>
          <MarkerContent>Sam joined the chat</MarkerContent>
        </Marker>
        <Marker variant="separator">
          <MarkerIcon>
            <CalendarIcon />
          </MarkerIcon>
          <MarkerContent>Thursday 3 December</MarkerContent>
        </Marker>
        <Marker variant="border">
          <MarkerIcon>
            <FolderIcon />
          </MarkerIcon>
          <MarkerContent>Moved to the Plans folder</MarkerContent>
        </Marker>
      </Row>
      <Row label="With a link inside" className="flex-col items-stretch gap-5">
        <Marker>
          <MarkerContent>
            Renamed to Winter plans. <a href="#marker">Undo</a>
          </MarkerContent>
        </Marker>
        <Marker variant="separator">
          <MarkerContent>
            12 earlier messages. <a href="#marker">Show them</a>
          </MarkerContent>
        </Marker>
      </Row>
      <Row label="The whole marker as a link" className="flex-col items-stretch">
        <Marker asChild>
          <a href="#marker">
            <MarkerIcon>
              <FolderIcon />
            </MarkerIcon>
            <MarkerContent>Open the Plans folder</MarkerContent>
          </a>
        </Marker>
      </Row>
      <Row label="While waiting" className="flex-col items-stretch">
        <Marker role="status">
          <MarkerIcon>
            <Spinner />
          </MarkerIcon>
          <MarkerContent>Looking through the notes</MarkerContent>
        </Marker>
      </Row>
    </Specimen>
  )
}

/** One Marker, its props set from the viewer's controls. */
export function Playground(props: Pick<ComponentProps<typeof Marker>, 'variant'>) {
  return (
    <Marker {...props}>
      <MarkerIcon>
        <CalendarIcon />
      </MarkerIcon>
      <MarkerContent>Moved to Friday</MarkerContent>
    </Marker>
  )
}
