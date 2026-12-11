import { Badge } from '@brgv/thread/ui/badge'
import type { Reading } from './frames.ts'

/** The frame rate, small at the frame's bottom left: frames in the last second, then over everything measured so far
 * the average, the worst second and the longest frame, then the screen's refresh rate and what three.js draws with. */
export function Readout({ reading, backend }: { reading: Reading | null; backend: string | null }) {
  return (
    <div className="readout pointer-events-none absolute bottom-3 left-3 flex flex-col items-start gap-1 tabular-nums">
      <Badge variant="secondary">{reading ? `${Math.round(reading.live)} fps` : 'Measuring…'}</Badge>
      {reading && (
        <Badge variant="outline">
          {`${Math.round(reading.seconds)} s: ${reading.average.toFixed(1)} average · ${reading.worst ?? '–'} worst second · ${Math.round(reading.longest)} ms longest frame`}
        </Badge>
      )}
      <Badge variant="outline">{[reading && `${Math.round(reading.refresh)} Hz`, backend && (backend === 'webgpu' ? 'WebGPU' : 'WebGL 2')].filter(Boolean).join(' · ') || '…'}</Badge>
    </div>
  )
}
