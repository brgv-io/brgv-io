'use client'
import { House, Menu, Package, Search } from 'lucide-react'
import { DynamicIcon, dynamicIconImports, type IconName } from 'lucide-react/dynamic'
import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore, type AnchorHTMLAttributes, type ComponentType, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { cn } from 'cn'
import { Button } from '@brgv/thread/ui/button'
import { arriveAll, watchArrivals } from '@brgv/thread/lib/wheel-arrival'

/** One entry of the hierarchy at any level. An entry with an `href` is an item: it leads to a page. */
export interface WheelNode {
  /** Unique among its siblings, and holds no `#`. */
  readonly id: string
  readonly name: string
  /** What it is or holds, in a sentence: an entry on the bar shows it on its card, any other as its title. */
  readonly says?: string
  /** A lucide icon's name, shown for an entry on the bar. */
  readonly icon?: string
  readonly href?: string
  readonly children: readonly WheelNode[]
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }

type Props = {
  /** The entries on the bar, each holding its levels. */
  tree: readonly WheelNode[]
  /** The entries from the bar down to the item on screen; empty when none is. */
  selected: readonly WheelNode[]
  /** Goes to an item's page. */
  onGo: (href: string) => void
  /** Draws an item's link, such as the app's own router link. Without it, a plain link calls `onGo`. */
  link?: ComponentType<LinkProps>
  /** The address of the home page: the bar's first entry, a house, goes there. */
  home?: string
  /** Shows a search button under the bar. */
  onSearch?: () => void
  /** Whether scrolling with the command key held, and letting go of it, work from anywhere on the screen. Only one
   * menu on a screen should have this. */
  anywhere?: boolean
  /** The media query of screens wide enough for the closed menu to keep the level of the item on screen without
   * covering the page. Narrower, the closed menu is only its button. Pages keep clear of the bar (`--bar`). */
  keepFrom?: string
  /** While true, the menu is hidden and waits to arrive, for a screen that covers it, such as a loading screen. It
   * arrives, from off the screen, once it is let go. */
  held?: boolean
  label?: string
  className?: string
}

// How fast a wheel closes the distance to where it is headed (the time to cover about two thirds of it), how long
// after the last input it comes to rest on the nearest entry, and how long an entry stays in the middle before the
// wheel counts as resting on it. How long a scroll between layers must pause before the next one counts as a new
// step. All in milliseconds.
const EASE = 110
const IDLE = 120
const SETTLE = 90
// How long after someone last turned a wheel its moving still counts as their turn, in ms.
const TURNING = 300
const GESTURE = 180
// The id of a bar entry's card, the first entry of its wheel.
const CARD = '#card'
/** The id of the bar's home entry. */
const HOME = '#home'
// How far the softening behind the open menu reaches from the screen's edge, as a multiple of the menu's width, and
// in how many rings it is laid on.
const SPREAD = 2.5
const RINGS = 5
// Wide enough that a page's column (48rem, centred) clears the bar and a kept level at its widest (18rem).
const KEEP_FROM = '(min-width: 90rem)'
// How long the menu waits, after the last thing done in it, before it moves on by itself, in milliseconds.
const ADVANCE = 2000

/** Whether the media query matches; false while drawn on the server. */
function useMedia(query: string) {
  return useSyncExternalStore(
    changed => {
      const list = matchMedia(query)
      list.addEventListener('change', changed)
      return () => list.removeEventListener('change', changed)
    },
    () => matchMedia(query).matches,
    () => false,
  )
}

/** Whether the command key is held: ⌘ on Apple's systems, Ctrl elsewhere. On a Mac, Ctrl must not count, because a
 * trackpad pinch arrives as a scroll with Ctrl held. */
export const withCommand = (e: { metaKey: boolean; ctrlKey: boolean }) => (/Mac|iP(hone|ad|od)/.test(navigator.platform) ? e.metaKey : e.ctrlKey)

function NodeIcon({ name, className }: { name: string | undefined; className?: string }) {
  if (!name || !(name in dynamicIconImports)) return <Package aria-hidden data-missing className={className} />
  return <DynamicIcon aria-hidden name={name as IconName} className={className} />
}

