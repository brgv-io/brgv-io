import { CopyIcon } from 'lucide-react'
import { Avatar, AvatarFallback } from '@brgv/thread/ui/avatar'
import { Bubble, BubbleContent } from '@brgv/thread/ui/bubble'
import { Button } from '@brgv/thread/ui/button'
import { Message, MessageAvatar, MessageContent, MessageFooter, MessageGroup, MessageHeader } from '@brgv/thread/ui/message'
import { Row, Specimen } from './specimen.tsx'

const GROUP = ['Morning.', 'The notes from Tuesday are in the shared folder.', 'Shall we go through them at two?']

export default function MessageDemo({ align }: { align: 'start' | 'end' }) {
  // The person's own side takes the primary bubble, the other side the neutral one.
  const variant = align === 'end' ? 'default' : 'secondary'
  return (
    <Specimen className="max-w-md">
      <Row label="With an avatar, header and footer" className="flex-col items-stretch">
        <Message align={align}>
          <MessageAvatar>
            <Avatar>
              <AvatarFallback>SA</AvatarFallback>
            </Avatar>
          </MessageAvatar>
          <MessageContent>
            <MessageHeader>Sam</MessageHeader>
            <Bubble variant={variant}>
              <BubbleContent>The draft is ready to read.</BubbleContent>
            </Bubble>
            <MessageFooter>Sent at 10:24</MessageFooter>
          </MessageContent>
        </Message>
      </Row>
      <Row label="Without an avatar" className="flex-col items-stretch">
        <Message align={align}>
          <MessageContent>
            <Bubble variant={variant}>
              <BubbleContent>Thanks, I will read it after lunch.</BubbleContent>
            </Bubble>
          </MessageContent>
        </Message>
      </Row>
      <Row label="A group" className="flex-col items-stretch">
        <MessageGroup>
          {GROUP.map(words => (
            <Message key={words} align={align}>
              <MessageContent>
                <Bubble variant={variant}>
                  <BubbleContent>{words}</BubbleContent>
                </Bubble>
              </MessageContent>
            </Message>
          ))}
        </MessageGroup>
      </Row>
      <Row label="A group, the avatar on its last message" className="flex-col items-stretch">
        <MessageGroup>
          {GROUP.map((words, i) => (
            <Message key={words} align={align}>
              {/* An empty avatar keeps the earlier messages in line with the last. */}
              <MessageAvatar>
                {i === GROUP.length - 1 && (
                  <Avatar>
                    <AvatarFallback>SA</AvatarFallback>
                  </Avatar>
                )}
              </MessageAvatar>
              <MessageContent>
                <Bubble variant={variant}>
                  <BubbleContent>{words}</BubbleContent>
                </Bubble>
              </MessageContent>
            </Message>
          ))}
        </MessageGroup>
      </Row>
      <Row label="Holding a ghost bubble, for a long answer" className="flex-col items-stretch">
        <Message align={align}>
          <MessageContent>
            <MessageHeader>Answer</MessageHeader>
            <Bubble variant="ghost">
              <BubbleContent>
                A ghost bubble has no frame, so a long answer reads like a page and not like a note. It takes the whole row, and the header above and
                the footer below line up with its words. Short messages keep their bubbles; only the long ones need the room.
              </BubbleContent>
            </Bubble>
            <MessageFooter className="gap-1">
              <span>Written at 10:26</span>
              <Button variant="ghost" size="icon-xs" aria-label="Copy the answer">
                <CopyIcon />
              </Button>
            </MessageFooter>
          </MessageContent>
        </Message>
      </Row>
    </Specimen>
  )
}
