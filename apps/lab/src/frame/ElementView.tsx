/* One element, live in the frame: the element alone, drawn on a stage opened once. What draws it is given: loom's
   `makeElement` for one of the kit's, or an element in progress's own code. It is dressed in the family given (W-039),
   which is put on and taken off without drawing the element again. With no family given it is shown as drawn, which
   is how a world's plan is shown (`PlanView`). When drawing fails, the frame keeps the
   last picture that worked and says why. How it is looked at is the frame's: the camera frames whatever is drawn, from
   the front left, above, and moves as in 3D tools (the stage's `control`): held and dragged it turns round the element
   and tilts over or under it, the wheel or a pinch goes nearer, a right drag or a two-finger drag slides it, the arrow
   keys turn it, and Home or a double click goes back. A plan stands on a floor, so it is never seen from under. */
import { useEffect, useRef, useState } from 'react'
import { FIELD_OF_VIEW, LIGHT, MAX_TILT, THREE_QUARTER, dress, light, openStage, type Dressed, type Drawn, type FamilyLook, type Room, type Scene3D, type Stage, type View, type ViewControls } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import { held } from '../kit/code.ts'
import { NOTHING, boundsOf, viewOf, type Bounds } from './bounds.ts'

/** How near the camera may go, as a share of the radius of the ball round what is drawn: never inside it. How far,
 * as a share of the starting distance: never so far it is lost. The least tilt over a floor, in radians. */
const NEAREST = 1.05
const FURTHEST = 4
const OVER_FLOOR = 0.03

/** Where the camera starts for what fills `bounds`, and what it may do. What it looks at stays inside the box. */
function framing(bounds: Bounds, floor: boolean): { view: View; room: Room } {
  const view = viewOf(bounds, FIELD_OF_VIEW, THREE_QUARTER)
  const { min, max } = bounds
  const radius = Math.hypot(max.x - min.x, max.y - min.y, max.z - min.z) / 2
  const away = Math.hypot(view.from.x - view.at.x, view.from.y - view.at.y, view.from.z - view.at.z)
  return {
    view,
    room: { nearest: Math.max(radius * NEAREST, 0.01), furthest: away * FURTHEST, lowest: floor ? OVER_FLOOR : -MAX_TILT, highest: MAX_TILT, slide: bounds, ...(floor ? { ground: () => min.z + radius * 0.02 } : {}) },
  }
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
  /** Whether what is drawn stands on a floor, as a plan does: then it is never seen from under. */
  floor?: boolean
}

export function ElementView({ label, draw, look: worn, onDrawn, floor = false }: Props) {
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)
  const controls = useRef<ViewControls | null>(null)
  const framed = useRef(false)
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
    openStage(canvas, { background: colourOf('world-ground'), controls: true })
      .then(s => {
        if (unmounted) return s.close()
        opened = s
        box.dataset.backend = s.backend
        const start = framing(NOTHING, floor)
        controls.current = s.control(box, start.view, start.room)
        setStage(s)
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!unmounted) setFailed(true)
      })
    return () => {
      unmounted = true
      controls.current?.dispose()
      controls.current = null
      framed.current = false
      opened?.close()
      canvas.remove()
      delete box.dataset.backend
    }
  }, [])

  // The first drawing is framed from the start; one drawn again keeps the side it is seen from, and how near.
  const look = () => {
    const c = controls.current
    if (!c) return
    const { view, room } = framing(shown.current?.bounds ?? NOTHING, floor)
    if (framed.current) c.refit(view, room)
    else c.home(view, room)
    framed.current = shown.current !== null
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
      look()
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

  return (
    <>
      <div
        ref={host}
        role="img"
        aria-label={`${label}. Drag or use the arrow keys to see it from any side, scroll or pinch to go nearer, right-drag or two fingers to slide it; Home or a double click goes back.`}
        hidden={failed}
        tabIndex={0}
        className="absolute inset-0 cursor-grab touch-none outline-none select-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:cursor-grabbing"
      />
      {failed && <p className="absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">3D can’t run in this browser.</p>}
    </>
  )
}