type WheelProps = {
  /** The id of the entry the wheel rests on. Each entry is an `<li>` carrying its id as `data-id`. */
  rest: string | undefined
  /** Called when scrolling has brought another entry to rest in the middle. */
  onRest?: (id: string) => void
  /** Called when the wheel is turned or touched. */
  onUse?: () => void
  /** The wheel the command key's scrolling turns: its lens is at full strength. */
  current?: boolean
  /** Which layer of the menu this wheel is, carried as `data-layer`: 0 is the bar. */
  layer: number
  label: string
  className?: string
  /** Sizes the lens around the entry in the middle. `--rest` is that entry's box (its `.turn`) along the wheel,
   * `--rest-across` across it, and `--rest-over` how far the box reaches past the entry's place on each side. */
  lens?: string
  /** Stands in the middle row where the entries' words begin (`data-beside`): the entry resting there moves aside
   * for it. */
  beside?: ReactNode
  children: ReactNode
}

/** An upright list that fades at both ends, turns its entries away from the middle like the face of a wheel, and
 * always rests with one entry in the middle: that entry carries `data-rest` and sits in the lens. The scroll wheel
 * and trackpad glide it: each input moves where it is headed and it eases there, then on to the nearest entry.
 * Touch scrolls it natively, snapping to entries. It jumps to `rest` when it first shows and glides there when
 * `rest` changes. Sideways scrolling is left to whatever it sits in. It is one stop for the Tab key, the entry it
 * rests on, and Up, Down, Home and End turn it. Scrolling over what stands `beside` it turns it too. */
