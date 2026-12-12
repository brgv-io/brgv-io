/** The card's motions, chosen by Bhargav over three rounds of the card study on 2026-12-12
 * (`brand design/platform/projects/brgv-io/card-study/`):
 *
 * - **press**: pressed, the card jumps 8 px up and to the left and comes back, while three outlines trail behind it
 *   down and to the right, 7 px apart, tapering, and merge into it by 1800 ms;
 * - **open**: opened (a card that is a Collapsible), three outlines trail upward, the side it grows from;
 * - **converge**: on first sight, three outlines close in from down and to the right and become its edge, then its
 *   words rise in. It takes the place of a line drawing itself round, which was turned down.
 *
 * An echo is the colour of what it echoes, so a card's echoes take its use: the quiet grey for a plain card, its
 * fill for an ink card, its tone for a card edged in a letter colour, and blue for a chosen one. The card sets that
 * colour as `--card-echo` (`card.css`).
 *
 * Unlike `echo.ts`, which trails a travelling shape along one side, these echoes step diagonally, the way the
 * logo's do (`documentation/07-elements.md`: always down and to the right), and are worked out as a few keyframes. */

import { calm } from '@brgv/thread/lib/arrive'
import { slowAt, strength } from '@brgv/thread/lib/echo'

/** How the card's echoes look and move. */
export const cardFeel = {
  /** How many outlines trail. */
  count: 3,
  /** How far apart they start, in px. */
  step: 7,
  /** How far a pressed card jumps up and to the left, in px. */
  jump: 8,
  /** When the last outline has merged, in ms. */
  merge: 1800,
  /** How far apart outlines start when a card converges, in px. */
  reach: 12,
  /** How long converging takes, in ms. */
  converge: 1100,
}

type Burst = {
  /** Where the first outline starts, relative to the card, in px; each further one starts that much further. */
  dx: number
  dy: number
  count?: number
  /** When the last outline has merged, in ms. */
  time?: number
}

const EASE = 'cubic-bezier(.22, 1, .36, 1)'

/** The outlines of `card`, starting `dx`, `dy` px apart and closing in until they merge with it. They lie in a room
 * of their own just before the card, clipped so they show only outside it, as if the card were solid. */
export function burst(card: HTMLElement, { dx, dy, count = cardFeel.count, time = cardFeel.merge }: Burst) {
  const holder = card.parentElement
  if (calm() || !holder || !count || !card.offsetWidth) return
  if (getComputedStyle(holder).position === 'static') holder.style.position = 'relative'
  const box = getComputedStyle(card)
  const colour = box.getPropertyValue('--card-echo').trim() || 'var(--muted-foreground)'
  const { offsetWidth: w, offsetHeight: h, offsetLeft: x, offsetTop: y } = card
  const r = Math.min(parseFloat(box.borderTopLeftRadius) || 0, w / 2, h / 2)
  const far = Math.max(Math.abs(dx), Math.abs(dy)) * count + 8
  const slow = slowAt(card)

  const room = document.createElement('span')
  room.setAttribute('aria-hidden', 'true')
  room.dataset.cardEcho = ''
  // The card's own shape, cut out of a field around it, so nothing shows over its face.
  const shape = `M${r} 0H${w - r}A${r} ${r} 0 0 1 ${w} ${r}V${h - r}A${r} ${r} 0 0 1 ${w - r} ${h}H${r}A${r} ${r} 0 0 1 0 ${h - r}V${r}A${r} ${r} 0 0 1 ${r} 0Z`
  Object.assign(room.style, {
    position: 'absolute', left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`, pointerEvents: 'none', translate: box.translate,
    clipPath: `path(evenodd, 'M${-far} ${-far}H${w + far}V${h + far}H${-far}Z ${shape}')`,
  })
  const animations = Array.from({ length: count }, (_, i) => {
    const k = i + 1
    const sheet = document.createElement('span')
    Object.assign(sheet.style, {
      position: 'absolute', inset: '0', boxSizing: 'border-box', borderRadius: box.borderRadius,
      border: `${Math.max(0.5, 1.5 * (1 - 0.5 * (k / count)))}px solid ${colour}`,
      filter: `blur(${(k / count).toFixed(2)}px)`,
    })
    room.prepend(sheet)
    return sheet.animate(
      [{ transform: `translate(${dx * k}px, ${dy * k}px)`, opacity: strength(i, count) * 1.4 }, { transform: 'none', opacity: 0 }],
      { duration: time * (0.7 + 0.3 * (k / count)) * slow, delay: i * 20 * slow, easing: EASE, fill: 'both' },
    )
  })
  holder.insertBefore(room, card)
  Promise.allSettled(animations.map(a => a.finished)).then(() => room.remove())
}

/** A press: the card jumps up and to the left and back while its outlines trail down and to the right. */
export function press(card: HTMLElement) {
  if (calm()) return
  card.animate(
    [{ translate: '0 0' }, { translate: `${-cardFeel.jump}px ${-cardFeel.jump}px` }, { translate: '0 0' }],
    { duration: cardFeel.merge * 0.8 * slowAt(card), easing: EASE },
  )
  burst(card, { dx: cardFeel.step, dy: cardFeel.step })
}

/** An opening: the outlines trail on the side it grows from, above it. */
export function open(card: HTMLElement) {
  burst(card, { dx: 0, dy: -cardFeel.step, time: 800 })
}

/** Converging: outlines close in from down and to the right and become the card's edge, then its words rise. */
export function converge(card: HTMLElement) {
  if (calm()) return
  card.dataset.converging = ''
  const done = card.animate(
    [{ borderColor: 'transparent' }, { borderColor: 'transparent', offset: 0.4 }, {}],
    { duration: cardFeel.converge * slowAt(card), easing: 'linear' },
  )
  burst(card, { dx: cardFeel.reach, dy: cardFeel.reach, time: cardFeel.converge })
  const words = card.querySelectorAll<HTMLElement>(':scope > *:not([data-card-echo])')
  words.forEach((el, i) =>
    el.animate([{ opacity: 0, translate: '0 6px' }, { opacity: 1, translate: '0 0' }], { duration: 500 * slowAt(card), delay: (350 + i * 90) * slowAt(card), easing: EASE, fill: 'backwards' }),
  )
  done.finished.finally(() => delete card.dataset.converging)
}

/** Calls `go` once, the first time `el` is mostly on the screen. Returns a function that stops waiting. */
export function onceSeen(el: Element, go: () => void) {
  const watcher = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return
    watcher.disconnect()
    go()
  }, { threshold: 0.4 })
  watcher.observe(el)
  return () => watcher.disconnect()
}

/** Counts `el`'s words up from 0 to `to` over 1200 ms, easing out, written as `format` writes it. */
export function countUp(el: HTMLElement, to: number, format: (n: number) => string) {
  if (calm()) {
    el.textContent = format(to)
    return
  }
  const start = performance.now()
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / 1200)
    el.textContent = format(Math.round(to * (1 - (1 - k) ** 3)))
    if (k < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}
