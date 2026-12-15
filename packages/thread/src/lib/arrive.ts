import { useCallback, useRef, type Ref, type RefCallback } from 'react'
import { calm, echo, ms, slowAt, smear, token, type Look, type Side } from '@brgv/thread/lib/echo'

/** The brand's arrival (Echo, `documentation/08-motion.md`): a layer travels into place from the side it comes from,
 * and smears as it goes. Echoes mark motion, so the smear shows only while it arrives. It is for a layer taking over
 * part of the screen (a dialog, a sheet, the wheel menu's levels) and for a card on first sight, once, when it
 * appears; quick answers to a press (menus, popovers, tooltips) only fade, in `--time-quick`. The layer travels for
 * `--time-arrive`. Its smear (`lib/echo.ts`) is a streak in its own colour on the side it comes from, of the layer
 * itself or of the shapes in it named by `contours`; it starts with it, in the same frame, is longest while it is
 * fastest and has drawn in a moment after it stops (`--time-chase`). Those are the brand's values; one arrival can be
 * given its own (`time`, `ease`, and its smear's `Look`), to try another out. Under reduced motion nothing travels
 * or smears. */

export type { Side }
export { calm, ms }

export type Arrival = {
  /** The side it comes from. */
  from: Side
  /** How far it travels, in px; `edge` brings it from just past the edge of the screen. The brand's `--travel` if
   * left out. */
  distance?: number | 'edge'
  /** How long it travels, in ms. The brand's `--time-arrive` if left out. */
  time?: number
  /** Its easing: a CSS easing, or the name of one of the brand's, such as `--ease-in-out`. The brand's `--ease-out`
   * if left out. */
  ease?: string
  /** How long it waits before it starts, in ms. */
  delay?: number
  /** Whether it fades in as it leaves where it starts, for a layer that starts under another one. */
  fade?: boolean
  /** A selector for the shapes inside it that smear, for a layer with no shape of its own. The layer itself smears
   * if left out. */
  contours?: string
} & Look

// How much of the journey a fading layer takes to show fully.
const FADE = 0.35

function lengthFrom(layer: HTMLElement, from: Side, distance: Arrival['distance']) {
  if (typeof distance === 'number') return distance
  if (distance !== 'edge') return parseFloat(token('--travel'))
  const box = layer.getBoundingClientRect()
  return { left: box.right, right: innerWidth - box.left, top: box.bottom, bottom: innerHeight - box.top }[from]
}
const away = (from: Side, length: number) =>
  ({ left: `translateX(${-length}px)`, right: `translateX(${length}px)`, top: `translateY(${-length}px)`, bottom: `translateY(${length}px)` })[from]

// A layer's arrival while it plays, so that one starting over it takes its place.
const playing = new WeakMap<HTMLElement, Animation[]>()

/** Brings `layer` in. Call it once the layer is laid out. Returns its animations and its smear's, none under reduced
 * motion. */
export function arrive(layer: HTMLElement, { from, distance, time: own, ease, delay = 0, fade = false, contours, ...look }: Arrival): Animation[] {
  if (calm()) return []
  playing.get(layer)?.forEach(animation => animation.cancel())
  const time = own ?? ms('--time-arrive')
  const easing = ease?.startsWith('--') ? token(ease) : (ease ?? token('--ease-out'))
  const length = lengthFrom(layer, from, distance)
  const travel = [{ transform: away(from, length) }, { transform: 'none' }]
  // A fade keeps an even pace of its own: on the travel's easing it would be over in the first few frames.
  const show = [{ opacity: 0 }, { opacity: 1 }]
  const lead = layer.animate(travel, { duration: time, delay, easing, fill: 'backwards' })
  const timed: Animation[] = []
  if (fade) timed.push(layer.animate(show, { duration: time * FADE, delay, fill: 'backwards' }))

  const path = smear({ distance: length, time, ease: easing }, look.length ?? ms('--time-chase'))
  for (const shape of contours ? layer.querySelectorAll<HTMLElement>(contours) : [layer]) {
    const drawn = echo(shape, { from, smear: path, delay, look })
    if (!drawn) continue
    timed.push(...drawn.animations)
    // A smear inside the layer travels in it; the layer's own lies beside it and makes its journey with it.
    if (shape !== layer) continue
    timed.push(drawn.room.animate(travel, { duration: time, delay, easing, fill: 'backwards' }))
    if (fade) timed.push(drawn.room.animate(show, { duration: time * FADE, delay, fill: 'backwards' }))
  }

  const all = [lead, ...timed]
  const slow = slowAt(layer)
  for (const animation of all) animation.playbackRate = 1 / slow
  // Everything starts in the same frame as the layer.
  // An arrival that another takes the place of before it starts never becomes ready.
  lead.ready.then(
    () => {
      if (lead.startTime !== null) for (const animation of timed) animation.startTime = lead.startTime
    },
    () => {},
  )
  playing.set(layer, all)
  return all
}

const played = new WeakSet<HTMLElement>()

/** A ref that brings its element in once, when it is first put on the screen, as `arrival` says then. `ref` is the
 * component's own ref prop, which it is passed on to. */
export function useArrive<T extends HTMLElement>(arrival: Arrival, ref?: Ref<T>): RefCallback<T> {
  const given = useRef(arrival)
  given.current = arrival
  return useCallback(
    (el: T | null) => {
      if (el && !played.has(el)) {
        played.add(el)
        arrive(el, given.current)
      }
      if (typeof ref === 'function') return ref(el)
      if (ref) ref.current = el
    },
    [ref],
  )
}
