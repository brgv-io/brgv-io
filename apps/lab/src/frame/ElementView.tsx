/* One element, live in the frame: the element alone, drawn on a stage opened once. What draws it is given: loom's
   `makeElement` for one of the kit's, or an element in progress's own code. It is dressed in the family given (W-039),
   which is put on and taken off without drawing the element again. With no family given it is shown as drawn, which
   is how a world's plan is shown (`PlanView`). When drawing fails, the frame keeps the
   last picture that worked and says why. How it is looked at is the frame's: the camera frames whatever is drawn,
   dragging turns it round the element and tilts it over or under, the arrow keys do the same, and Home or a double
   click goes back to the view from the front left, above. */
import { useEffect, useRef, useState } from 'react'
import { FIELD_OF_VIEW, LIGHT, MAX_TILT, THREE_QUARTER, dress, light, openStage, type Angle, type Dressed, type Drawn, type FamilyLook, type Scene3D, type Stage } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import { held } from '../kit/code.ts'
import { NOTHING, boundsOf, viewOf, type Bounds } from './bounds.ts'

/** Radians turned per pixel dragged, and per arrow key press. */
const DRAG = 0.008
const KEY_STEP = Math.PI / 24

const KEYS: Record<string, (a: Angle) => Angle> = {
  ArrowLeft: a => ({ ...a, turn: a.turn - KEY_STEP }),
  ArrowRight: a => ({ ...a, turn: a.turn + KEY_STEP }),
  ArrowUp: a => ({ ...a, tilt: a.tilt + KEY_STEP }),
  ArrowDown: a => ({ ...a, tilt: a.tilt - KEY_STEP }),
  Home: () => THREE_QUARTER,
}

type Props = {
  /** What is drawn, for a reader who cannot see it: the element's name, and what it is. */
  label: string
  /** Draws the element into the stage's scene. A new function draws it again. None draws nothing. */
  draw: ((scene: Scene3D) => Drawn) | null
  /** The family it is dressed in, with the family's own values. None shows it as it was drawn. */
  look?: FamilyLook
  /** Told after each drawing: null when it worked, or why it did not. The last picture that worked stays. */
  onDrawn?: (problem: string | null) => void
}

export function ElementView({ label, draw, look: worn, onDrawn }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  const angle = useRef<Angle>(THREE_QUARTER)
  const drag = useRef<{ x: number; y: number; from: Angle } | null>(null)
  const shown = useRef<{ drawn: Drawn; bounds: Bounds } | null>(null)
  const dressed = useRef<Dressed | null>(null)
  const wearing = useRef(worn)
  wearing.current = worn
  const told = useRef(onDrawn)
  told.current = onDrawn

  useEffect(() => {
    const box = host.current
    if (!box) return
    const canvas = document.createElement('canvas')
    canvas.className = 'block size-full'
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

  const look = (on: Stage) => {
    const view = viewOf(shown.current?.bounds ?? NOTHING, FIELD_OF_VIEW, angle.current)
    on.look(view.from, view.at)
  }

  // Some light reaches faces turned from the sun, so the underside shows when the view tilts under. What is shown is
  // freed with the stage.
  useEffect(() => {
    if (!stage) return
    const removeLight = light(stage, 1, LIGHT.bounce)
    return () => {
      removeLight()
      dressed.current?.undress()
      dressed.current = null
      shown.current?.drawn.dispose()
      shown.current = null
    }
  }, [stage])

  useEffect(() => {
    if (!stage) return
    const put = (next: { drawn: Drawn; bounds: Bounds; dressed: Dressed | null } | null) => {
      const was = shown.current
      shown.current = next
      dressed.current?.undress()
      dressed.current = next?.dressed ?? null
      if (was) {
        was.drawn.dispose()
        was.drawn.object.removeFromParent()
      }
      if (next) stage.scene.add(next.drawn.object)
      look(stage)
    }
    if (!draw) return put(null)
    let drawn: Drawn
    try {
      drawn = held(draw(stage))
      // Measured before it is dressed: a family adds to the picture, never to the element's size.
      const bounds = boundsOf(stage, drawn)
      put({ drawn, bounds, dressed: wearing.current ? dress(stage, drawn.object, wearing.current, colourOf) : null })
    } catch (error) {
      console.error(error)
      return told.current?.(error instanceof Error ? error.message : String(error))
    }
    told.current?.(null)
  }, [stage, draw])

  // Another family is put on in place of the last; the family's own values are set on the one worn.
  const family = useRef(worn?.family)
  useEffect(() => {
    const is = shown.current
    if (!stage || !is || !worn) return void (family.current = worn?.family)
    if (family.current !== worn.family) {
      dressed.current?.undress()
      dressed.current = dress(stage, is.drawn.object, worn, colourOf)
      family.current = worn.family
    } else dressed.current?.set(worn.values)
    stage.render()
  }, [stage, worn])

  const turnTo = (next: Angle) => {
    angle.current = { turn: next.turn, tilt: Math.max(-MAX_TILT, Math.min(MAX_TILT, next.tilt)) }
    if (stage) look(stage)
  }

  return (
    <>
      <div
        ref={host}
        role="img"
        aria-label={`${label}. Drag or use the arrow keys to see it from any side; Home goes back.`}
        hidden={failed}
        tabIndex={0}
        className="absolute inset-0 cursor-grab touch-none outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing"
        onPointerDown={event => {
          event.currentTarget.setPointerCapture(event.pointerId)
          drag.current = { x: event.clientX, y: event.clientY, from: angle.current }
        }}
        onPointerMove={event => {
          const from = drag.current
          if (from) turnTo({ turn: from.from.turn - (event.clientX - from.x) * DRAG, tilt: from.from.tilt + (event.clientY - from.y) * DRAG })
        }}
        onPointerUp={() => void (drag.current = null)}
        onPointerCancel={() => void (drag.current = null)}
        onDoubleClick={() => turnTo(THREE_QUARTER)}
        onKeyDown={event => {
          const move = KEYS[event.key]
          if (!move) return
          event.preventDefault()
          turnTo(move(angle.current))
        }}
      />
      {failed && <p className="absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">3D can’t run in this browser.</p>}
    </>
  )
}
