import type { ReactNode } from 'react'
import { cn } from 'cn'

/** A rule's sheet: labelled comparisons, one under another. */
export function Sheet({ children }: { children: ReactNode }) {
  return <div className="flex w-full max-w-2xl flex-col gap-12">{children}</div>
}

/** The way before the rule beside brgv's, under one label. The way before is a fixed sample of how the component
 * looked before the rule; brgv's is the real component. Without `before`, only brgv's is shown. */
export function Compare({ label, before, after, className }: { label: string; before?: ReactNode; after: ReactNode; className?: string }) {
  const way = (name: 'before' | 'brgv', children: ReactNode) => (
    <figure data-way={name} className="flex min-w-0 flex-col gap-3">
      <figcaption className="text-sm text-muted-foreground">{name === 'before' ? 'Before' : 'brgv'}</figcaption>
      <div className={cn('flex flex-wrap items-center gap-3', className)}>{children}</div>
    </figure>
  )
  return (
    <section data-compare={label} className="flex flex-col gap-4">
      <h2 className="[font:var(--type-label)] tracking-(--label-tracking) text-muted-foreground uppercase">{label}</h2>
      <div className={cn('grid gap-8', before !== undefined && 'sm:grid-cols-2')}>
        {before !== undefined && way('before', before)}
        {way('brgv', after)}
      </div>
    </section>
  )
}

/** The neutral dark theme the components had before brgv's tokens replaced it, for the fixed samples. */
export const BEFORE = {
  ring: 'oklch(0.556 0 0)',
  primary: 'oklch(0.922 0 0)',
  primaryForeground: 'oklch(0.205 0 0)',
  input: 'oklch(1 0 0 / 15%)',
  mutedForeground: 'oklch(0.708 0 0)',
}
