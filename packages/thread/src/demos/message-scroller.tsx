import { useState } from 'react'
import { Bubble, BubbleContent } from '@brgv/thread/ui/bubble'
import { Button } from '@brgv/thread/ui/button'
import { Message, MessageContent } from '@brgv/thread/ui/message'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@brgv/thread/ui/message-scroller'
import { Row, Specimen } from './specimen.tsx'

const WORDS = [
  'Are you free on Thursday?',
  'In the morning, yes.',
  'Ten o’clock?',
  'Ten is fine.',
  'Shall I book the small room?',
  'Please. The one by the stairs.',
  'Done. It is ours until noon.',
  'I will bring the printed plan.',
  'And I will bring coffee.',
  'Milk, no sugar.',
  'Noted.',
  'See you on Thursday.',
]

/** A chat in a box of fixed height. Opened at the end it follows new messages and offers a way back to the start. */
function Chat({ label, words, atStart = false }: { label: string; words: string[]; atStart?: boolean }) {
  return (
    <div className="h-64 w-full overflow-hidden rounded-lg border">
      <MessageScrollerProvider defaultScrollPosition={atStart ? 'start' : 'end'} autoScroll={!atStart}>
        <MessageScroller>
          <MessageScrollerViewport aria-label={label}>
            <MessageScrollerContent className="p-3">
              {words.map((text, i) => (
                <MessageScrollerItem key={i}>
                  <Message align={i % 2 ? 'end' : 'start'}>
                    <MessageContent>
                      <Bubble variant={i % 2 ? 'default' : 'secondary'}>
                        <BubbleContent>{text}</BubbleContent>
                      </Bubble>
                    </MessageContent>
                  </Message>
                </MessageScrollerItem>
              ))}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          {!atStart && <MessageScrollerButton direction="start" />}
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>
    </div>
  )
}

export default function MessageScrollerDemo() {
  const [added, setAdded] = useState(0)
  const longer = [...WORDS, ...Array.from({ length: added }, (_, i) => `New message ${i + 1}.`)]
  return (
    <Specimen className="max-w-md">
      <Row label="Opened at the start: the button to the end shows">
        <Chat label="Chat opened at the start" words={WORDS} atStart />
      </Row>
      <Row label="Opened at the end, with a button back to the start" className="flex-col items-start">
        <Chat label="Chat opened at the end" words={longer} />
        <Button variant="outline" onClick={() => setAdded(added + 1)}>
          Add a message
        </Button>
      </Row>
      <Row label="Too few messages to scroll: no button">
        <Chat label="Short chat" words={WORDS.slice(0, 2)} />
      </Row>
    </Specimen>
  )
}
