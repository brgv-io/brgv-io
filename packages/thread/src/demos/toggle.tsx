import type { ComponentProps } from 'react'
import { BoldIcon, BookmarkIcon } from 'lucide-react'
import { Toggle } from '@brgv/thread/ui/toggle'
import type { ChoicesOf } from '../components.ts'
import { Row, Specimen } from './specimen.tsx'

/** What a toggle holds: at the icon size an icon alone, else an icon and a word. */
function Face({ size, word }: { size: ChoicesOf<'toggle'>['size']; word: string }) {
  if (size === 'icon') return <BoldIcon />
  return (
    <>
      <BookmarkIcon data-icon="inline-start" />
      {word}
    </>
  )
}

export default function ToggleDemo({ variant, size }: ChoicesOf<'toggle'>) {
  // An icon alone needs a name to be read out by.
  const name = size === 'icon' ? 'Bold' : undefined
  return (
    <Specimen>
      <Row label="Off, on">
        <Toggle variant={variant} size={size} aria-label={name}>
          <Face size={size} word="Save" />
        </Toggle>
        <Toggle variant={variant} size={size} defaultPressed aria-label={name}>
          <Face size={size} word="Saved" />
        </Toggle>
      </Row>
      <Row label="Disabled: off, on">
        <Toggle variant={variant} size={size} disabled aria-label={name}>
          <Face size={size} word="Save" />
        </Toggle>
        <Toggle variant={variant} size={size} defaultPressed disabled aria-label={name}>
          <Face size={size} word="Saved" />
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
