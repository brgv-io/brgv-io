import type { ComponentProps } from 'react'
import { CheckIcon, PlusIcon } from 'lucide-react'
import { Avatar, AvatarBadge, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarImage } from '@brgv/thread/ui/avatar'
import { ICONS } from '@brgv/logo/files'
import { Row, Specimen } from './specimen.tsx'

const SIZES = ['sm', 'default', 'lg'] as const
const INITIALS = ['AB', 'CD', 'EF']

export default function AvatarDemo() {
  return (
    <Specimen className="max-w-md">
      <Row label="Sizes, with two letters">
        {SIZES.map((size, i) => (
          <Avatar key={size} size={size}>
            <AvatarFallback>{INITIALS[i]}</AvatarFallback>
          </Avatar>
        ))}
      </Row>
      <Row label="With a picture">
        {SIZES.map(size => (
          <Avatar key={size} size={size}>
            <AvatarImage src={ICONS['icon-small.svg'].url} alt="The brgv icon" />
            <AvatarFallback>BR</AvatarFallback>
          </Avatar>
        ))}
      </Row>
      <Row label="With a badge">
        {SIZES.map((size, i) => (
          <Avatar key={size} size={size}>
            <AvatarFallback>{INITIALS[i]}</AvatarFallback>
            <AvatarBadge />
          </Avatar>
        ))}
      </Row>
      <Row label="With an icon in the badge (hidden when small)">
        {SIZES.map((size, i) => (
          <Avatar key={size} size={size}>
            <AvatarFallback>{INITIALS[i]}</AvatarFallback>
            <AvatarBadge>
              <CheckIcon aria-label="Checked" />
            </AvatarBadge>
          </Avatar>
        ))}
      </Row>
      <Row label="Group">
        <AvatarGroup>
          {INITIALS.map(initials => (
            <Avatar key={initials}>
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
          ))}
        </AvatarGroup>
      </Row>
      <Row label="Group with a count" className="gap-6">
        {SIZES.map(size => (
          <AvatarGroup key={size}>
            {INITIALS.map(initials => (
              <Avatar key={initials} size={size}>
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            ))}
            <AvatarGroupCount>+4</AvatarGroupCount>
          </AvatarGroup>
        ))}
      </Row>
      <Row label="Group ending in an icon">
        <AvatarGroup>
          {INITIALS.map(initials => (
            <Avatar key={initials}>
              <AvatarFallback>{initials}</AvatarFallback>
            </Avatar>
          ))}
          <AvatarGroupCount>
            <PlusIcon aria-label="Add someone" />
          </AvatarGroupCount>
        </AvatarGroup>
      </Row>
    </Specimen>
  )
}

/** One Avatar, its props set from the viewer's controls. */
export function Playground(props: Pick<ComponentProps<typeof Avatar>, 'size'>) {
  return (
    <Avatar {...props}>
      <AvatarFallback>BR</AvatarFallback>
    </Avatar>
  )
}
