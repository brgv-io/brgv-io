import type { ComponentProps } from 'react'
import { BoldIcon, BookmarkIcon } from 'lucide-react'
import { Toggle } from '@brgv/thread/ui/toggle'
import { Row, Specimen } from './specimen.tsx'

const VARIANTS = ['default', 'outline'] as const

export default function ToggleDemo() {
  return (
    <Specimen>
      {VARIANTS.map(variant => (
        <Row key={variant} label={`${variant}: off, on`}>
          <Toggle variant={variant} size="icon" aria-label="Bold, off">
            <BoldIcon />
          </Toggle>
          <Toggle variant={variant} size="icon" defaultPressed aria-label="Bold, on">
            <BoldIcon />
          </Toggle>
          <Toggle variant={variant}>
            <BookmarkIcon data-icon="inline-start" />
            Save
          </Toggle>
          <Toggle variant={variant} defaultPressed>
            <BookmarkIcon data-icon="inline-start" />
            Saved
          </Toggle>
        </Row>
      ))}
      <Row label="Disabled">
        <Toggle variant="outline" disabled>
          Off
        </Toggle>
        <Toggle variant="outline" defaultPressed disabled>
          On
        </Toggle>
      </Row>
    </Specimen>
  )
}

/** One Toggle, its props set from the viewer's controls. */
export function Playground(props: Pick<ComponentProps<typeof Toggle>, 'variant' | 'size'>) {
  return (
    <Toggle aria-label="Bold" {...props}>
      <BoldIcon />
    </Toggle>
  )
}
