/** The card's motion, as the echo study settled it (2026-12-15, `brand design/platform/projects/brgv-io/echo-study`),
 * which took the place of the card study's three motions of 2026-12-12 (outlines trailing a press, an opening and a
 * first sight):
 *
 * - **first sight**: the card travels in from the left and smears as it goes (`lib/arrive.ts`), fading in as it
 *   leaves. Converging outlines are gone;
 * - **pressed**: nothing. A press leaves no echo, and the card no longer hops;
 * - **at rest**: nothing, unless the card is given `stack` (`card.css`).
 *
 * A smear is the colour of what it echoes, so a card's takes its use: its edge's colour for a card
 * that is only outlined (grey, a letter colour, or blue when chosen), and its fill in full for an ink card. The smear
 * reads that from the card itself (`paint` in `lib/echo.ts`). */

import { arrive } from '@brgv/thread/lib/arrive'
import { calm, token } from '@brgv/thread/lib/echo'

/** How far a card travels on first sight, in the brand's travels (`--travel`). */
export const FIRST_SIGHT = 2

/** A card's first sight: it comes in from the left, twice the brand's travel, fading in, and smears as it goes, in
 * the colour its echoes have (`--card-echo`: the quiet grey, white for an ink card, a tone card's tone). */
export function firstSight(card: HTMLElement) {
  const colour = getComputedStyle(card).getPropertyValue('--card-echo').trim() || undefined
  return arrive(card, { from: 'left', distance: FIRST_SIGHT * parseFloat(token('--travel')), fade: true, colour })
}

/** Calls `go` once, the first time `share` of `el` is on the screen: most of it, if not said. Returns a function that
 * stops waiting. */
export function onceSeen(el: Element, go: () => void, share = 0.4) {
  const watcher = new IntersectionObserver(entries => {
    if (!entries.some(e => e.isIntersecting)) return
    watcher.disconnect()
    go()
  }, { threshold: share })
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
