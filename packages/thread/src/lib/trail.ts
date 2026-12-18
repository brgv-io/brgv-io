import { useCallback, useRef, type Ref, type RefCallback } from 'react'
import { around, calm, chaser, feel, ms, paint, showing, slowAt, streak, type Look, type Side } from '@brgv/thread/lib/echo'

/** The smear behind a shape that is moved about where it stands: dragged, moved by a key, or sent across by a
 * transition. Echoes mark motion (`lib/echo.ts`), so there is none until it moves: then a streak in its colour lies
 * on the side it comes from, whichever way it goes, longest while it is fastest, and draws in a moment after it stops
 * (`--time-chase`), when it is taken away. An arrival (`lib/arrive.ts`) knows its journey ahead and hands it to the
 * browser; here the journey is not known, so the smear is stepped frame by frame with `chaser`, only while the shape
 * moves.
 *
 * What counts is the shape's place in the element that holds it. A page or a box that scrolls carries the holder and
 * the shape together, so scrolling smears nothing. Under reduced motion nothing smears. */

/** How one shape's smear differs from the design system's. */
export type Trailing = Look

// A smear this short, in px, has drawn in.
const MERGED = 0.25
// A shape is watched for this many frames after it was last seen to move, then left alone.
const PATIENCE = 8
// The longest frame the smear is stepped by, in ms: after a pause it picks up where it was.
const FRAME = 64
// How far around the shape its room shows, in px: further than any smear reaches.
const ROOM = 4096

type Place = { x: number; y: number }

/** Where `shape` is in its holder, however the holder is scrolled; on the screen, for a shape fixed to it. */
function placeOf(shape: HTMLElement): Place | undefined {
  const holder = shape.parentElement
  if (!holder || !shape.offsetWidth || !shape.offsetHeight) return
  const box = shape.getBoundingClientRect()
  if (getComputedStyle(shape).position === 'fixed') return { x: box.left, y: box.top }
  const around = holder.getBoundingClientRect()
  return { x: box.left - around.left + holder.scrollLeft, y: box.top - around.top + holder.scrollTop }
}

/** Draws the smear of `shape`, drawn in where it stood at `from`: a streak as `echo` draws it, in a room under the
 * shape that shows it only around it, as if it were solid. `step` moves its far end on behind the shape, now at a new
 * place, and tells whether it is still out. Draws nothing for a shape that is to have none. */
function draw(shape: HTMLElement, from: Place, look: Trailing) {
  const box = getComputedStyle(shape)
  const { colour, peak } = paint(box, look)
  if (!(peak > 0)) return
  const chase = look.length ?? ms('--time-chase')
  const taper = look.taper ?? feel.taper
  const across = chaser(chase)
  const down = chaser(chase)
  across.rest(from.x)
  down.rest(from.y)

  const room = document.createElement('span')
  room.dataset.echo = ''
  room.setAttribute('aria-hidden', 'true')
  Object.assign(room.style, { position: box.position === 'fixed' ? 'fixed' : 'absolute', left: '0', top: '0', margin: '0', zIndex: box.zIndex, pointerEvents: 'none' })
  // Before the shape in the page, so painted under it.
  shape.before(room)

  let width = 0
  let height = 0
  let corner = 0
  let x = 0
  let y = 0
  // The streak, and the side it lies on: it is drawn afresh when the shape turns to come from another side.
  let drawn: (ReturnType<typeof streak> & { from: Side }) | undefined
  /** Keeps the room on the shape: its size, and its place, found by looking at where both are on the screen. */
  const fit = () => {
    if (shape.offsetWidth !== width || shape.offsetHeight !== height) {
      width = shape.offsetWidth
      height = shape.offsetHeight
      corner = Math.min(parseFloat(box.borderTopLeftRadius) || 0, width / 2, height / 2)
      Object.assign(room.style, { width: `${width}px`, height: `${height}px`, clipPath: `path(evenodd, '${around(width, height, corner, ROOM)}')` })
      drawn?.tail.remove()
      drawn = undefined
    }
    const here = shape.getBoundingClientRect()
    const there = room.getBoundingClientRect()
    x += here.left - there.left
    y += here.top - there.top
    room.style.transform = `translate(${x}px, ${y}px)`
  }

  return {
    step(at: Place, dt: number) {
      fit()
      const gx = across.step(at.x, dt)
      const gy = down.step(at.y, dt)
      const length = Math.hypot(gx, gy)
      if (length <= MERGED) {
        if (drawn) drawn.tail.style.opacity = '0'
        return false
      }
      // It lies along the way the shape mostly goes, and leans to where its far end really is.
      const upright = Math.abs(gy) > Math.abs(gx)
      const from: Side = upright ? (gy > 0 ? 'top' : 'bottom') : gx > 0 ? 'left' : 'right'
      if (drawn?.from !== from) {
        drawn?.tail.remove()
        drawn = { ...streak(from, { width, height, corner }, { colour, peak, taper }), from }
        drawn.tail.style.transformOrigin = { left: '100% 50%', right: '0 50%', top: '50% 100%', bottom: '50% 0' }[from]
        room.append(drawn.tail)
      }
      const { tail, size } = drawn
      tail.style[size] = drawn.length(Math.abs(upright ? gy : gx))
      tail.style.transform = upright ? `skewX(${Math.atan(gx / gy)}rad)` : `skewY(${Math.atan(gy / gx)}rad)`
      tail.style.opacity = String(showing(length))
      return true
    },
    remove: () => room.remove(),
  }
}

