import { Skeleton } from '@brgv/thread/ui/skeleton'
import { Row, Specimen } from './specimen.tsx'

export default function SkeletonDemo() {
  return (
    <Specimen className="max-w-sm">
      <Row label="A line">
        <Skeleton className="h-4 w-48" />
      </Row>
      <Row label="A paragraph" className="flex-col items-stretch gap-2">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </Row>
      <Row label="An avatar row" className="flex-nowrap">
        {/* The circle is the one shape a skeleton cannot take without a radius class. */}
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Skeleton className="h-4 w-1/2" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </Row>
      <Row label="A field and a button" className="flex-col items-start gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-(--control-height) w-full" />
        <Skeleton className="h-(--control-height) w-28" />
      </Row>
      <Row label="A card" className="flex-col items-stretch">
        <Skeleton className="aspect-video w-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      </Row>
    </Specimen>
  )
}
