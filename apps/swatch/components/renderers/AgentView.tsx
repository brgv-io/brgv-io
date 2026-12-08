'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CAST } from '@brgv/agents/cast'
import type { AgentData, CastData } from '@brgv/agents/package'
import { AgentStage, type StageControls } from '@brgv/agents/react'
import { CALLS, voiceOf } from '@brgv/agents/voice'
import { EXPRESSIONS, GESTURES, VOICES, type Expression } from '@brgv/voice'
import { Button } from '@brgv/thread/ui/button'
import { useFrame } from '@/lib/frame'

/** The stage's sound, on or off: off until it is pressed, as a browser plays no sound before. On, each agent makes its
 * sounds by itself as things happen to it. */
function Sounds({ stage }: { stage: React.RefObject<StageControls | null> }) {
  const [on, setOn] = useState(false)
  const turn = () => {
    stage.current?.sound(!on)
    setOn(!on)
  }
  return <Button size="sm" variant="outline" aria-pressed={on} onClick={turn}>{on ? 'Sounds on' : 'Sounds off'}</Button>
}

/** A line under the stage for as long as a sound is being made, and a little after. */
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

/** One agent in its nest, on a field of empty ones, doing what its controls say: itself, by its temperament, it
 * notices the pointer anywhere on the page. Each expression's button has it make that sound, in the voice its controls
 * name (one of @brgv/voice's, changed on that voice's own page), and what the sound is is written under it while it
 * lasts. With its sounds on it also makes them by itself: as it notices the pointer, or whatever else it does. The
 * frame's loop is whether an action is done again and again or once; its seed is how the agent's life goes, how each
 * sound comes out and which it makes by itself. */
export function AgentView({ data }: { data: unknown }) {
  const { look, temper, doing, id } = data as AgentData
  const voice = VOICES[(data as AgentData).voice]
  const agents = useMemo(() => [{ look, doing, temper, voice, calls: CALLS[id] }], [look, doing, temper, voice, id])
  const stage = useRef<StageControls>(null)
  const { loop, seed } = useFrame()
  const [said, show] = useSaid()
  const make = (e: Expression) => {
    const ms = stage.current?.express(0, e, voice) ?? 0
    if (ms) show(`${e[0].toUpperCase()}${e.slice(1)}: ${GESTURES[e].says}`, ms)
  }
  return (
    <div className="relative grid h-full place-items-center bg-background p-8 text-foreground">
      <AgentStage agents={agents} field={{ across: 2, down: 1 }} label={id} controls={stage} loop={loop} seed={seed} className="h-full max-h-96 w-full" />
      {voice && doing === 'itself' && (
        <>
          <p aria-live="polite" className="absolute top-4 left-4 right-4 type-caption text-muted-foreground">{said}</p>
          <div className="absolute inset-x-4 bottom-4 flex flex-wrap items-center justify-end gap-2">
            {EXPRESSIONS.map(e => <Button key={e} size="sm" variant="secondary" onClick={() => make(e)}>{e[0].toUpperCase() + e.slice(1)}</Button>)}
            <Sounds stage={stage} />
          </div>
        </>
      )}
    </div>
  )
}

/** All six in a row, on a field of empty nests. Roll call has each say hello in turn, in its own voice; with their
 * sounds on they make their sounds by themselves as the pointer comes and goes. */
export function CastView({ data }: { data: unknown }) {
  const { looks, tempers, doing } = data as CastData
  const agents = useMemo(
    () => looks.map((look, i) => ({ look, doing, temper: tempers[i], voice: voiceOf(CAST[i]?.id ?? ''), calls: CALLS[CAST[i]?.id] })),
    [looks, tempers, doing],
  )
  const stage = useRef<StageControls>(null)
  const { loop, seed } = useFrame()
  const [said, show] = useSaid()
  const turns = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(turns.current), [])
  const [calling, setCalling] = useState(false)
  // Each in turn: its hello, then a breath before the next.
  const call = (i: number) => {
    const m = CAST[i]
    const voice = m && voiceOf(m.id)
    const ms = m && voice ? stage.current?.express(i, 'hello', voice) ?? 0 : 0
    if (!m || !ms) return setCalling(false)
    show(m.name, ms)
    turns.current = setTimeout(() => call(i + 1), ms + 450)
  }
  const roll = () => {
    clearTimeout(turns.current)
    setCalling(true)
    call(0)
  }
  return (
    <div className="relative grid h-full place-items-center bg-background p-8 text-foreground">
      <AgentStage agents={agents} field={{ across: 1, down: 1 }} label="The six agents" controls={stage} loop={loop} seed={seed} className="h-full w-full" />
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
