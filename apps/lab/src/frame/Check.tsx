/* The frame's Check line, at its bottom left: how smoothly this device draws the frame, in frames a second, kept from
   the day-one check (W-034), and how many triangles the frame draws. Inside the control center its terminal (or the
   iPhone's system log) is told the frame rate every 10 s. A hidden page draws nothing, so measuring starts again when
   it is seen. The numbers saved with a round are measured on their own as it is saved (`rounds/still.ts`). */
import { useEffect, useMemo, useState } from 'react'
import { invoke, isTauri } from '@tauri-apps/api/core'
import { Badge } from '@brgv/thread/ui/badge'
import { frameMeter, lineOf, trianglesOf, type Reading } from './frames.ts'

/** How often the line is redrawn, in ms. */
const SHOWN_EVERY = 500
/** How often the control center is told, in ms. */
const TOLD_EVERY = 10_000

export function Check({ drawing, triangles }: { drawing: string; triangles: number | null }) {
  const meter = useMemo(frameMeter, [])
  const [reading, setReading] = useState<Reading | null>(null)

  useEffect(() => {
    let frame = requestAnimationFrame(function tick(now) {
      meter.tick(now)
      frame = requestAnimationFrame(tick)
    })
    const seen = () => void (document.visibilityState === 'visible' && meter.reset())
    document.addEventListener('visibilitychange', seen)
    const shown = setInterval(() => setReading(meter.read()), SHOWN_EVERY)
    const told = isTauri()
      ? setInterval(() => {
          const now = meter.read()
          if (now && document.visibilityState === 'visible') invoke('frames', { line: lineOf(now, drawing) }).catch(console.error)
        }, TOLD_EVERY)
      : undefined
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', seen)
      clearInterval(shown)
      clearInterval(told)
    }
  }, [meter, drawing])

  return (
    <Badge variant="outline" className="readout pointer-events-none absolute bottom-3 left-3 bg-background/80 tabular-nums">
      {['Check', reading ? `${Math.round(reading.live)} fps` : 'measuring', triangles !== null ? trianglesOf(triangles) : ''].filter(Boolean).join(' · ')}
    </Badge>
  )
}
