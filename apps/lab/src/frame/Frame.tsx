/* What the world page's frame holds around its drawing: where it is, at the top left (Dunes · Terrain), and the Check
   line at the bottom left. The frame's own settings, at the top right, are the Workbench's. */
import type { ReactNode } from 'react'
import { Badge } from '@brgv/thread/ui/badge'
import { Check } from './Check.tsx'

export function Frame({ title, drawing, children }: { title: string; drawing: string; children: ReactNode }) {
  return (
    <div className="relative size-full bg-world-ground">
      {children}
      <div className="pointer-events-none absolute top-3 right-16 left-3 flex flex-wrap items-start gap-1">
        <Badge variant="secondary">{title}</Badge>
      </div>
      <Check drawing={drawing} />
    </div>
  )
}
