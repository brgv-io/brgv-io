import { useCallback, type Ref, type RefCallback } from 'react'
import { echo, feel, trail, type Side } from '@brgv/thread/lib/echo'

/** The brand's arrival (Echo, `documentation/08-motion.md`): a layer travels into place from the side it comes from,
 * trailing echoes that catch up and merge into it. Echoes mark motion, so they show only while it arrives. It is for
 * a layer taking over part of the screen (a dialog, a sheet, the wheel menu's levels), once, when it appears; quick
 * answers to a press (menus, popovers, tooltips) only fade, in `--time-quick`. The layer travels for `--time-arrive`.
 * Its echoes (`lib/echo.ts`) are outlines, of the layer itself or of the shapes in it named by `contours`; they start
 * with it, in the same frame, trail it while it travels and have merged into it by `--time-settle`. Under reduced
 * motion nothing travels or trails. */

export type { Side }

export type Arrival = {
  /** The side it comes from. */
  from: Side
  /** How far it travels, in px; `edge` brings it from just past the edge of the screen. The brand's `--travel` if
   * left out. */
  distance?: number | 'edge'
  /** How long it waits before it starts, in ms. */
  delay?: number
  /** Whether it fades in as it leaves where it starts, for a layer that starts under another one. */
  fade?: boolean
  /** A selector for the shapes inside it whose outlines trail, for a layer with no outline of its own. The layer's
   * own outline trails if left out. */
  contours?: string
}

// How much of the journey a fading layer takes to show fully.
const FADE = 0.35

const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
/** A time token in milliseconds, whether the browser gives it in `ms` or `s`. */
export const ms = (name: string) => {
  const value = token(name)
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000)
}
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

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

/** Brings `layer` in. Call it once the layer is laid out. Returns its animations and its echoes', none under reduced
 * motion. */
export function arrive(layer: HTMLElement, { from, distance, delay = 0, fade = false, contours }: Arrival): Animation[] {
  if (calm()) return []
  playing.get(layer)?.forEach(animation => animation.cancel())
  const time = ms('--time-arrive')
  const easing = token('--ease-out')
  const length = lengthFrom(layer, from, distance)
  const step = parseFloat(token('--echo-step'))
  const travel = [{ transform: away(from, length) }, { transform: 'none' }]
  // A fade keeps an even pace of its own: on the travel's easing it would be over in the first few frames.
  const show = [{ opacity: 0 }, { opacity: 1 }]
  const lead = layer.animate(travel, { duration: time, delay, easing, fill: 'backwards' })
  const timed: Animation[] = []
  if (fade) timed.push(layer.animate(show, { duration: time * FADE, delay, fill: 'backwards' }))

  const path = trail({ distance: length, time, ease: easing }, { count: feel.count, rope: step * feel.stretch, settle: ms('--time-settle') })
  for (const shape of contours ? layer.querySelectorAll<HTMLElement>(contours) : [layer]) {
    const drawn = echo(shape, { from, trail: path, step, delay })
    if (!drawn) continue
    timed.push(...drawn.animations)
    // Echoes inside the layer travel in it; the layer's own lie beside it and make its journey with it.
    if (shape !== layer) continue
    timed.push(drawn.room.animate(travel, { duration: time, delay, easing, fill: 'backwards' }))
    if (fade) timed.push(drawn.room.animate(show, { duration: time * FADE, delay, fill: 'backwards' }))
  }

  const all = [lead, ...timed]
  for (const animation of all) animation.playbackRate = 1 / feel.slow
  // Everything starts in the same frame as the layer.
  lead.ready.then(() => {
    if (lead.startTime !== null) for (const animation of timed) animation.startTime = lead.startTime
  })
  playing.set(layer, all)
  return all
}

const played = new WeakSet<HTMLElement>()

/** A ref that brings its element in once, when it is first put on the screen. `ref` is the component's own ref
 * prop, which it is passed on to. */
export function useArrive<T extends HTMLElement>(arrival: Arrival, ref?: Ref<T>): RefCallback<T> {
  const { from, distance, delay, fade, contours } = arrival
  return useCallback(
    (el: T | null) => {
      if (el && !played.has(el)) {
        played.add(el)
        arrive(el, { from, distance, delay, fade, contours })
      }
      if (typeof ref === 'function') return ref(el)
      if (ref) ref.current = el
    },
    [from, distance, delay, fade, contours, ref],
  )
}
