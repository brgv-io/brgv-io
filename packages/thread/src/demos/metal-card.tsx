import { MetalCard } from '@brgv/thread/ui/metal-card'
import type { ChoicesOf } from '../components.ts'
import { Row, Specimen } from './specimen.tsx'

const NAMES = { square: 'Square', portrait: 'Portrait', landscape: 'Landscape' } as const

type Choices = Partial<Omit<ChoicesOf<'metal-card'>, 'glow'>> & { glow?: 'on' | 'off' }

/** The card as chosen, a stop for the Tab key: hover it or tab to it to light its edge. */
export default function MetalCardDemo({ shape = 'portrait', glow, ...look }: Choices) {
  return (
    <Specimen className="max-w-2xl">
      <Row label="Hover or focus it" className="justify-center py-6">
        <MetalCard shape={shape} glow={glow !== 'off'} {...look} tabIndex={0}>
          <span className="[font:var(--type-label)] tracking-(--label-tracking) text-muted-foreground uppercase">brgv</span>
          <span className="mt-auto text-base font-medium">{NAMES[shape]}</span>
        </MetalCard>
      </Row>
    </Specimen>
  )
}