export function Wheel({ rest, onRest, onUse, current, layer, label, className, lens, beside, children }: WheelProps) {
  const list = useRef<HTMLUListElement>(null)
  const go = useRef<(id: string | undefined) => void>(undefined)
  const tell = useEffectEvent((id: string) => onRest?.(id))
  const used = useEffectEvent(() => onUse?.())

  // Laid out before the browser draws, so a wheel first shows resting where it should, and an arriving level's
  // echoes take the measure of its lens there.
  useLayoutEffect(() => {
    const el = list.current!
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const entries = () => [...el.children] as HTMLElement[]
    const move = (to: number) => el.scrollTo({ top: to, behavior: 'instant' })
    /** Where the list is scrolled to when `entry` is in the middle. */
    const spot = (entry: HTMLElement) => entry.offsetTop + entry.offsetHeight / 2 - el.clientHeight / 2
    const nearest = (to: number) => entries().reduce((a, b) => (Math.abs(spot(b) - to) < Math.abs(spot(a) - to) ? b : a))

    let at = el.scrollTop
    let to = at
    let frame = 0
    let last = 0
    let idle: ReturnType<typeof setTimeout> | undefined
    let settle: ReturnType<typeof setTimeout> | undefined
    // Led: gliding to the entry it was given, which is nothing to tell. Told: the entry its owner knows it rests on.
    let led = false
    let told: string | undefined
    let shown: string | undefined
    let first = true
    // Turned: when someone last turned the wheel (a wheel, a trackpad or a finger), or it last moved on from such a
    // turn, as a touch's flick does. Only a turn is told. The browser also moves a list on its own, as Safari does
    // when it snaps one again after the page's layout changes (most of all a hidden bar's, with no width); a wheel
    // moved that way goes back to the entry it was told it rests on.
    let turned = -Infinity
    let touching = false
    const turning = () => touching || performance.now() - turned < TURNING

    /** An entry's own box: the `.turn` in it, which may be larger than the entry's place in the list. */
    const boxOf = (entry: HTMLElement) => entry.querySelector<HTMLElement>(':scope > .turn') ?? entry
    const fit = (entry: HTMLElement) => {
      const box = boxOf(entry)
      const frame = el.parentElement!.style
      frame.setProperty('--rest', `${box.offsetHeight}px`)
      frame.setProperty('--rest-across', `${box.offsetWidth}px`)
      frame.setProperty('--rest-over', `${Math.max(0, (box.offsetHeight - entry.offsetHeight) / 2)}px`)
    }
    const mark = () => {
      const entry = nearest(el.scrollTop)
      if (entry.dataset.id !== shown) {
        // The wheel is one stop for the Tab key: the entry it rests on.
        for (const other of entries()) {
          other.toggleAttribute('data-rest', other === entry)
          const control = boxOf(other)
          if (control.matches('a, button')) control.tabIndex = other === entry ? 0 : -1
        }
        shown = entry.dataset.id
        fit(entry)
      }
      clearTimeout(settle)
      if (led || shown === told) return
      settle = setTimeout(() => {
        if (shown === undefined || shown === told) return
        if (!turning()) {
          const back = entries().find(e => e.dataset.id === told)
          if (back) move((at = to = spot(back)))
          return
        }
        told = shown
        tell(shown)
      }, SETTLE)
    }
    const stop = () => {
      cancelAnimationFrame(frame)
      frame = 0
      led = false
      el.removeAttribute('data-gliding')
    }
    const tick = (now: number) => {
      at = calm ? to : at + (to - at) * (1 - Math.exp(-Math.min(now - last, 50) / EASE))
      if (Math.abs(to - at) < 0.5) at = to
      last = now
      move(at)
      if (at !== to) frame = requestAnimationFrame(tick)
      else if (idle) frame = 0
      else {
        stop()
        mark()
      }
    }
    const glide = () => {
      if (frame) return
      el.setAttribute('data-gliding', '')
      last = performance.now()
      frame = requestAnimationFrame(tick)
    }

    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      e.preventDefault()
      e.stopPropagation()
      used()
      turned = performance.now()
      const all = entries()
      if (!frame && !idle) at = to = el.scrollTop
      led = false
      to = Math.max(spot(all[0]), Math.min(spot(all.at(-1)!), to + e.deltaY * (e.deltaMode === 1 ? 16 : 1)))
      glide()
      clearTimeout(idle)
      idle = setTimeout(() => {
        idle = undefined
        to = spot(nearest(to))
        glide()
      }, IDLE)
    }
    const onTouch = () => {
      used()
      touching = true
      clearTimeout(idle)
      idle = undefined
      stop()
    }
    const onLift = () => {
      touching = false
      turned = performance.now()
    }
    const onScrolled = () => {
      if (!frame && !idle) at = to = el.scrollTop
      if (turning()) turned = performance.now()
      mark()
    }

    go.current = id => {
      const entry = entries().find(e => e.dataset.id === id)
      if (!entry) return
      told = id
      clearTimeout(idle)
      idle = undefined
      if (first) {
        first = false
        at = to = spot(entry)
        move(at)
        return mark()
      }
      if (nearest(frame ? to : el.scrollTop) === entry) return
      if (!frame) at = el.scrollTop
      to = spot(entry)
      led = true
      glide()
    }

    /** Up and Down turn the wheel by one entry, Home and End to its first and last, gliding as a scroll does. Focus
     * moves with it, and the owner is told at once: a key is a choice, with no settling to wait for. */
    const steps: Record<string, number> = { ArrowUp: -1, ArrowDown: 1, Home: -Infinity, End: Infinity }
    const onKey = (e: KeyboardEvent) => {
      const step = steps[e.key]
      if (step === undefined || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return
      const all = entries()
      const at = all.findIndex(entry => entry.contains(e.target as Node))
      if (at < 0) return
      e.preventDefault()
      const to = all[Math.max(0, Math.min(all.length - 1, at + step))]
      if (to === all[at] || !to.dataset.id) return
      used()
      boxOf(to).focus({ preventScroll: true })
      go.current?.(to.dataset.id)
      tell(to.dataset.id)
    }

    // An entry's box may change size, as one that opens while it rests in the middle does; the lens follows it.
    const sizes = new ResizeObserver(() => {
      const entry = entries().find(e => e.dataset.id === shown)
      if (entry) fit(entry)
    })
    for (const entry of entries()) sizes.observe(boxOf(entry))

    // Scrolling turns the wheel anywhere over it, over what stands beside its middle entry too.
    const whole = el.parentElement!
    whole.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('touchstart', onTouch, { passive: true })
    el.addEventListener('touchend', onLift, { passive: true })
    el.addEventListener('touchcancel', onLift, { passive: true })
    el.addEventListener('scroll', onScrolled, { passive: true })
    el.addEventListener('keydown', onKey)
    return () => {
      el.removeEventListener('keydown', onKey)
      whole.removeEventListener('wheel', onWheel)
      el.removeEventListener('touchstart', onTouch)
      el.removeEventListener('touchend', onLift)
      el.removeEventListener('touchcancel', onLift)
      el.removeEventListener('scroll', onScrolled)
      sizes.disconnect()
      clearTimeout(idle)
      clearTimeout(settle)
      stop()
    }
  }, [])

  useLayoutEffect(() => go.current?.(rest), [rest])

  return (
    <div data-current={current || undefined} data-layer={layer} data-beside={beside ? '' : undefined} className={cn('relative', className)}>
      <span aria-hidden className={cn('lens', lens)} />
      <ul ref={list} aria-label={label} className="wheel size-full">
        {children}
      </ul>
      {beside && <div className="absolute top-1/2 left-(--control-padding) z-10 -translate-y-1/2">{beside}</div>}
    </div>
  )
}

const middle = (nodes: readonly WheelNode[]): WheelNode | undefined => nodes[(nodes.length - 1) >> 1]

