import type { ComponentProps } from 'react'
import { Bubble, BubbleContent, BubbleGroup, BubbleReactions } from '@brgv/thread/ui/bubble'
import type { ChoicesOf } from '../components.ts'
import { Row, Specimen } from './specimen.tsx'

const VARIANTS = {
  default: 'Default: the person’s own side of a chat.',
  secondary: 'Secondary: the neutral surface for the other side.',
  muted: 'Muted: quieter, for notes and supporting words.',
  tinted: 'Tinted: a softer primary, where the full fill is too strong.',
  outline: 'Outline: framed by a line instead of a fill.',
  destructive: 'Destructive: an error or a failed action.',
  ghost: 'Ghost: no frame at all, and free to take the whole row. For long answers.',
} as const

export default function BubbleDemo({ align }: ChoicesOf<'bubble'>) {
  return (
    <Specimen className="max-w-md">
      <Row label="Variants" className="flex-col items-stretch">
        {Object.entries(VARIANTS).map(([variant, says]) => (
          <Bubble key={variant} variant={variant as keyof typeof VARIANTS} align={align}>
            <BubbleContent>{says}</BubbleContent>
          </Bubble>
        ))}
      </Row>
      <Row label="Grouped" className="flex-col items-stretch">
        <BubbleGroup>
          <Bubble variant="secondary" align={align}>
            <BubbleContent>One line.</BubbleContent>
          </Bubble>
          <Bubble variant="secondary" align={align}>
            <BubbleContent>Then a longer one that wraps on to a second line, to show the corners on a taller bubble.</BubbleContent>
          </Bubble>
        </BubbleGroup>
      </Row>
      <Row label="With reactions" className="flex-col items-stretch gap-8">
        <Bubble variant="secondary" align={align}>
          <BubbleContent>Shipped it this morning.</BubbleContent>
          <BubbleReactions role="img" aria-label="Reactions: thumbs up, fire">
            <span>👍</span>
            <span>🔥</span>
          </BubbleReactions>
        </Bubble>
        <Bubble align={align}>
          <BubbleContent>Reactions can sit on top, at the start.</BubbleContent>
          <BubbleReactions side="top" align="start" role="img" aria-label="Reaction: eyes">
            <span>👀</span>
          </BubbleReactions>
        </Bubble>
      </Row>
      <Row label="As a button" className="flex-col items-stretch">
        <Bubble variant="outline" align={align}>
          <BubbleContent asChild>
            <button type="button">Press me: I light up under the cursor.</button>
          </BubbleContent>
        </Bubble>
      </Row>
    </Specimen>
  )
}

/** One Bubble, its props set from the viewer's controls. */
export function Playground(props: Pick<ComponentProps<typeof Bubble>, 'variant' | 'align'>) {
  return (
    <BubbleGroup className="w-80">
      <Bubble {...props}>
        <BubbleContent>See you at nine.</BubbleContent>
      </Bubble>
    </BubbleGroup>
  )
}
