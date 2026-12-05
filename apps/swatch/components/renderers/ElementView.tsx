'use client'
import { useEffect, useRef, useState } from 'react'
import { FIELD_OF_VIEW, LIGHT, MAX_TILT, THREE_QUARTER, describe, light, makeElement, openStage, viewAt, type Angle, type Element3D, type Stage } from '@brgv/loom'
import { colourOf } from '@brgv/thread'

const NO_3D = '3D can’t run in this browser.'
/** Radians turned per pixel dragged, and per arrow key press. */
const DRAG = 0.008
const KEY_STEP = Math.PI / 24

/** One element, filling the canvas area. The stage opens once; a changed element is redrawn on it. Every mount gets
 * its own canvas because a canvas cannot be handed to a second renderer. `?3d=off` forces the no-3D message.
 * Dragging turns the camera round the element and tilts it over or under; with the view focused the arrow keys do
 * the same, and Home or a double click goes back to the three-quarter view. The angle stays as the element changes. */
export function ElementView({ data }: { data: unknown }) {
  const element = data as Element3D
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  const angle = useRef<Angle>(THREE_QUARTER)
  const drag = useRef<{ x: number; y: number; from: Angle } | null>(null)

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

  useEffect(() => {
    if (!stage) return
    const drawn = makeElement(stage, element, colourOf)
    stage.scene.add(drawn.object)
    // Some light reaches faces turned from the sun, so the underside shows when the view tilts under.
    const removeLight = light(stage, 1, LIGHT.bounce)
    const view = viewAt(element, FIELD_OF_VIEW, angle.current)
    stage.look(view.from, view.at)
    return () => {
      removeLight()
      drawn.dispose()
    }
  }, [stage, element])

  const turnTo = (next: Angle) => {
    angle.current = { turn: next.turn, tilt: Math.max(-MAX_TILT, Math.min(MAX_TILT, next.tilt)) }
    if (!stage) return
    const view = viewAt(element, FIELD_OF_VIEW, angle.current)
    stage.look(view.from, view.at)
  }
  const keys: Record<string, (a: Angle) => Angle> = {
    ArrowLeft: a => ({ ...a, turn: a.turn - KEY_STEP }),
    ArrowRight: a => ({ ...a, turn: a.turn + KEY_STEP }),
    ArrowUp: a => ({ ...a, tilt: a.tilt + KEY_STEP }),
    ArrowDown: a => ({ ...a, tilt: a.tilt - KEY_STEP }),
    Home: () => THREE_QUARTER,
  }

  return (
    <div className="absolute inset-0" style={{ background: colourOf('world-ground') }}>
      <div
        ref={host}
        role="img"
        aria-label={`${element.name}: ${describe(element)}. Drag or use the arrow keys to see it from any side; Home goes back.`}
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
        onDoubleClick={() => turnTo(THREE_QUARTER)}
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
