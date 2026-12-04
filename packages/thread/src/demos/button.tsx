import type { ComponentProps } from 'react'
import { ArrowRightIcon, PlusIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { Input } from '@brgv/thread/ui/input'
import { Spinner } from '@brgv/thread/ui/spinner'
import { Row, Specimen } from './specimen.tsx'

const VARIANTS = ['default', 'secondary', 'outline', 'ghost', 'destructive', 'link'] as const

export default function ButtonDemo() {
  return (
    <Specimen>
      <Row label="Variants">
        {VARIANTS.map(variant => (
          <Button key={variant} variant={variant} className="capitalize">
            {variant}
          </Button>
        ))}
      </Row>
      <Row label="With an icon">
        <Button>
          <PlusIcon data-icon="inline-start" />
          New item
        </Button>
        <Button variant="secondary">
          <PlusIcon data-icon="inline-start" />
          New item
        </Button>
        <Button variant="outline">
          Continue
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
        <Button variant="ghost">
          Continue
          <ArrowRightIcon data-icon="inline-end" />
        </Button>
      </Row>
      <Row label="Icon only">
        {VARIANTS.filter(variant => variant !== 'link').map(variant => (
          <Button key={variant} variant={variant} size="icon" aria-label={`Add, ${variant}`}>
            <PlusIcon />
          </Button>
        ))}
      </Row>
      <Row label="Beside an input" className="flex-nowrap">
        <Input aria-label="Email address" placeholder="Email address" />
        <Button>Subscribe</Button>
      </Row>
      <Row label="Inside other components only">
        <Button variant="outline" size="sm">
          Small
        </Button>
        <Button variant="outline" size="xs">
          Extra small
        </Button>
        <Button variant="outline" size="icon-sm" aria-label="Add, small">
          <PlusIcon />
        </Button>
        <Button variant="outline" size="icon-xs" aria-label="Add, extra small">
          <PlusIcon />
        </Button>
      </Row>
      <Row label="Disabled">
        {VARIANTS.map(variant => (
          <Button key={variant} variant={variant} disabled className="capitalize">
            {variant}
          </Button>
        ))}
      </Row>
      <Row label="Loading">
        <Button disabled>
          <Spinner data-icon="inline-start" />
          Saving
        </Button>
        <Button variant="outline" disabled>
          <Spinner data-icon="inline-start" />
          Saving
        </Button>
      </Row>
      <Row label="Invalid">
        <Button variant="outline" aria-invalid>
          Try again
        </Button>
        <Button variant="secondary" aria-invalid>
          Try again
        </Button>
      </Row>
    </Specimen>
  )
}

/** One Button, its props set from the viewer's controls. */
export function Playground(props: Pick<ComponentProps<typeof Button>, 'variant' | 'size'>) {
  return (
    <Button {...props}>Press me</Button>
  )
}
