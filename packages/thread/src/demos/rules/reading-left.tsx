import { InboxIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@brgv/thread/ui/empty'
import { Compare, Sheet } from './compare.tsx'

const TITLE = 'Inbox empty'
const WORDS = 'New messages show up here as they arrive, newest first, and stay until you archive them.'

export default function ReadingLeft() {
  return (
    <Sheet>
      <Compare
        label="Words people read"
        className="items-stretch"
        before={
          <div className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed p-6 text-center text-sm text-balance">
            <InboxIcon className="mb-2 size-6" />
            <p className="font-medium">{TITLE}</p>
            <p className="text-muted-foreground">{WORDS}</p>
            <Button variant="outline" className="mt-2">
              Refresh
            </Button>
          </div>
        }
        after={
          // The thin blue line marks the one edge every line starts from.
          <div className="relative w-full before:absolute before:inset-y-6 before:left-5 before:w-px before:bg-selected">
            <Empty data-sample="reading" className="border">
              <EmptyHeader>
                <EmptyMedia>
                  <InboxIcon className="size-6" />
                </EmptyMedia>
                <EmptyTitle>{TITLE}</EmptyTitle>
                <EmptyDescription>{WORDS}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button variant="outline">Refresh</Button>
              </EmptyContent>
            </Empty>
          </div>
        }
      />
      <Compare
        label="A label inside a shape still centres"
        after={
          <>
            <Button>Save</Button>
            <Button variant="outline" className="w-48">
              Save and close
            </Button>
          </>
        }
      />
    </Sheet>
  )
}
