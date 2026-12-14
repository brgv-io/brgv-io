/* What the world page's frame holds around its drawing: where it is, at the top left (Dunes · Terrain), and the Check
   line at the bottom left. The frame's own settings, at the top right, are the Workbench's. A round's still is drawn
   at the frame's size (`rounds/still.ts`), which it finds by `data-lab-frame`. */
import type { ReactNode } from 'react'
import { Badge } from '@brgv/thread/ui/badge'
import { Check } from './Check.tsx'

export function Frame({ title, drawing, triangles, children }: { title: string; drawing: string; triangles?: number | null; children: ReactNode }) {
  return (
    <div data-lab-frame className="relative size-full bg-world-ground">
      {children}
      <div className="pointer-events-none absolute top-3 right-16 left-3 flex flex-wrap items-start gap-1">
        <Badge variant="secondary">{title}</Badge>
      </div>
      <Check drawing={drawing} triangles={triangles ?? null} />
    </div>
  )
}
