/* The world page's drawing: the draft's record, drawn by `@brgv/world/draw`, the code every world is drawn with, on a
   stage loom opens once. A change of settings, stage or picked slot is drawn on the same stage. With an element
   shown, that element is seen at its stage: by itself at an early stage, in the whole of Terrain at its last. How it
   is looked at is the frame's, never the record's: dragging turns the camera round the middle and lifts or lowers it,
   the wheel goes nearer or further, the arrow keys turn it, and Home or a double click goes back. */
import { useEffect, useRef, useState } from 'react'
import { openStage, type Stage } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import type { Shown, WorldRecord } from '@brgv/world'
import { WORLD_AWAY, WORLD_TILT, WORLD_VIEW, drawWorld, type DrawnWorld, type WorldAngle } from '@brgv/world/draw'
import { LIBRARY } from '../library/index.ts'

/** Radians turned per pixel dragged, and per arrow key press; how much nearer or further one wheel step goes. */
const DRAG = 0.004
const KEY_STEP = Math.PI / 48
const ZOOM = 0.0015

const KEYS: Record<string, (a: WorldAngle) => WorldAngle> = {
  ArrowLeft: a => ({ ...a, turn: a.turn - KEY_STEP }),
  ArrowRight: a => ({ ...a, turn: a.turn + KEY_STEP }),
  ArrowUp: a => ({ ...a, tilt: a.tilt + KEY_STEP }),
  ArrowDown: a => ({ ...a, tilt: a.tilt - KEY_STEP }),
  Home: () => WORLD_VIEW,
}

const within = (next: WorldAngle): WorldAngle => ({
  turn: next.turn,
  tilt: Math.max(WORLD_TILT.least, Math.min(WORLD_TILT.most, next.tilt)),
  away: Math.max(WORLD_AWAY.least, Math.min(WORLD_AWAY.most, next.away)),
})

export interface WorldViewProps {
  readonly record: WorldRecord
  /** One element at one of its stages, in place of the whole world. */
  readonly shown?: Shown
  /** The slot picked in the stage shown. The viewer's, never the record's. */
  readonly picked?: string
  /** What is drawn, for those who can't see it. */
  readonly label: string
  /** Told how many triangles are drawn, each time a drawing is done. */
  readonly onTriangles?: (triangles: number) => void
}

export function WorldView({ record, shown, picked, label, onTriangles }: WorldViewProps) {
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  const [problems, setProblems] = useState<readonly string[]>([])
  const angle = useRef<WorldAngle>(WORLD_VIEW)
  const drag = useRef<{ x: number; y: number; from: WorldAngle } | null>(null)
  const world = useRef<DrawnWorld | null>(null)
  const drawing = useRef<Promise<unknown>>(Promise.resolve())
  const told = useRef(onTriangles)
  told.current = onTriangles
  /** Whether the stage is still open: a drawing asked for before it closed must not draw on it after. */
  const open = useRef(false)

  useEffect(() => {
    const box = host.current
    if (!box) return
    const canvas = document.createElement('canvas')
    canvas.className = 'block size-full'
    box.append(canvas)
    let unmounted = false
    open.current = true
    let opened: Stage | null = null
    openStage(canvas, { background: colourOf('world-ground') })
      .then(s => {
        if (unmounted) return s.close()
        opened = s
        box.dataset.backend = s.backend
        setStage(s)
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!unmounted) setFailed(true)
      })
    return () => {
      unmounted = true
      open.current = false
      world.current?.dispose()
      world.current = null
      opened?.close()
      canvas.remove()
    }
  }, [])

  const asked = JSON.stringify({ record, shown, picked })
  useEffect(() => {
    if (!stage) return
    const { record, shown, picked } = JSON.parse(asked) as { record: WorldRecord; shown?: Shown; picked?: string }
    const how = { ...(shown ? { shown } : {}), ...(picked !== undefined ? { picked } : {}) }
    // One drawing at a time: the first opens the world, every change after it goes to the world that is there.
    drawing.current = drawing.current
      .then(async () => {
        if (!open.current) return
        if (!world.current) {
          const drew = await drawWorld(stage, record, LIBRARY, { colourOf, ...how })
          if (!drew.ok) return setProblems(drew.problems)
          if (!open.current) return drew.world.dispose()
          world.current = drew.world
        } else {
          const checked = await world.current.update(record, how)
          if (!checked.ok) return setProblems(checked.problems)
        }
        setProblems([])
        if (host.current) Object.assign(host.current.dataset, { triangles: String(world.current.triangles), seen: world.current.seen })
        told.current?.(world.current.triangles)
      })
      .catch((error: unknown) => {
        console.error(error)
        setProblems(['This world could not be drawn: the drawing failed. The console says why.'])
      })
  }, [stage, asked])

  const turnTo = (next: WorldAngle) => {
    angle.current = within(next)
    world.current?.look(angle.current)
  }

  return (
    <div className="absolute inset-0 bg-world-ground">
      <div
        ref={host}
        role="img"
        aria-label={`${label}. Drag or use the arrow keys to see it from any side, and the wheel to go nearer; Home goes back.`}
        hidden={failed}
        tabIndex={0}
        className="absolute inset-0 cursor-grab touch-none outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing"
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, from: angle.current }
        }}
        onPointerMove={e => {
          const d = drag.current
          if (d) turnTo({ ...d.from, turn: d.from.turn - (e.clientX - d.x) * DRAG, tilt: d.from.tilt + (e.clientY - d.y) * DRAG })
        }}
        onPointerUp={() => { drag.current = null }}
        onPointerCancel={() => { drag.current = null }}
        onWheel={e => turnTo({ ...angle.current, away: angle.current.away * Math.exp(e.deltaY * ZOOM) })}
        onDoubleClick={() => turnTo(WORLD_VIEW)}
        onKeyDown={e => {
          const move = KEYS[e.key]
          if (!move) return
          e.preventDefault()
          turnTo(move(angle.current))
        }}
      />
      {failed && <p className="absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">3D can’t run here, so this world can’t be drawn.</p>}
      {problems.length > 0 && <p role="alert" className="absolute inset-x-0 bottom-12 p-4 text-center type-body text-foreground">{problems.join(' ')}</p>}
    </div>
  )
}
