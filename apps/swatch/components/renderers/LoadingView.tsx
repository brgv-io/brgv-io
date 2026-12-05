'use client'
import { useState } from 'react'
import type { LoadingData } from '@brgv/logo/package'
import { Loading } from '@brgv/logo/loading'
import { Button } from '@brgv/thread/ui/button'

/** The loading screen as swatch's own routes and home show it, with a way to type it again. */
export function LoadingView({ data }: { data: unknown }) {
  const { label, start } = data as LoadingData
  const [round, setRound] = useState(0)
  return (
    <div className="relative h-full bg-background">
      <Loading key={`${round}-${start}`} label={label} typed={start === 'typed'} />
      <div className="absolute right-4 bottom-4">
        <Button size="sm" variant="outline" onClick={() => setRound(r => r + 1)}>Type again</Button>
      </div>
    </div>
  )
}
