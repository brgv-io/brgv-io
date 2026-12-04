import { PencilLineIcon } from 'lucide-react'
import { Button } from '@brgv/thread/ui/button'
import { TraceIcon, TraceLine, TraceTitle } from '@brgv/thread/ui/trace'
import { Compare, SHADCN, Sheet } from './compare.tsx'

const QUIET = ['An inactive tab', 'A step\'s time', 'A group label', 'A search icon']

export default function OneMuted() {
  return (
    <Sheet>
      <Compare
        label="Quiet words"
        className="flex-col items-start gap-2 text-sm"
        before={
          <>
            <span className="text-foreground/60">{QUIET[0]}, white at 60%</span>
            <span style={{ color: `color-mix(in oklch, ${SHADCN.mutedForeground} 70%, transparent)` }}>{QUIET[1]}, grey at 70%</span>
            <span className="text-foreground/70">{QUIET[2]}, white at 70%</span>
            <span className="text-foreground/50">{QUIET[3]}, white at 50%</span>
            <span className="text-destructive/80">Could not upload, red at 80%</span>
          </>
        }
        after={
          <>
            {QUIET.map(words => (
              <span key={words} data-sample="quiet" className="text-muted-foreground">
                {words}, Muted
              </span>
            ))}
            <span className="text-destructive">Could not upload, red</span>
          </>
        }
      />
      <Compare
        label="Not usable yet"
        className="flex-col items-start"
        before={
          <>
            <span className="text-sm opacity-60">A step still waiting, at 60%</span>
            <Button disabled>Disabled, at 50%</Button>
          </>
        }
        after={
          <>
            <TraceLine status="pending">
              <TraceIcon>
                <PencilLineIcon />
              </TraceIcon>
              <TraceTitle>A step still waiting, at 50%</TraceTitle>
            </TraceLine>
            <Button disabled>Disabled, at 50%</Button>
          </>
        }
      />
    </Sheet>
  )
}
