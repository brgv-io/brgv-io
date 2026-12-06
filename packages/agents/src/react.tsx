'use client'
/* The agents on a stage: a row of nests, each a dashed circle, with an agent sitting in each, breathing and blinking,
   or doing one of its actions over and over. The painter is ./agent.tsx; how they move is ./play.ts. */
import { useEffect, useId, useImperativeHandle, useMemo, useRef, type ComponentProps, type Ref } from 'react'
import { Agent, type AgentPainter } from './agent.tsx'
import type { CharacterLook } from './agent-body.ts'
import { lifeOf, type Seen } from './life.ts'
import { loopOf, nestOf, type Doing } from './play.ts'
import { sphereBowl, type SphereGeometry } from './sphere-motion.ts'
import { speak } from './speak.ts'
import { PLAIN, type Temperament } from './temperament.ts'
import { utter, type Call, type Moment, type Mood, type Voice } from './voice.ts'

export { Agent, type AgentPainter } from './agent.tsx'

/** Far enough out to cut nothing. */
const FAR = 1e5
const UNCUT = `M ${-FAR} ${-FAR} H ${FAR} V ${FAR} H ${-FAR} Z`
const circlePath = ({ x, y, r }: { x: number; y: number; r: number }) =>
  `M ${x - r} ${y} A ${r} ${r} 0 1 0 ${x + r} ${y} A ${r} ${r} 0 1 0 ${x - r} ${y} Z`

/** The cells the agents sit in: px across, and between two. */
export const GEOMETRY: SphereGeometry = { cell: 96, gap: 16 }

export interface StageAgent {
  readonly look: CharacterLook
  readonly doing: Doing
  /** How it lives when it is being itself. Left out, plainly. */
  readonly temper?: Temperament
  /** Its voice and its small sounds, for a stage whose sound is on. Left out, it lives in silence. */
  readonly voice?: Voice
  readonly calls?: Partial<Record<Moment, Call>>
}

/** After anything it says, an agent makes no small sound for this long, ms. */
const QUIET = 1400

/** What a stage can be told to do. */
export interface StageControls {
  /** The agent at `index` says `text` in `voice` and `mood`, aloud, nodding as it does. Only one being itself, and only
   * after the visitor has pressed something: a browser plays no sound before. Gives back how long it takes, ms; 0 if it
   * cannot. */
  say: (index: number, text: string, voice: Voice, mood?: Mood) => number
  /** Turns the stage's sound on or off: on, each agent with a voice makes its small sounds as things happen to it.
   * Call it from a press, as say(). */
  sound: (on: boolean) => void
}

type StageProps = Omit<ComponentProps<'svg'>, 'ref'> & {
  /** Filled with its controls, such as say(). */
  controls?: Ref<StageControls>
  agents: readonly StageAgent[]
  /** Empty nests drawn round the row, as the field they sit in: columns either side, rows above and below. */
  field?: { across: number; down: number }
  /** Still, with no motion of its own. Left out, it follows the system's setting. */
  still?: boolean
  /** What a screen reader says. */
  label?: string
}

/** A row of agents in their nests, on a field of empty ones. The frame's speed (`--slow` on any element round it, as
 * swatch's frame sets it) slows them down. */
