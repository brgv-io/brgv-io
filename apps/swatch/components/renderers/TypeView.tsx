'use client'
import { useState } from 'react'
import { Input } from '@brgv/thread/ui/input'

type Style = { weight: number; size: string; lineHeight: string; font: string; capitals?: boolean; tracking?: string }

const SPECIMEN = 'The quick brown fox jumps over the lazy dog 0123456789'

/** The style shown in words typed into the box above it, or the fox line while the box is empty. */
export function TypeView({ data }: { data: unknown }) {
  const s = data as Style
  const [words, setWords] = useState('')
  return (
    <div className="flex h-full flex-col gap-4 overflow-auto p-4 lg:p-12">
      <Input aria-label="Your words" placeholder="Type your own words" value={words} onChange={e => setWords(e.target.value)} className="max-w-md" />
      <div className="flex flex-1 flex-col justify-center gap-4">
        <p className="break-words" style={{ font: s.font, letterSpacing: s.tracking, textTransform: s.capitals ? 'uppercase' : undefined }}>
          {words || SPECIMEN}
        </p>
        <p className="type-mono text-muted-foreground">
          {s.weight} {s.size}/{s.lineHeight}
        </p>
      </div>
    </div>
  )
}
