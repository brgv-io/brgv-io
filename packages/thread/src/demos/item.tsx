import type { ComponentProps } from 'react'
import { ChevronRightIcon, InboxIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemSeparator, ItemTitle } from '@brgv/thread/ui/item'
import { ICONS } from '../assets.ts'
import type { ChoicesOf } from '../components.ts'
import { Row, Specimen } from './specimen.tsx'

const VARIANTS = ['default', 'outline', 'muted'] as const
const PEOPLE = ['Asha', 'Ben', 'Chen']

export default function ItemDemo({ size }: ChoicesOf<'item'>) {
  return (
    <Specimen className="max-w-md">
      {VARIANTS.map(variant => (
        <Row key={variant} label={variant}>
          <Item variant={variant} size={size}>
            <ItemMedia variant="icon">
              <InboxIcon />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>Inbox</ItemTitle>
              <ItemDescription>Three new messages since this morning.</ItemDescription>
            </ItemContent>
            <ItemActions>
              <Button variant="outline">
                Open
              </Button>
            </ItemActions>
          </Item>
        </Row>
      ))}
      <Row label="Title only">
        <Item variant="outline" size={size}>
          <ItemContent>
            <ItemTitle>Inbox</ItemTitle>
          </ItemContent>
        </Item>
      </Row>
      <Row label="With a picture, as a link">
        <Item variant="outline" size={size} asChild>
          <a href="#item">
            <ItemMedia variant="image">
              <img src={ICONS['icon-small.svg'].url} alt="" />
            </ItemMedia>
            <ItemContent>
              <ItemTitle>brgv</ItemTitle>
              <ItemDescription>Lights up when the cursor is on it.</ItemDescription>
            </ItemContent>
            <ChevronRightIcon className="size-4" />
          </a>
        </Item>
      </Row>
      <Row label="Group with separators">
        <ItemGroup className="gap-0">
          {PEOPLE.map((person, i) => (
            <div key={person} role="listitem">
              {i > 0 && <ItemSeparator className="my-0" />}
              <Item size={size}>
                <ItemContent>
                  <ItemTitle>{person}</ItemTitle>
                </ItemContent>
                <ItemActions>
                  <Button variant="ghost">
                    Invite
                  </Button>
                </ItemActions>
              </Item>
            </div>
          ))}
        </ItemGroup>
      </Row>
    </Specimen>
  )
}

/** One Item, its props set from the viewer's controls. */
export function Playground(props: Pick<ComponentProps<typeof Item>, 'variant' | 'size'>) {
  return (
    <Item className="max-w-md" {...props}>
      <ItemMedia variant="icon">
        <InboxIcon />
      </ItemMedia>
      <ItemContent>
        <ItemTitle>Inbox</ItemTitle>
        <ItemDescription>Three new messages.</ItemDescription>
      </ItemContent>
    </Item>
  )
}
