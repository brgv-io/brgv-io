import { useCallback, useRef, type Ref, type RefCallback } from 'react'
import { calm, ms } from '@brgv/thread/lib/arrive'
import { feel, follow, outline, slowAt, strength, type Look } from '@brgv/thread/lib/echo'

/** Echoes behind a shape that is moved about where it stands: dragged, moved by a key, or sent across by a
 * transition. Echoes mark motion (`lib/echo.ts`), so there are none until it moves: then outlines of it trail on the
 * side it comes from, whichever way it goes, and close up into it by `--time-settle` once it stops, when they are
 * taken away. An arrival (`lib/arrive.ts`) knows its journey ahead and hands it to the browser; here the journey is
 * not known, so the echoes are stepped frame by frame with `follow`, only while the shape moves.
 *
 * What counts is the shape's place in the element that holds it. A page or a box that scrolls carries the holder and
 * the shape together, so scrolling trails nothing. Under reduced motion nothing trails. */

/** How one shape's echoes differ from the design system's, and when they have closed up. */
export type Trailing = Look & {
  /** How long after it stops its last echo has merged into it, in ms. The brand's `--time-settle` if left out. */
  settle?: number
}

// An echo this close to the shape, in px, has merged into it.
const MERGED = 0.25
// A shape is watched for this many frames after it was last seen to move, then left alone.
const PATIENCE = 8
// The longest frame the echoes are stepped by, in ms: after a pause they pick up where they were.
const FRAME = 64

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

/** Everything within `reach` of a box `width` by `height` with corners of radius `corner`, but the box itself: an SVG
 * path in the box's own measures. */
function around(width: number, height: number, corner: number, reach: number) {
  const arc = `A${corner} ${corner} 0 0 1 `
  return (
    `M${-reach} ${-reach}H${width + reach}V${height + reach}H${-reach}Z` +
    `M${corner} 0H${width - corner}${arc}${width} ${corner}V${height - corner}${arc}${width - corner} ${height}` +
    `H${corner}${arc}0 ${height - corner}V${corner}${arc}${corner} 0Z`
  )
}

/** Draws the echoes of `shape`, merged into it where it stood at `from`: outlines as `echo` draws them, in a room
 * under the shape that shows them only around it, as if it were solid. `step` moves them on behind the shape, now at
 * a new place, and tells whether any is still out. Draws nothing for a shape that is to have none. */
function draw(shape: HTMLElement, from: Place, look: Trailing) {
  const count = look.echoes ?? feel.count
  const step = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--echo-step'))
  const rope = step * (look.spacing ?? feel.stretch)
  if (!(count > 0 && rope > 0)) return
  const box = getComputedStyle(shape)
  const { line, colour } = outline(box, look)
  const taper = look.taper ?? feel.taper
  const blur = look.blur ?? feel.blur
  const reach = count * rope + line + 2 * blur
  const springs = { count, rope, settle: look.settle ?? ms('--time-settle') }
  const across = follow(springs)
  const down = follow(springs)
  across.rest(from.x)
  down.rest(from.y)

  const room = document.createElement('span')
  room.dataset.echo = ''
  room.setAttribute('aria-hidden', 'true')
  Object.assign(room.style, { position: box.position === 'fixed' ? 'fixed' : 'absolute', left: '0', top: '0', margin: '0', zIndex: box.zIndex, pointerEvents: 'none' })
  const sheets = Array.from({ length: count }, (_, i) => {
    const depth = (i + 1) / count
    const sheet = document.createElement('span')
    Object.assign(sheet.style, {
      position: 'absolute',
      inset: '0',
      boxSizing: 'border-box',
      border: `${line * (1 - taper * depth)}px solid ${colour}`,
      borderRadius: box.borderRadius,
      filter: blur ? `blur(${blur * depth}px)` : '',
      opacity: '0',
      willChange: 'transform, opacity',
    })
    // The furthest echo lies lowest.
    room.prepend(sheet)
    return sheet
  })
  // Before the shape in the page, so painted under it.
  shape.before(room)

  let width = 0
  let height = 0
  let x = 0
  let y = 0
  /** Keeps the room on the shape: its size, and its place, found by looking at where both are on the screen. */
  const fit = () => {
    if (shape.offsetWidth !== width || shape.offsetHeight !== height) {
      width = shape.offsetWidth
      height = shape.offsetHeight
      const corner = Math.min(parseFloat(box.borderTopLeftRadius) || 0, width / 2, height / 2)
      Object.assign(room.style, { width: `${width}px`, height: `${height}px`, clipPath: `path(evenodd, '${around(width, height, corner, reach)}')` })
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
      const xs = across.step(at.x, dt)
      const ys = down.step(at.y, dt)
      let out = false
      sheets.forEach((sheet, i) => {
        // An echo fades as it closes up on the one before it.
        const clear = Math.min(1, Math.hypot(xs[i] - (xs[i - 1] ?? 0), ys[i] - (ys[i - 1] ?? 0)) / (step / 2))
        sheet.style.transform = `translate(${-xs[i]}px, ${-ys[i]}px)`
        sheet.style.opacity = String(strength(i, count) * clear * clear * (3 - 2 * clear))
        if (Math.hypot(xs[i], ys[i]) > MERGED) out = true
      })
      return out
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

/** Gives `shape` echoes whenever it moves. `how` is how they differ from the design system's: as it is, or a function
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

/** A ref that gives its element echoes whenever it moves. `ref` is the component's own ref prop, which it is passed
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
