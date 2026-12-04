import { Button } from '@brgv/thread/ui/button'
import { Spinner } from '@brgv/thread/ui/spinner'
import { Row, Specimen } from './specimen.tsx'

const SIZES = ['size-3', 'size-4', 'size-6', 'size-8'] as const

export default function SpinnerDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="Alone">
        <Spinner />
      </Row>
      <Row label="Sizes" className="gap-6">
        {SIZES.map(size => (
          <Spinner key={size} className={size} />
        ))}
      </Row>
      <Row label="Inside a disabled button">
        <Button disabled>
          <Spinner data-icon="inline-start" />
          Saving
        </Button>
        <Button variant="outline" disabled>
          <Spinner data-icon="inline-start" />
          Saving
        </Button>
        <Button variant="outline" size="icon" disabled aria-label="Saving">
          <Spinner />
        </Button>
      </Row>
      <Row label="Beside words">
        <div className="flex items-center gap-2 text-sm">
          <Spinner />
          Fetching the latest items
        </div>
      </Row>
      <Row label="Taking the colour of its words">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Spinner />
          Still working, about a minute left
        </div>
      </Row>
    </Specimen>
  )
}