/** A menu lying over the left edge of the page, with no ground of its own: the page behind it is blurred and dimmed
 * within a curve. It is a bar of icons, and beside it the wheels of the entry the bar rests on, opened one level at
 * a time. Every wheel rests with one entry in its middle, and the level of the entry in focus opens beside it: an
 * entry that holds more opens its level when it is pressed or a wheel is turned to it, in place of the levels after
 * it. Left alone for `ADVANCE`, the menu moves on by itself: a wheel resting on its card turns to its first entry,
 * and an entry that holds more opens its level, until an item is reached. The first entry of a bar entry's wheel is
 * its card: its name, which opens to say what it is while the wheel rests on it. Blue is its one colour, and two
 * states show on every level: in focus (inside the lens, a blue outline in the middle, stronger on the current layer)
 * and selected (the way to the item on screen in blue, the item itself filled with it). Each layer arrives from the
 * left, its lens trailing echoes that merge into it: the bar on the first show, each level as it opens. A level
 * keeps three echo steps clear on its left for them.
 *
 * Closed, the menu is its menu button and, on a screen wide enough (`keepFrom`), the level of the item on screen,
 * which is where you are. The button stands in that level's middle row, at its left where its entries line up, and
 * the entry resting in the middle moves aside to stand beside it; turning the wheel brings another entry beside it.
 * On a narrower screen, where that level would cover the page, the button stands alone at the left edge, in the
 * middle row. Pressing it opens the menu, every level down to the item on screen (with none on screen, the first
 * level of the entry the bar rests on), and the bar takes its place: the open menu has no button. Pointing at the
 * menu opens nothing and moves nothing. Pressing an icon opens its first level, or closes the menu. Pressing an item
 * goes to it and closes the menu. Open, the menu stays until it is closed: by Escape, a press on the page beside it,
 * or going somewhere. With `home`, the bar's first entry is a house: the bar rests on it on the home page, turning to
 * it closes the levels, and pressing it, or letting go of the command key on it, goes to the home page and closes
 * the menu.
 *
 * From anywhere on the screen, scrolling with the command key held turns the current layer (the bar or one of the
 * wheels; its lens is the strong one), and with shift as well it moves to the next or the previous layer. Letting
 * go of the command key, or Enter, goes to the item the wheels rest on; Escape closes the levels and goes nowhere.
 *
 * With the keyboard, each layer is one stop for the Tab key, the entry it rests on. Up and Down turn it, Home and End
 * to its ends, and Left and Right move to the layer before or after it; Right opens the level of an entry that holds
 * more when it is not open yet, from the bar of a closed menu too.
 * Enter presses the entry in focus.
 *
 * It lies over the nearest positioned box, which takes the `wheel-room` class for the menu's measures; `--bar` is
 * the room pages keep clear at the left edge, where the closed menu's button stands. */
