import { Fragment, type ComponentProps } from 'react'
import { Separator } from '@brgv/thread/ui/separator'
import { Row, Specimen } from './specimen.tsx'

const FOLDERS = ['Inbox', 'Drafts', 'Sent', 'Archive']

export default function SeparatorDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Horizontal, between blocks" className="flex-col items-stretch gap-4 text-sm">
        <p>The first block of words sits above the line.</p>
        <Separator />
        <p className="text-muted-foreground">The second sits below it, as a thing apart.</p>
      </Row>
      <Row label="Vertical, between words in a line">
        <div className="flex h-5 items-center gap-4 text-sm">
          <span>Day</span>
          <Separator orientation="vertical" />
          <span>Week</span>
          <Separator orientation="vertical" />
          <span>Month</span>
        </div>
      </Row>
      <Row label="In a list">
        <div className="flex w-48 flex-col gap-2 text-sm">
          {FOLDERS.map((folder, index) => (
            <Fragment key={folder}>
              {index > 0 && <Separator />}
              <span>{folder}</span>
            </Fragment>
          ))}
        </div>
      </Row>
      <Row label="Both together" className="flex-col items-stretch gap-4 text-sm">
        <div className="flex flex-col gap-1">
          <span className="font-medium">Fruit</span>
          <span className="text-muted-foreground">What is in season this month.</span>
        </div>
        <Separator />
        <div className="flex h-5 items-center gap-4">
          <span>Apple</span>
          <Separator orientation="vertical" />
          <span>Pear</span>
          <Separator orientation="vertical" />
          <span>Quince</span>
        </div>
      </Row>
      <Row label="Vertical, between taller blocks">
        <div className="flex h-12 items-center gap-4 text-sm">
          <div className="flex flex-col gap-1">
            <span className="font-medium">12</span>
            <span className="text-muted-foreground">Open</span>
          </div>
          <Separator orientation="vertical" />
          <div className="flex flex-col gap-1">
            <span className="font-medium">48</span>
            <span className="text-muted-foreground">Closed</span>
          </div>
        </div>
      </Row>
    </Specimen>
  )
}

/** One Separator, its props set from the viewer's controls. */
export function Playground(props: Pick<ComponentProps<typeof Separator>, 'orientation'>) {
  return (
    <div className="flex h-24 w-64 items-center justify-center">
      <Separator {...props} />
    </div>
  )
}
