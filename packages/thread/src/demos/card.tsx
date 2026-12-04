import type { ComponentProps } from 'react'
import { EllipsisIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@brgv/thread/ui/card'
import { Input } from '@brgv/thread/ui/input'
import { Label } from '@brgv/thread/ui/label'
import { Row, Specimen } from './specimen.tsx'

/** A card with each of its parts, named by its own words. */
function Parts({ size }: { size: 'default' | 'sm' }) {
  return (
    <Card size={size}>
      <CardHeader>
        <CardTitle>Title</CardTitle>
        <CardDescription>Description: a line under the title.</CardDescription>
        <CardAction>
          <Button variant="ghost" size="icon" aria-label={`More actions, ${size}`}>
            <EllipsisIcon />
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>Content: whatever the card holds, at any length.</CardContent>
      <CardFooter>Footer: a closing line or buttons.</CardFooter>
    </Card>
  )
}

export default function CardDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Every part" className="flex-col items-stretch">
        <Parts size="default" />
      </Row>
      <Row label="Small" className="flex-col items-stretch">
        <Parts size="sm" />
      </Row>
      <Row label="With a form" className="flex-col items-stretch">
        <Card>
          <CardHeader>
            <CardTitle>Rename project</CardTitle>
            <CardDescription>The new name shows everywhere the project is listed.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="card-demo-name">Name</Label>
              <Input id="card-demo-name" defaultValue="Untitled" />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="card-demo-folder">Folder</Label>
              <Input id="card-demo-folder" placeholder="Inbox" />
            </div>
          </CardContent>
          <CardFooter className="justify-end gap-2">
            <Button variant="outline">Cancel</Button>
            <Button>Save</Button>
          </CardFooter>
        </Card>
      </Row>
      <Row label="Words only" className="flex-col items-stretch">
        <Card>
          <CardContent>A card can hold nothing but words: no title, no action and no footer, only the frame and its padding.</CardContent>
        </Card>
      </Row>
      <Row label="Title and action only" className="flex-col items-stretch">
        <Card>
          <CardHeader>
            <CardTitle>Inbox</CardTitle>
            <CardAction>
              <Button variant="outline">
                Open
              </Button>
            </CardAction>
          </CardHeader>
        </Card>
      </Row>
    </Specimen>
  )
}

/** One Card, its props set from the viewer's controls. */
export function Playground(props: Pick<ComponentProps<typeof Card>, 'size'>) {
  return (
    <Card className="w-80" {...props}>
      <CardHeader>
        <CardTitle>Inbox</CardTitle>
        <CardDescription>Three new messages.</CardDescription>
      </CardHeader>
      <CardContent>Open it to read them.</CardContent>
    </Card>
  )
}
