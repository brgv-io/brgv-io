import { ArrowUpRightIcon, CheckIcon } from 'lucide-react'
import { Badge } from '@brgv/thread/ui/badge'
import { Spinner } from '@brgv/thread/ui/spinner'
import type { ChoicesOf } from '../components.ts'
import { Row, Specimen } from './specimen.tsx'

const VARIANTS = ['default', 'secondary', 'destructive', 'outline', 'ghost', 'link'] as const
const COUNTS = ['3', '12', '99+', '7', '40', '1']

export default function BadgeDemo({ tone }: Partial<ChoicesOf<'badge'>>) {
  return (
    <Specimen>
      <Row label="Variants">
        {VARIANTS.map(variant => (
          <Badge key={variant} variant={variant} tone={tone} className="capitalize">
            {variant}
          </Badge>
        ))}
      </Row>
      <Row label="With an icon before">
        {VARIANTS.map(variant => (
          <Badge key={variant} variant={variant} tone={tone}>
            <CheckIcon data-icon="inline-start" />
            Done
          </Badge>
        ))}
      </Row>
      <Row label="With an icon after">
        {VARIANTS.map(variant => (
          <Badge key={variant} variant={variant} tone={tone}>
            Open
            <ArrowUpRightIcon data-icon="inline-end" />
          </Badge>
        ))}
      </Row>
      <Row label="As a link">
        {VARIANTS.map(variant => (
          <Badge key={variant} variant={variant} tone={tone} asChild>
            <a href="#badge" className="capitalize">
              {variant}
            </a>
          </Badge>
        ))}
      </Row>
      <Row label="A number only">
        {VARIANTS.map((variant, i) => (
          <Badge key={variant} variant={variant} tone={tone}>
            {COUNTS[i]}
          </Badge>
        ))}
      </Row>
      <Row label="Loading">
        <Badge variant="secondary" tone={tone}>
          <Spinner data-icon="inline-start" />
          Saving
        </Badge>
        <Badge variant="outline" tone={tone}>
          <Spinner data-icon="inline-start" />
          Saving
        </Badge>
      </Row>
      <Row label="Invalid">
        <Badge variant="outline" tone={tone} aria-invalid>
          Failed
        </Badge>
        <Badge variant="secondary" tone={tone} aria-invalid>
          Failed
        </Badge>
      </Row>
    </Specimen>
  )
}

