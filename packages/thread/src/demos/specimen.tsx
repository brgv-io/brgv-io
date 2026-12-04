import type { ReactNode } from 'react'
import { cn } from 'cn'

/** A component's sheet: labelled rows of its variants and states. */
export function Specimen({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('flex w-full max-w-xl flex-col gap-10', className)}>{children}</div>
}

/** One row of a sheet, under its label. A stacked row (`flex-col`) does not wrap: a wrapping column grows as wide
 * as its widest child. */
export function Row({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="[font:var(--type-label)] tracking-(--label-tracking) text-muted-foreground uppercase">{label}</h2>
      <div className={cn('flex flex-wrap items-center gap-3 [&.flex-col]:flex-nowrap', className)}>{children}</div>
    </section>
  )
}