export function WheelMenu({ tree, selected, onGo, link, home, onSearch, anywhere = true, keepFrom = KEEP_FROM, held = false, label = 'Packages', className }: Props) {
  const root = useRef<HTMLElement>(null)
  const levels = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState(false)
  // The entries the wheels were turned to, while the item on screen is still the one they were turned from.
  const [turned, setTurned] = useState<{ from: readonly WheelNode[]; to: readonly WheelNode[] }>()
  // The layer last turned: 0 is the bar, then one per wheel. Until one is turned, it is the deepest.
  const [layer, setLayer] = useState<number>()
  // How many levels are open: one when an icon is pressed, then one more for each entry in focus that holds more.
  const [depth, setDepth] = useState(1)
  // When something was last done in the menu, for moving on by itself, and whether a card was turned to on purpose,
  // which the menu then leaves alone.
  const used = useRef(0)
  const use = () => (used.current = performance.now())
  const cardChosen = useRef(false)
  const stepping = useRef<{ done: boolean; timer?: ReturnType<typeof setTimeout> }>({ done: false })
  // Whether the levels are being turned with the command key held, so that letting go of it goes to the item.
  const commanding = useRef(false)

  // The entries the wheels rest on, from the bar down. It ends at a bar entry when that entry's wheel rests on its card.
  const path = turned?.from === selected ? turned.to : selected
  const parents = path.filter(node => !node.href)
  // On the home page, a bar with a home entry rests on it: no package is first.
  const first = path[0] ?? (home ? undefined : middle(tree))
  const opened = Math.min(depth, parents.length)
  const current = open ? Math.min(layer ?? opened, opened) : 0
  // The level holding the item on screen, the one kept when the menu is closed on a screen with room for it.
  const roomy = useMedia(keepFrom)
  const here = roomy && selected.at(-1)?.href ? selected.length - 2 : -1
  const shown = open ? parents.slice(0, opened).map((_, level) => level) : here >= 0 ? [here] : []
  // The bar shows only while the menu is open: closed, its button stands in the bar's place.
  const bare = !open

  /** The entries the wheels below `node` rest on: the way to the item on screen where it leads there; else a bar
   * entry's card, and each deeper wheel's first entry. */
  const below = (node: WheelNode, level: number): WheelNode[] => {
    const next = selected[level] === node ? selected[level + 1] : level > 0 ? node.children[0] : undefined
    return next ? [next, ...below(next, level + 1)] : []
  }
  const turnTo = (to: readonly WheelNode[]) => {
    if (to.length !== path.length || to.some((node, i) => node !== path[i])) setTurned({ from: selected, to })
  }
  const restOn = (level: number, node: WheelNode) => turnTo([...path.slice(0, level), node, ...below(node, level)])
  /** On a narrow screen, where the open levels may not all fit beside the bar, slides them the least way that shows
   * the level at `level` whole, once a level just added is drawn. It is measured where it is laid out, not where it
   * is drawn while it arrives. */
  const slideTo = (level: number | 'last', behavior: ScrollBehavior) => {
    const row = levels.current
    const all = row?.querySelectorAll<HTMLElement>(':scope > [data-level]')
    const shown = all?.[level === 'last' ? all.length - 1 : level]
    if (!row || !shown) return
    // The row reaches under the bar by its left padding, which no level is shown in.
    const under = parseFloat(getComputedStyle(row).paddingLeft) || 0
    const start = shown.offsetLeft - under
    const end = start + shown.offsetWidth
    const room = row.clientWidth - under
    const left = Math.min(start, end > row.scrollLeft + room ? end - room : Math.min(row.scrollLeft, start))
    if (left !== row.scrollLeft) row.scrollTo({ left, behavior })
  }
  const reveal = (level: number) => requestAnimationFrame(() => slideTo(level, 'smooth'))
  /** Pressing an entry that holds more opens its level beside it, and makes that level the current one. */
  const enter = (level: number, node: WheelNode) => {
    use()
    restOn(level + 1, node)
    setDepth(level + 2)
    setLayer(level + 2)
    reveal(level + 1)
  }
  const holdsMore = (node: WheelNode) => !node.href && node.children.length > 0
  /** Turning the wheel at `level` to `node` puts its level, if it holds more, in place of the wheels after it. */
  const turn = (level: number, node: WheelNode) => {
    if (node === path[level + 1]) return
    use()
    restOn(level + 1, node)
    setDepth(holdsMore(node) ? level + 2 : level + 1)
    if (holdsMore(node)) reveal(level + 1)
  }
  /** Moves on by itself: the deepest wheel, resting on its card, turns to its first entry; resting on an entry that
   * holds more, it opens that entry's level. */
  const advance = useEffectEvent(() => {
    const parent = path[opened - 1]
    const resting = path[opened]
    if (!parent) return
    if (!resting) {
      const next = parent.children[0]
      if (cardChosen.current || !next) return
      restOn(opened, next)
      if (holdsMore(next)) setDepth(opened + 1)
    } else if (holdsMore(resting)) setDepth(opened + 1)
    else return
    setLayer(undefined)
    reveal(opened)
  })
  useEffect(() => {
    if (!open) return
    use()
    let wait: ReturnType<typeof setTimeout>
    const check = () => {
      const left = ADVANCE - (performance.now() - used.current)
      if (left > 0) wait = setTimeout(check, left)
      else advance()
    }
    wait = setTimeout(check, ADVANCE)
    return () => clearTimeout(wait)
  }, [open, path, opened])

  // Every layer arrives once when the menu first shows, which is when it is first let go, and each level again as it
  // opens. Laid out before the browser draws, so a menu let go is never seen at rest before it arrives.
  const arrived = useRef(false)
  useLayoutEffect(() => {
    if (held || arrived.current) return
    arrived.current = true
    arriveAll(root.current!)
  }, [held])
  useEffect(() => watchArrivals(root.current!), [])
  // The softening behind the menu follows its size, which changes as levels open and close.
  useEffect(() => {
    const nav = root.current!
    const sized = new ResizeObserver(() => nav.style.setProperty('--nav-x', `${nav.offsetWidth}px`))
    sized.observe(nav)
    return () => sized.disconnect()
  }, [])
  useEffect(() => {
    if (open) slideTo('last', 'instant')
  }, [open])
  // The menu button is there only while the menu is closed. Focus in the menu moves with it: from the button, to the
  // entry the deepest open wheel rests on, as the menu opens, and back to the button as it closes.
  const refocus = useRef(false)
  const within = () => !!root.current?.contains(document.activeElement)
  useLayoutEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    const to = open ? `[data-layer="${current}"] > ul > [data-rest] > .turn` : 'button[data-menu]'
    root.current?.querySelector<HTMLElement>(to)?.focus({ preventScroll: true })
  }, [open])
  const close = () => {
    if (open) refocus.current = within()
    commanding.current = false
    setOpen(false)
    setTurned(undefined)
    setLayer(undefined)
    setDepth(1)
    cardChosen.current = false
  }
  /** Opens every level down to the item on screen, resting each wheel on the way to it, or to the entry the kept
   * level was turned to while the menu was closed. */
  const expand = () => {
    if (open || !selected.length) return
    cardChosen.current = false
    setLayer(undefined)
    setDepth(Math.max(1, parents.length))
    setOpen(true)
  }
  const toggle = (entry: WheelNode) => {
    if (open && entry === path[0]) return close()
    cardChosen.current = false
    restOn(0, entry)
    setDepth(1)
    setOpen(true)
  }
  /** The menu button: opens every level down to the item on screen, or with none on screen the first level of the
   * entry the bar rests on. */
  const pressMenu = () => {
    refocus.current = within()
    if (selected.length) return expand()
    const entry = first ?? tree[0]
    if (entry) toggle(entry)
  }
  /** Goes to the item the wheels rest on. The current layer is read as it stands, since a wheel still turning has
   * not yet said where it rests. */
  const go = () => {
    const resting = root.current?.querySelector<HTMLElement>(`[data-layer="${current}"] > ul > [data-rest]`)?.dataset.id
    if (current === 0 && resting === HOME && home) {
      if (selected.length) onGo(home)
      return close()
    }
    const node = (current === 0 ? tree : path[current - 1]?.children)?.find(entry => entry.id === resting)
    const item = (node && node !== path[current] ? [...path.slice(0, current), node, ...below(node, current)] : path).at(-1)
    if (item?.href && item !== selected.at(-1)) onGo(item.href)
    close()
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape') return close()
    const target = e.target as HTMLElement
    if (e.key !== 'Enter' || root.current?.contains(target) || target.closest('input, textarea, select, [contenteditable], [role=dialog]')) return
    e.preventDefault()
    go()
  })
  useEffect(() => {
    if (!open) return
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open])

  const onCommandScroll = useEffectEvent((e: WheelEvent) => {
    if (!withCommand(e)) return
    e.preventDefault()
    e.stopPropagation()
    commanding.current = true
    // A closed menu opens down to the item on screen, so that its layer is the one turned next.
    if (!open) return selected.length ? expand() : setOpen(true)
    const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX
    if (!e.shiftKey) {
      root.current?.querySelector(`[data-layer="${current}"]`)?.dispatchEvent(new WheelEvent('wheel', { deltaY: delta, deltaMode: e.deltaMode, cancelable: true }))
      return
    }
    const step = stepping.current
    clearTimeout(step.timer)
    step.timer = setTimeout(() => (step.done = false), GESTURE)
    if (step.done || delta === 0) return
    step.done = true
    const to = Math.max(0, Math.min(parents.length, current + Math.sign(delta)))
    if (to > opened) setDepth(to)
    setLayer(to)
    if (to > 0) reveal(to - 1)
  })
  const onCommandUp = useEffectEvent((e: KeyboardEvent) => {
    if (commanding.current && open && !withCommand(e) && (e.key === 'Meta' || e.key === 'Control')) go()
  })
  useEffect(() => {
    if (!anywhere) return
    const forget = () => (commanding.current = false)
    window.addEventListener('wheel', onCommandScroll, { passive: false, capture: true })
    window.addEventListener('keyup', onCommandUp)
    window.addEventListener('blur', forget)
    return () => {
      window.removeEventListener('wheel', onCommandScroll, { capture: true })
      window.removeEventListener('keyup', onCommandUp)
      window.removeEventListener('blur', forget)
    }
  }, [anywhere])

  const Anchor = link ?? 'a'
  /** A plain link goes through `onGo`, unless it is pressed to open elsewhere. Pressing an item closes the menu. */
  const follow = (href: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!link && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
      e.preventDefault()
      onGo(href)
    }
    close()
  }

  const keyOf = (level: number) => path.slice(0, level + 1).map(node => node.id).join(' ')
  /** The wheel of what is inside `parent`, the entry the wheel before it rests on. A bar entry's begins with its card. */
  const wheelOf = (parent: WheelNode, level: number, beside?: ReactNode) => {
    // An entry comes to the middle when the keyboard reaches it, but not while the mouse is pressing it: it would
    // slide from under the cursor before the press is over.
    const reached = (act: () => void) => (e: { currentTarget: HTMLElement }) => {
      if (!e.currentTarget.matches(':focus-visible')) return
      setLayer(level + 1)
      act()
    }
    const toCard = () => {
      use()
      setLayer(level + 1)
      cardChosen.current = true
      turnTo(path.slice(0, level + 1))
      setDepth(level + 1)
    }
    // An entry is one of the things people press, so it takes the design system's control size, in body text.
    const pill =
      'block max-w-full cursor-pointer truncate px-(--control-padding) text-center font-(family-name:--font-text) text-base/(--control-height) font-normal whitespace-nowrap text-muted-foreground outline-none hover:text-sidebar-foreground focus-visible:underline'
    const entry = cn('turn fill [--fill-inset:var(--lens-gap)]', pill)
    return (
      <Wheel
        layer={level + 1}
        current={current === level + 1}
        onUse={() => {
          use()
          setLayer(level + 1)
        }}
        rest={path[level + 1]?.id ?? CARD}
        onRest={id => {
          const node = parent.children.find(child => child.id === id)
          if (node) turn(level, node)
          else toCard()
          reveal(level)
        }}
        label={parent.name}
        className="h-full max-h-(--wheel) w-max max-w-(--level-max) min-w-(--level-min) [--bio:var(--measure)]"
        lens="h-(--rest) w-(--rest-across)"
        beside={beside}
      >
        {level === 0 && (
          <li data-id={CARD} className="relative">
            <span aria-hidden className={cn(pill, 'invisible')}>
              {parent.name}
            </span>
            <button
              type="button"
              data-open={path.length === level + 1 || undefined}
              className={cn('turn card absolute top-1/2 left-0 -translate-y-1/2', pill, 'max-w-none text-left whitespace-normal')}
              onFocus={reached(toCard)}
              onClick={toCard}
            >
              <span className="block whitespace-nowrap">{parent.name}</span>
              <span className="bio">
                <span>
                  <span className="block w-(--bio) pt-1 pb-1.5 font-sans type-caption">
                    {parent.says}
                    {parent.children.length === 0 && ' No items yet.'}
                  </span>
                </span>
              </span>
            </button>
          </li>
        )}
        {parent.children.map(node => (
          <li key={node.id} data-id={node.id}>
            {node.href ? (
              <Anchor
                href={node.href}
                title={node.says}
                aria-description={node.says}
                aria-current={node === selected[level + 1] ? 'page' : undefined}
                className={entry}
                onFocus={reached(() => turn(level, node))}
                onClick={follow(node.href)}
              >
                {node.name}
              </Anchor>
            ) : (
              <button
                type="button"
                title={node.says}
                aria-description={node.says}
                aria-expanded={open && node === path[level + 1]}
                aria-current={node === selected[level + 1] ? 'true' : undefined}
                className={entry}
                onFocus={reached(() => turn(level, node))}
                onClick={() => enter(level, node)}
              >
                {node.name}
              </button>
            )}
          </li>
        ))}
      </Wheel>
    )
  }

  // The closed menu's button: an icon like the bar's, outlined round with the lens's line, as tall as the entry
  // resting beside it. It stands in the bar's place, in the middle row.
  const menuButton = (
    <Button
      variant="ghost"
      size="icon"
      aria-label="Menu"
      aria-expanded={false}
      data-menu
      className="cursor-pointer rounded-full border-ring text-muted-foreground hover:bg-transparent hover:text-sidebar-foreground dark:hover:bg-transparent"
      onClick={pressMenu}
    >
      <Menu className="size-5" />
    </Button>
  )
  // Closed on a screen with room for it, the level of the item on screen is kept, and the button stands in it.
  const kept = !open && here >= 0

  const icons = 'calc(var(--wheel) / 2)'
  const reach = { '--reach-x': `calc(var(--nav-x) * ${open ? SPREAD : 1})`, '--reach-y': open ? '60dvh' : icons } as CSSProperties

  return (
    <>
      {open && <div aria-hidden className="absolute inset-0 z-10" onClick={close} />}
      <nav
        ref={root}
        aria-label={label}
        data-open={open || undefined}
        inert={held || undefined}
        className={cn('absolute inset-y-0 left-0 z-20 flex', held && 'invisible', className)}
        onBlur={e => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && close()}
        onKeyDown={e => {
          if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return
          const from = (e.target as HTMLElement).closest<HTMLElement>('[data-layer]')
          if (!from) return
          e.preventDefault()
          const to = Number(from.dataset.layer) + (e.key === 'ArrowRight' ? 1 : -1)
          const resting = () => root.current?.querySelector<HTMLElement>(`[data-layer="${to}"] > ul > [data-rest] > .turn`)
          use()
          const control = resting()
          if (!control) {
            // Right opens the level of the entry the wheel rests on, when it holds more: from the bar of a closed
            // menu, or before the menu has moved on to it by itself.
            const node = to === 1 ? first : path[to - 1]
            if (e.key !== 'ArrowRight' || !node || (to === 1 ? open : !holdsMore(node))) return
            if (to === 1) toggle(node)
            else enter(to - 2, node)
            requestAnimationFrame(() => requestAnimationFrame(() => resting()?.focus({ preventScroll: true })))
            return
          }
          setLayer(to)
          control.focus({ preventScroll: true })
          if (to > 0) reveal(to - 1)
        }}
      >
        <span aria-hidden className="glass" style={reach}>
          {Array.from({ length: RINGS }, (_, ring) => (
            <span key={ring} />
          ))}
        </span>
        {/* Closed with no level kept, the button stands alone in the bar's place, in the middle row. */}
        {!open && !kept && (
          <div data-handle className="relative z-10 grid h-full w-(--bar) shrink-0 place-items-center">
            {menuButton}
          </div>
        )}
        {onSearch && (
          <div data-handle className="absolute bottom-2 left-0 z-20 grid w-(--bar) place-items-center">
            <Button variant="ghost" size="icon" aria-label="Search" onClick={onSearch}>
              <Search />
            </Button>
          </div>
        )}
        <div
          inert={bare}
          data-bar
          data-bare={bare || undefined}
          className={cn('relative z-10 flex h-full shrink-0 flex-col items-center overflow-hidden transition-[width,opacity] duration-(--time-quick) ease-(--ease-out) motion-reduce:transition-none', bare ? 'w-0 opacity-0' : 'w-(--bar)')}
        >
          <Wheel
            layer={0}
            current={current === 0}
            onUse={() => {
              use()
              setLayer(0)
            }}
            rest={first?.id ?? HOME}
            onRest={id => {
              if (id === HOME) {
                // Home holds no level: turning to it closes the levels the bar had open.
                if (path.length) turnTo([])
                setDepth(1)
                return
              }
              const entry = tree.find(node => node.id === id)
              if (!entry || entry === path[0]) return
              cardChosen.current = false
              restOn(0, entry)
              setDepth(1)
              setOpen(true)
            }}
            label={label}
            className="m-auto h-full max-h-(--wheel) w-full"
            lens="size-[calc(var(--control-height)+2*var(--lens-gap))]"
          >
            {home && (
              <li data-id={HOME} className="grid size-(--bar) place-items-center">
                <Button asChild variant="ghost" size="icon" className="turn fill cursor-pointer text-muted-foreground hover:bg-transparent dark:hover:bg-transparent">
                  <Anchor
                    href={home}
                    aria-label="Home"
                    aria-current={selected.length ? undefined : 'page'}
                    onClick={e => {
                      if (!link && !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)) {
                        e.preventDefault()
                        onGo(home)
                      }
                      close()
                    }}
                  >
                    <House className="size-5" />
                  </Anchor>
                </Button>
              </li>
            )}
            {tree.map(entry => (
              <li key={entry.id} data-id={entry.id} className="grid size-(--bar) place-items-center">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={entry.name}
                  aria-description={entry.says}
                  aria-expanded={open && entry === first}
                  aria-current={entry === selected[0] ? 'true' : undefined}
                  className="turn fill cursor-pointer text-muted-foreground hover:bg-transparent aria-expanded:bg-transparent dark:hover:bg-transparent"
                  onClick={() => toggle(entry)}
                >
                  <NodeIcon name={entry.icon} className="size-5" />
                </Button>
              </li>
            ))}
          </Wheel>
        </div>

        {shown.length > 0 && (
          <div ref={levels} data-levels className="relative -ml-(--echo-reach) flex h-full max-w-[calc(100vw-var(--bar)+var(--echo-reach))] flex-row overflow-auto pl-(--echo-reach) [scrollbar-width:none]">
            {shown.map(level => (
              <div key={keyOf(level)} data-level className={cn('flex h-full shrink-0 items-center appear-in pl-[calc(var(--echo-step)*3)]', !open && 'max-w-[calc((100vw-var(--bar))/2)] lg:max-w-(--level-max)')}>
                {wheelOf(open ? parents[level] : selected[level], level, kept ? menuButton : undefined)}
              </div>
            ))}
          </div>
        )}
      </nav>
    </>
  )
}
