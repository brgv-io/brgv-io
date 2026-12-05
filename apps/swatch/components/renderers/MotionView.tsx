'use client'
import { useState, type CSSProperties } from 'react'
import { Button } from '@brgv/thread/ui/button'
import { ScrollArea } from '@brgv/thread/ui/scroll-area'
import { FILL } from '@/lib/scroll'

type Motion = { varies: 'time' | 'ease' | 'distance'; tokens: Record<string, string> }

const PROPERTY = { time: 'animationDuration', ease: 'animationTimingFunction', distance: '--travel' } as const

/** How strongly each echo shows, nearest first; the k-th sits k echo steps down and right. */
const ECHOES = [0.62, 0.36, 0.18]

/** The arrive movement once per token, with that token in place of the arrive token it stands for, trailing echoes
 * that catch up and merge. */
export function MotionView({ data }: { data: unknown }) {
  const { varies, tokens } = data as Motion
  const [run, setRun] = useState(0)
  return (
    <ScrollArea className={`h-full ${FILL}`}>
      <div className="flex flex-1 flex-col items-center justify-center gap-8 p-4">
        <ul key={run} className="flex flex-col gap-4">
          {Object.entries(tokens).map(([name, value]) => {
            const row = (
              <>
                {name} <span className="text-muted-foreground">{value}</span>
              </>
            )
            return (
              <li key={name} className="arrive relative type-mono" style={{ [PROPERTY[varies]]: value } as CSSProperties}>
                {ECHOES.map((strength, i) => (
                  <span key={strength} aria-hidden className="echo absolute inset-0" style={{ '--k': i + 1, '--strength': strength } as CSSProperties}>
                    {row}
                  </span>
                ))}
                <span className="relative">{row}</span>
              </li>
            )
          })}
        </ul>
        <Button variant="outline" onClick={() => setRun(r => r + 1)}>Play again</Button>
      </div>
    </ScrollArea>
  )
}