// The shapes being watched, each with what wakes it. They share one set of listeners.
const watched = new Map<HTMLElement, () => void>()
// What may move a shape: a press, a drag, a key, or a transition or an animation of its own.
const STIRS = ['pointerdown', 'pointermove', 'keydown', 'transitionrun', 'animationstart'] as const

function stir(event: Event) {
  if (event.type === 'pointermove' && !(event as PointerEvent).buttons) return
  const own = event.type === 'transitionrun' || event.type === 'animationstart'
  for (const [shape, wake] of watched) if (!own || event.target === shape) wake()
}

/** Gives `shape` a smear whenever it moves. `how` is how it differs from the design system's: as it is, or a function
 * asked each time the shape starts to move. Returns a function that stops. */
export function trailBehind(shape: HTMLElement, how: Trailing | (() => Trailing) = {}): () => void {
  let frame = 0
  let last: Place | undefined
  let then = 0
  let still = 0
  let drawn: ReturnType<typeof draw> | undefined

  const clear = () => {
    drawn?.remove()
    drawn = undefined
  }
  const look = (now: number) => {
    frame = 0
    const at = shape.isConnected ? placeOf(shape) : undefined
    if (!at || !last) return clear()
    const moved = Math.abs(at.x - last.x) > MERGED || Math.abs(at.y - last.y) > MERGED
    if (moved) {
      drawn ??= draw(shape, last, typeof how === 'function' ? how() : how)
      last = at
      still = 0
    } else still++
    const dt = (then ? Math.min(Math.max(now - then, 0), FRAME) : 1000 / 60) / slowAt(shape)
    if (drawn && !drawn.step(last, dt) && !moved) clear()
    then = now
    if (drawn || still < PATIENCE) frame = requestAnimationFrame(look)
  }
  // The stir is heard before anything answers it, so the shape is still where it starts from.
  const wake = () => {
    if (frame || calm()) return
    last = placeOf(shape)
    then = 0
    still = 0
    frame = requestAnimationFrame(look)
  }

  if (!watched.size) for (const type of STIRS) document.addEventListener(type, stir, { capture: true, passive: true })
  watched.set(shape, wake)
  return () => {
    cancelAnimationFrame(frame)
    clear()
    watched.delete(shape)
    if (!watched.size) for (const type of STIRS) document.removeEventListener(type, stir, { capture: true })
  }
}

/** A ref that gives its element a smear whenever it moves. `ref` is the component's own ref prop, which it is passed
 * on to. A change to `look` shows the next time the shape starts to move. */
export function useTrail<T extends HTMLElement>(ref?: Ref<T>, look: Trailing = {}): RefCallback<T> {
  const given = useRef(look)
  given.current = look
  return useCallback(
    (el: T | null) => {
      if (!el) return
      const stop = trailBehind(el, () => given.current)
      const released = typeof ref === 'function' ? ref(el) : ref ? void (ref.current = el) : undefined
      return () => {
        stop()
        if (typeof released === 'function') released()
        else if (typeof ref === 'function') ref(null)
        else if (ref) ref.current = null
      }
    },
    [ref],
  )
}
