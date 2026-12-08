'use client'
import { useEffect, useRef, useState } from 'react'
import { SAND_TILT, SAND_VIEW, describeSand, makeSand, openStage, sandView, type DrawnSand, type Sand, type SandAngle, type Stage } from '@brgv/loom'
import { colourOf } from '@brgv/thread'

const NO_3D = '3D can’t run in this browser.'
/** Radians turned per pixel dragged, and per arrow key press. */
const DRAG = 0.004
const KEY_STEP = Math.PI / 48

/** Sand by itself, filling the canvas area, seen low and across its dunes. The stage opens once; changed sand is
 * redrawn on it. Dragging turns the camera round the sand's middle and lifts or lowers it; with the view focused the
 * arrow keys do the same, and Home or a double click goes back to the first view. The angle stays as the sand changes.
 * Nothing moves by itself, so the grains hold still. `?3d=off` forces the no-3D message. */
export function SandView({ data }: { data: unknown }) {
  const sand = data as Sand
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  const angle = useRef<SandAngle>(SAND_VIEW)
  const drag = useRef<{ x: number; y: number; from: SandAngle } | null>(null)

  useEffect(() => {
    const box = host.current
    if (!box) return
    if (new URLSearchParams(window.location.search).get('3d') === 'off') {
      setFailed(true)
      return
    }
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'display:block;width:100%;height:100%'
    box.append(canvas)
    let unmounted = false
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
      opened?.close()
      canvas.remove()
      delete box.dataset.backend
    }
  }, [])

  const drawn = useRef<DrawnSand | null>(null)
  useEffect(() => {
    const box = host.current
    if (!stage || !box) return
    // A change of numbers goes to the sand that is there; only another kind of sand is made again.
    if (!drawn.current?.update(sand)) {
      drawn.current?.dispose()
      drawn.current = makeSand(stage, sand, colourOf)
      stage.scene.add(drawn.current.object)
    }
    Object.assign(box.dataset, { sheets: String(drawn.current.sheets), triangles: String(drawn.current.triangles) })
    const view = sandView(sand, angle.current)
    stage.look(view.from, view.at)
  }, [stage, sand])
  useEffect(() => () => {
    drawn.current?.dispose()
    drawn.current = null
  }, [stage])

  const turnTo = (next: SandAngle) => {
    angle.current = { turn: next.turn, tilt: Math.max(SAND_TILT.least, Math.min(SAND_TILT.most, next.tilt)) }
    if (!stage) return
    const view = sandView(sand, angle.current)
    stage.look(view.from, view.at)
  }
  const keys: Record<string, (a: SandAngle) => SandAngle> = {
    ArrowLeft: a => ({ ...a, turn: a.turn - KEY_STEP }),
    ArrowRight: a => ({ ...a, turn: a.turn + KEY_STEP }),
    ArrowUp: a => ({ ...a, tilt: a.tilt + KEY_STEP }),
    ArrowDown: a => ({ ...a, tilt: a.tilt - KEY_STEP }),
    Home: () => SAND_VIEW,
  }

  return (
    <div className="absolute inset-0" style={{ background: colourOf('world-ground') }}>
      <div
        ref={host}
        role="img"
        aria-label={`${sand.name}: ${describeSand(sand)}. Drag or use the arrow keys to see it from any side; Home goes back.`}
        hidden={failed}
        tabIndex={0}
        className="absolute inset-0 cursor-grab touch-none outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing"
        onPointerDown={e => {
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, from: angle.current }
        }}
        onPointerMove={e => {
          const d = drag.current
          if (d) turnTo({ turn: d.from.turn - (e.clientX - d.x) * DRAG, tilt: d.from.tilt + (e.clientY - d.y) * DRAG })
        }}
        onPointerUp={() => { drag.current = null }}
        onPointerCancel={() => { drag.current = null }}
        onDoubleClick={() => turnTo(SAND_VIEW)}
        onKeyDown={e => {
          const move = keys[e.key]
          if (!move) return
          e.preventDefault()
          turnTo(move(angle.current))
        }}
      />
      {failed && <p className="absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">{NO_3D}</p>}
    </div>
  )
}
