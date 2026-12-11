import { arrive, calm, ms } from '@brgv/thread/lib/arrive'

/** The wheel menu's arrival (`ui/wheel-menu.tsx`), on the brand's arrival (`lib/arrive.ts`). Every layer comes in
 * from the left: the bar from off the screen when the menu first shows, and each level, as it opens, out from under
 * the layer before it, fading in as it leaves it, a stagger after the level before. The menu has no ground, so a
 * layer has no outline of its own: its lens is what trails echoes. */

const CONTOURS = '.lens'

const levelsOf = (nav: HTMLElement) => [...nav.querySelectorAll<HTMLElement>('[data-level]')]
const barOf = (nav: HTMLElement) => nav.querySelector<HTMLElement>('[data-layer="0"]')

/** Brings `added` in, each a stagger after the one before, the first after `wait` staggers. Each level lies over the
 * ones after it, so it slides out from under the layer before it. */
function bring(nav: HTMLElement, added: HTMLElement[], wait: number) {
  const stagger = ms('--time-stagger')
  const levels = levelsOf(nav)
  levels.forEach((level, i) => {
    level.style.position = 'relative'
    level.style.zIndex = String(levels.length - i)
  })
  // Every distance is measured before any layer moves to where it starts.
  const distances = added.map(level => {
    const before = levels[levels.indexOf(level) - 1] ?? barOf(nav)
    return before ? level.getBoundingClientRect().left - before.getBoundingClientRect().left : 0
  })
  added.forEach((level, i) => {
    const played = arrive(level, { from: 'left', distance: distances[i], delay: (wait + i) * stagger, fade: true, contours: CONTOURS })
    if (levels.indexOf(level) === 0) reachUnder(level.parentElement, played)
  })
}

// How many arrivals each row of levels is reaching under the bar for.
const reaching = new WeakMap<HTMLElement, number>()

/** The row of levels keeps a strip under the bar (`--echo-reach`) clipped, so a level slid aside on a narrow screen
 * does not show under the bar. While the first level comes out from under the bar, the strip is opened
 * (`data-reaching`), so that its echoes, trailing behind it, show. */
function reachUnder(row: HTMLElement | null, played: Animation[]) {
  if (!row || !played.length) return
  reaching.set(row, (reaching.get(row) ?? 0) + 1)
  row.dataset.reaching = ''
  Promise.allSettled(played.map(animation => animation.finished)).then(() => {
    const left = (reaching.get(row) ?? 1) - 1
    reaching.set(row, left)
    if (!left) delete row.dataset.reaching
  })
}

/** Brings every layer on screen in: the menu's own buttons (`data-handle`) and the bar from off the screen, then each
 * level a stagger after the one before. The buttons are not a layer: they come in trailing nothing. A button that
 * stands in a level comes in with it. */
export function arriveAll(nav: HTMLElement) {
  if (calm()) return
  const bar = barOf(nav)
  const shown = bar && !bar.parentElement!.hasAttribute('data-bare')
  bring(nav, levelsOf(nav), shown ? 1 : 0)
  for (const own of nav.querySelectorAll<HTMLElement>(':scope > [data-handle]')) arrive(own, { from: 'left', distance: 'edge', echoes: 0 })
  if (shown) arrive(bar, { from: 'left', distance: 'edge', contours: CONTOURS })
}

/** Brings each level in as it opens while the menu is open, including one that takes the place of another when a
 * wheel is turned to a new entry. The level kept when the menu closes stays where it is. Returns a function that
 * stops watching. */
export function watchArrivals(nav: HTMLElement) {
  const known = new WeakSet<HTMLElement>(levelsOf(nav))
  const look = () => {
    const levels = levelsOf(nav)
    const added = levels.filter(level => !known.has(level))
    levels.forEach(level => known.add(level))
    if (added.length && nav.hasAttribute('data-open') && !calm()) bring(nav, added, 0)
  }
  const watcher = new MutationObserver(look)
  watcher.observe(nav, { childList: true, subtree: true })
  return () => watcher.disconnect()
}
