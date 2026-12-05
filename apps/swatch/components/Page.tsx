'use client'
import type { ReactNode } from 'react'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { cn } from '@brgv/thread/lib/utils'
import { FILL } from '@/lib/scroll'

/** A page: its `main`, scrolled in thread's scroll area so its bar is the design system's, keeping clear of the
 * navigation's bar (`--bar`). The skip link focuses `main`, which lies inside what scrolls, so the keys scroll it. */
export function Page({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <ScrollArea className={cn('h-full bg-background', FILL)}>
      <main id="main" tabIndex={-1} className={cn('flex flex-1 flex-col pl-(--bar) outline-none', className)}>
        {children}
      </main>
    </ScrollArea>
  )
}
