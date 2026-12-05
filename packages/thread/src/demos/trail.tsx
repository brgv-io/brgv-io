'use client'
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { Button } from '@brgv/thread/ui/button'
import { ToggleGroup, ToggleGroupItem } from '@brgv/thread/ui/toggle-group'
import { Trail } from '@brgv/thread/ui/trail'
import type { ChoicesOf } from '../components.ts'
import { COLOURS, SLOWER, Slowed } from './echoes.tsx'
import { Row, Specimen } from './specimen.tsx'

/** The echoes as chosen: each choice is a prop of `Trail`. */
type Echoes = Omit<ChoicesOf<'trail'>, 'colour' | 'speed'> & { colour?: string }

// Where the marker can be sent: how far along its track, from 0 to 1.
const PLACES = [
  { at: '0', name: 'Left' },
  { at: '0.5', name: 'Middle' },
  { at: '1', name: 'Right' },
]
// How far an arrow key moves it, in px.
const NUDGE = 24

/** A button that is dragged about its box, or moved by the arrow keys. */
function Dragged({ echoes }: { echoes: Echoes }) {
  const [at, setAt] = useState({ x: 16, y: 16 })
  const grip = useRef<{ x: number; y: number } | null>(null)
  const go = (button: HTMLElement, x: number, y: number) => {
    const box = button.parentElement!
    const within = (value: number, room: number) => Math.min(Math.max(value, 0), room)
    setAt({ x: within(x, box.clientWidth - button.offsetWidth), y: within(y, box.clientHeight - button.offsetHeight) })
  }
  const press = (e: PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    grip.current = { x: e.clientX - at.x, y: e.clientY - at.y }
  }
  const drag = (e: PointerEvent<HTMLButtonElement>) => {
    if (grip.current) go(e.currentTarget, e.clientX - grip.current.x, e.clientY - grip.current.y)
  }
  const key = (e: KeyboardEvent<HTMLButtonElement>) => {
    const by = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!by) return
    e.preventDefault()
    go(e.currentTarget, at.x + by[0] * NUDGE, at.y + by[1] * NUDGE)
  }
  return (
    <div className="relative h-56 w-full touch-none overflow-clip rounded-(--control-radius) border">
      <Trail {...echoes} asChild>
        <Button
          variant="secondary"
          className="absolute top-0 left-0 cursor-grab active:cursor-grabbing"
          style={{ translate: `${at.x}px ${at.y}px` }}
          onPointerDown={press}
          onPointerMove={drag}
          onPointerUp={() => (grip.current = null)}
          onPointerCancel={() => (grip.current = null)}
          onKeyDown={key}
        >
          Drag me
        </Button>
      </Trail>
    </div>
  )
}

/** A marker sent to one of three places along a track, travelling there as anything arriving does, `slow` times
 * slower. */
function Sent({ echoes, slow }: { echoes: Echoes; slow: number }) {
  const [place, setPlace] = useState('0')
  return (
    <div className="flex w-full flex-col items-start gap-4">
      <ToggleGroup type="single" variant="outline" value={place} onValueChange={value => value && setPlace(value)} aria-label="Where the marker goes">
        {PLACES.map(place => (
          <ToggleGroupItem key={place.at} value={place.at}>
            {place.name}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      <div className="relative h-16 w-full rounded-(--control-radius) border">
        <Trail
          {...echoes}
          className="absolute top-3 left-[calc((100%-4.5rem)*var(--at)+0.75rem)] size-10 rounded-(--control-radius) border-2 border-selected transition-[left] duration-[calc(var(--time-arrive)*var(--slow))] ease-(--ease-out) motion-reduce:transition-none"
          style={{ '--at': place, '--slow': slow } as CSSProperties}
        />
      </div>
    </div>
  )
}

/** Every choice is a prop of `Trail`, but the speed, which is the page's. A change shows the next time a thing moves. */
export default function TrailDemo({ colour, speed, ...choices }: ChoicesOf<'trail'>) {
  const echoes = { ...choices, colour: COLOURS[colour] }
  return (
    <>
      <Slowed by={SLOWER[speed]} />
      <Specimen>
        <Row label="Drag it, or move it with the arrow keys">
          <Dragged echoes={echoes} />
        </Row>
        <Row label="Sent across by a press">
          <Sent echoes={echoes} slow={SLOWER[speed]} />
        </Row>
      </Specimen>
    </>
  )
}
