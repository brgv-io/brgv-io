'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { AgentData, CastData } from '@brgv/agents/package'
import { AgentStage, type StageControls } from '@brgv/agents/react'
import { LINES, VOICES } from '@brgv/agents/voice'
import { Button } from '@brgv/thread/ui/button'

/** One agent in its nest, on a field of empty ones, doing what its controls say: itself, by its temperament, it
 * notices the pointer anywhere on the page. One with a voice has Speak: it says its next line aloud, in noises, and the
 * line is written under it for as long as it takes. */
export function AgentView({ data }: { data: unknown }) {
  const { look, temper, doing, id } = data as AgentData
  // The temperament by its values, so a new copy of the same one does not start its life over.
  const tempered = JSON.stringify(temper)
  const agents = useMemo(() => [{ look, doing, temper: JSON.parse(tempered) }], [look, doing, tempered])
  const stage = useRef<StageControls>(null)
  const voice = VOICES[id], lines = LINES[id] ?? []
  const next = useRef(0)
  const [said, setSaid] = useState<string | null>(null)
  const done = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(done.current), [])
  const speak = () => {
    const line = lines[next.current++ % lines.length]
    const ms = stage.current?.say(0, line, voice) ?? 0
    if (!ms) return
    setSaid(line)
    clearTimeout(done.current)
    done.current = setTimeout(() => setSaid(null), ms + 900)
  }
  return (
    <div className="relative grid h-full place-items-center bg-background p-8 text-foreground">
      <AgentStage agents={agents} field={{ across: 2, down: 1 }} label={id} controls={stage} className="h-full max-h-96 w-full" />
      {voice && lines.length > 0 && doing === 'itself' && (
        <>
          <p aria-live="polite" className="absolute bottom-6 left-4 right-28 type-caption text-muted-foreground">{said && `“${said}”`}</p>
          <Button size="sm" className="absolute right-4 bottom-4" onClick={speak}>Speak</Button>
        </>
      )}
    </div>
  )
}

/** All six in a row, on a field of empty nests. */
export function CastView({ data }: { data: unknown }) {
  const { looks, tempers, doing } = data as CastData
  const agents = useMemo(() => looks.map((look, i) => ({ look, doing, temper: tempers[i] })), [looks, tempers, doing])
  return (
    <div className="grid h-full place-items-center bg-background p-8 text-foreground">
      <AgentStage agents={agents} field={{ across: 1, down: 1 }} label="The six agents" className="h-full w-full" />
    </div>
  )
}
