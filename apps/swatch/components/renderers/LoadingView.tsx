'use client'
import type { LoadingData } from '@brgv/logo/package'
import { Loading } from '@brgv/logo/loading'
import { Button } from '@brgv/thread/ui/button'
import { useRounds } from '@/lib/frame'

/** The loading screen as swatch's own routes and home show it, with a way to type it again. While the frame loops, it
 * is typed again a moment after the last letter. */
export function LoadingView({ data }: { data: unknown }) {
  const { label, start } = data as LoadingData
  const { round, again, onAnimationEnd } = useRounds(1600)
  return (
    <div className="relative h-full bg-background" onAnimationEnd={onAnimationEnd}>
      <Loading key={`${round}-${start}`} label={label} typed={start === 'typed'} />
      <div className="absolute right-4 bottom-4">
        <Button size="sm" variant="outline" onClick={again}>Type again</Button>
      </div>
    </div>
  )
}