export function AgentStage({ agents, field = { across: 1, down: 1 }, still, label = 'Agents', controls, ...props }: StageProps) {
  const g = GEOMETRY
  const step = g.cell + g.gap
  const cols = agents.length + 2 * field.across
  const rows = 1 + 2 * field.down
  // Each agent's moment at `t`: itself, a life stepped with where the pointer is; else a loop of what it is doing.
  // Made again only when a look, a doing or a temperament changes, by value: a new voice does not start a life over.
  const lived = JSON.stringify(agents.map(a => [a.look, a.doing, a.temper ?? PLAIN]))
  const loops = useMemo(
    () => (JSON.parse(lived) as [CharacterLook, Doing, Temperament][]).map(([look, doing, temper], i) => {
      if (doing !== 'itself') return loopOf(look, doing, g, i, 1600, i * 380)
      const life = lifeOf(look, temper, g, i, i + 1)
      return { round: 0, at: (t: number, seen: Seen | null = null) => life.step(t, seen), rest: loopOf(look, 'still', g, i).at, say: life.say, happened: life.happened }
    }),
    [lived, g],
  )
  const svg = useRef<SVGSVGElement>(null)
  const painters = useRef<(AgentPainter | null)[]>([])
  const groups = useRef<(SVGGElement | null)[]>([])
  const cuts = useRef<(SVGPathElement | null)[]>([])
  const id = `stage-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  // The stage's own time, ms, as its frames count it; and its sound, made when it is first asked to speak.
  const clock = useRef(0)
  const audio = useRef<AudioContext | null>(null)
  // Whether its small sounds are on, and until when each agent is busy with what it last said, on the page's clock.
  const sounding = useRef(false)
  const busy = useRef<number[]>([])
  const cast = useRef(agents)
  const say = useRef<StageControls['say']>(() => 0)
  useEffect(() => {
    cast.current = agents
    say.current = (index, text, voice, mood) => {
      const loop = loops[index]
      if (!loop || !('say' in loop)) return 0
      const u = utter(text, voice, mood)
      if (!u.total) return 0
      const ctx = (audio.current ??= new AudioContext())
      void ctx.resume()
      speak(ctx, u, voice)
      loop.say(clock.current + 30, u, voice.nod)
      busy.current[index] = performance.now() + u.total + QUIET
      return u.total
    }
  }, [agents, loops])
  useImperativeHandle(controls, () => ({
    say: (...said) => say.current(...said),
    sound: on => {
      sounding.current = on
      if (on) void (audio.current ??= new AudioContext()).resume()
    },
  }), [])
  useEffect(() => () => void audio.current?.close(), [])

  useEffect(() => {
    const calm = still ?? matchMedia('(prefers-reduced-motion: reduce)').matches
    const draw = (t: number, seen: Seen | null = null, calm = false) => loops.forEach((loop, i) => {
      const f = calm && 'rest' in loop ? loop.rest(t) : loop.at(t, seen)
      const d = !f.cut ? UNCUT : f.cut.by === 'bowl' ? sphereBowl(f.cut.nest) : circlePath(f.cut.nest)
      cuts.current[i]?.setAttribute('d', d)
      const el = groups.current[i]
      if (el) {
        el.setAttribute('transform', `translate(${f.shift.x.toFixed(2)} ${f.shift.y.toFixed(2)})`)
        el.style.display = f.hidden ? 'none' : ''
      }
      if (!f.hidden) painters.current[i]?.paint(f.frame, f.m)
    })
    if (calm) {
      draw(0, null, true)
      return
    }
    // Where the pointer is on the screen, wherever on the page it is; nowhere once it has left, or a finger has lifted.
    let pointer: { x: number; y: number } | null = null
    const moved = (e: PointerEvent) => void (pointer = { x: e.clientX, y: e.clientY })
    const gone = (e: PointerEvent) => void ((e.type !== 'pointerup' || e.pointerType === 'touch') && (pointer = null))
    addEventListener('pointermove', moved)
    addEventListener('pointerdown', moved)
    addEventListener('pointerup', gone)
    document.documentElement.addEventListener('pointerleave', gone)
    // The same place in the stage's own units, as the nests are laid out.
    const seenNow = (): Seen | null => {
      const ctm = pointer && svg.current?.getScreenCTM()
      if (!pointer || !ctm) return null
      const at = new DOMPoint(pointer.x, pointer.y).matrixTransform(ctm.inverse())
      return { x: at.x, y: at.y }
    }
    // Time runs at the frame's speed: slowed, it moves on less a frame, from where it was.
    let t = 0, last = performance.now(), tick = 0
    const frame = (now: number) => {
      const slow = Number(getComputedStyle(svg.current ?? document.body).getPropertyValue('--slow')) || 1
      t += (now - last) / slow
      clock.current = t
      last = now
      draw(t, seenNow())
      // What happened to each in that frame: with the sound on, one with a voice may make its small sound for it.
      loops.forEach((loop, i) => {
        if (!('happened' in loop)) return
        for (const moment of loop.happened()) {
          const { voice, calls } = cast.current[i] ?? {}
          const call = calls?.[moment]
          if (sounding.current && voice && call && now >= (busy.current[i] ?? 0) && Math.random() < call.odds) say.current(i, call.text, voice, call.mood)
        }
      })
      tick = requestAnimationFrame(frame)
    }
    tick = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(tick)
      removeEventListener('pointermove', moved)
      removeEventListener('pointerdown', moved)
      removeEventListener('pointerup', gone)
      document.documentElement.removeEventListener('pointerleave', gone)
    }
  }, [loops, still])

  // The row sits on the middle row of the field; the viewBox starts a field's width to its left.
  const left = -field.across * step, top = -field.down * step
  return (
    <svg ref={svg} role="img" aria-label={label} viewBox={`${left - g.gap} ${top - g.gap} ${cols * step + g.gap} ${rows * step + g.gap}`} overflow="visible" {...props}>
      <defs>
        {loops.map((_, i) => (
          <clipPath key={i} id={`${id}-cut-${i}`}>
            <path ref={el => void (cuts.current[i] = el)} d={UNCUT} />
          </clipPath>
        ))}
      </defs>
      <g data-agent-field fill="none" stroke="currentColor" strokeOpacity={0.28} strokeWidth={1} strokeDasharray="3 5">
        {Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => {
          const n = nestOf(g, c - field.across, r - field.down)
          return <circle key={`${r}-${c}`} cx={n.x} cy={n.y} r={n.r - 0.5} />
        }))}
      </g>
      {loops.map((_, i) => (
        <g key={i} clipPath={`url(#${id}-cut-${i})`}>
          <g ref={el => void (groups.current[i] = el)}>
            <Agent ref={el => void (painters.current[i] = el)} />
          </g>
        </g>
      ))}
    </svg>
  )
}
