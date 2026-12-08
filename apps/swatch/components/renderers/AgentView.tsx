'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CAST } from '@brgv/agents/cast'
import type { AgentData, CastData } from '@brgv/agents/package'
import { AgentStage, type StageControls } from '@brgv/agents/react'
import { madeIn3D } from '@brgv/agents/three'
import { CALLS, LINES, VOICES } from '@brgv/agents/voice'
import { Button } from '@brgv/thread/ui/button'
import { Agent3DView } from './Agent3DView'

/** The stage's sound, on or off: off until it is pressed, as a browser plays no sound before. On, each agent makes its
 * small sounds as things happen to it. */
function Sounds({ stage }: { stage: React.RefObject<StageControls | null> }) {
  const [on, setOn] = useState(false)
  const turn = () => {
    stage.current?.sound(!on)
    setOn(!on)
  }
  return <Button size="sm" variant="outline" aria-pressed={on} onClick={turn}>{on ? 'Sounds on' : 'Sounds off'}</Button>
}

/** A line under the stage for as long as it is being said, and a little after. */
function useSaid() {
  const [said, setSaid] = useState<string | null>(null)
  const done = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(done.current), [])
  const show = (line: string, ms: number) => {
    setSaid(line)
    clearTimeout(done.current)
    done.current = setTimeout(() => setSaid(null), ms + 900)
  }
  return [said, show] as const
}

/** One agent in 3D, resting on a tile of the world, doing what its controls say: itself, by its temperament, it
 * notices the pointer over it. Speak has it say its next line aloud, in noises, in the voice and the mood
 * its controls hold, and the line is written under it for as long as it takes. With its sounds on it also makes its
 * small sounds: as it notices the pointer, or whatever else it does. */
export function AgentView({ data }: { data: unknown }) {
  const { look, temper, doing, id, voice, mood } = data as AgentData
  const stage = useRef<StageControls>(null)
  const lines = LINES[id] ?? []
  const next = useRef(0)
  const [said, show] = useSaid()
  const speak = () => {
    const line = lines[next.current++ % lines.length]
    const ms = stage.current?.say(0, line, voice, mood) ?? 0
    if (ms) show(line, ms)
  }
  return (
    <div className="relative grid h-full place-items-center bg-background p-8 text-foreground">
      <Agent3DView look={look} temper={temper} doing={doing} voice={voice} calls={CALLS[id]} controls={stage} label={CAST.find(m => m.id === id)?.name ?? id} />
      {!madeIn3D(String(look.body.shape)) && (
        <p className="pointer-events-none absolute top-4 left-4 type-caption text-muted-foreground">Drawn as a sphere until the {look.body.shape} is made in 3D.</p>
      )}
      {voice && lines.length > 0 && doing === 'itself' && (
        <>
          <p aria-live="polite" className="absolute bottom-6 left-4 right-56 type-caption text-muted-foreground">{said && `“${said}”`}</p>
          <div className="absolute right-4 bottom-4 flex gap-2">
            <Sounds stage={stage} />
            <Button size="sm" onClick={speak}>Speak</Button>
          </div>
        </>
      )}
    </div>
  )
}

/** All six in a row, on a field of empty nests. Roll call has each say its line in turn, in its own voice; with their
 * sounds on they make their small sounds as the pointer comes and goes. */
export function CastView({ data }: { data: unknown }) {
  const { looks, tempers, doing } = data as CastData
  const agents = useMemo(
    () => looks.map((look, i) => ({ look, doing, temper: tempers[i], voice: VOICES[CAST[i]?.id], calls: CALLS[CAST[i]?.id] })),
    [looks, tempers, doing],
  )
  const stage = useRef<StageControls>(null)
  const [said, show] = useSaid()
  const turns = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(turns.current), [])
  const [calling, setCalling] = useState(false)
  // Each in turn: its line, then a breath before the next.
  const call = (i: number) => {
    const m = CAST[i]
    const ms = m && VOICES[m.id] ? stage.current?.say(i, m.voice, VOICES[m.id]) ?? 0 : 0
    if (!m || !ms) return setCalling(false)
    show(`${m.name}: ${m.voice}`, ms)
    turns.current = setTimeout(() => call(i + 1), ms + 450)
  }
  const roll = () => {
    clearTimeout(turns.current)
    setCalling(true)
    call(0)
  }
  return (
    <div className="relative grid h-full place-items-center bg-background p-8 text-foreground">
      <AgentStage agents={agents} field={{ across: 1, down: 1 }} label="The six agents" controls={stage} className="h-full w-full" />
      {doing === 'itself' && (
        <>
          <p aria-live="polite" className="absolute bottom-6 left-4 right-56 type-caption text-muted-foreground">{said}</p>
          <div className="absolute right-4 bottom-4 flex gap-2">
            <Sounds stage={stage} />
            <Button size="sm" disabled={calling} onClick={roll}>Roll call</Button>
          </div>
        </>
      )}
    </div>
  )
}
