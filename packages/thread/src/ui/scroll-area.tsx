"use client"

import * as React from "react"
import { cn } from "cn"
import { ScrollArea as ScrollAreaPrimitive } from "radix-ui"
import { calm, ms } from "@brgv/thread/lib/arrive"
import { feel, follow, slowAt, strength } from "@brgv/thread/lib/echo"

/** How a scroll area's bar looks. Each one left out is taken from the scroll area around it, or else the design
 * system's own, the first value given. */
type Look = {
  /** What fills the thumb's outline: hatch lines as in the main logo, the whole blend, or nothing. */
  thumb?: "hatched" | "filled" | "outlined"
  /** Where the blend lies: along the bar, so the thumb shows the colours of where it is, or fixed on the thumb, which
   * keeps the whole blend wherever it goes. */
  blend?: "along" | "fixed"
  /** A soft glow of the outline, as the logo has. On if left out. */
  glow?: boolean
  /** How many echoes trail the thumb while it moves; 0 for none. 5 if left out. */
  echoes?: number
  /** Whether each echo further back is thinner and softer, as the menu's are; otherwise all have the thumb's line. On
   * if left out. */
  taper?: boolean
  /** The bar's thickness, in px. 12 if left out. */
  thickness?: number
  /** The thumb's outline, in px. 2 if left out. */
  line?: number
}

const LookContext = React.createContext<Look>({})

/** How long the bar stays after scrolling stops, in ms, before its thumb closes up the way the box was last scrolled
 * (`--scroll-shrink`): none, so it closes as soon as scrolling stops. It shows only while its box scrolls (or while the
 * pointer is on the bar itself, to drag it). */
const SCROLL_HIDE = 0

/** How long a box goes without a scroll before scrolling counts as stopped, in ms: Radix's own wait, which the bar on a
 * box of its own (`ScrollBarOn`) keeps too, so a scroll's events, a frame apart, read as one. */
const SCROLL_END = 100

/** The look given here over the one around it: what is left out is kept. */
function useLook(own: Look) {
  const around = React.useContext(LookContext)
  const given = Object.fromEntries(Object.entries(own).filter(([, value]) => value !== undefined))
  return { ...around, ...given } as Look
}

function ScrollArea({
  className,
  children,
  type = "scroll",
  scrollHideDelay = SCROLL_HIDE,
  thumb,
  blend,
  glow,
  echoes,
  taper,
  thickness,
  line,
  viewport,
  ...props
}: React.ComponentProps<typeof ScrollAreaPrimitive.Root> &
  Look & {
    /** Props for the box that scrolls, such as a `ref` to read or set where it is scrolled to, or a role and label. */
    viewport?: React.ComponentProps<typeof ScrollAreaPrimitive.Viewport> & { [data: `data-${string}`]: unknown }
  }) {
  const look = useLook({ thumb, blend, glow, echoes, taper, thickness, line })
  return (
    <LookContext.Provider value={look}>
      <ScrollAreaPrimitive.Root
        data-slot="scroll-area"
        type={type}
        scrollHideDelay={scrollHideDelay}
        className={cn("relative", className)}
        {...props}
      >
        <ScrollAreaPrimitive.Viewport
          data-slot="scroll-area-viewport"
          {...viewport}
          className={cn("size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-1", viewport?.className)}
        >
          {children}
        </ScrollAreaPrimitive.Viewport>
        <ScrollBar />
        <ScrollAreaPrimitive.Corner />
      </ScrollAreaPrimitive.Root>
    </LookContext.Provider>
  )
}

// An echo this close to the thumb, in px, has merged into it.
const MERGED = 0.25

// How many echoes trail the thumb when its look does not say.
const ECHOES = 5

// The shortest a thumb of a bar on a box of its own (`ScrollBarOn`) is drawn, in px.
const SHORTEST = 18

/** The longest a thumb is drawn, in px (`--scroll-thumb-max`). With little to scroll a thumb would fill most of its
 * bar; past this it is drawn this long and travels the rest of the bar instead. */
const LONGEST = 80

/** The thumb's longest length on `track`, in px. */
const longestOn = (track: HTMLElement) => parseFloat(getComputedStyle(track).getPropertyValue("--scroll-thumb-max")) || LONGEST

/** How far `box` is scrolled, from 0 at the start to 1 at the end. */
const progressOf = (box: HTMLElement, upright: boolean) => {
  const range = upright ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth
  return range > 0 ? Math.min(1, Math.abs(upright ? box.scrollTop : box.scrollLeft) / range) : 0
}

/** A press on a bar: dragging its thumb (`shape`, the part drawn) moves `box` as far as it moves the thumb, and a press
 * beside the thumb first jumps there. The drawn thumb may be shorter than the room the bar keeps for it, so the rate
 * comes from the drawn one. */
function pressBar(event: React.PointerEvent<HTMLElement>, box: HTMLElement, track: HTMLElement, shape: HTMLElement, upright: boolean) {
  if (event.button !== 0) return
  event.preventDefault()
  const pick = (e: { clientX: number; clientY: number }) => (upright ? e.clientY : e.clientX)
  const range = upright ? box.scrollHeight - box.clientHeight : box.scrollWidth - box.clientWidth
  const pad = parseFloat(getComputedStyle(track)[upright ? "paddingTop" : "paddingLeft"]) || 0
  const size = upright ? shape.offsetHeight : shape.offsetWidth
  const length = (upright ? track.clientHeight : track.clientWidth) - pad * 2
  const rate = range / Math.max(1, length - size)
  const key = upright ? "scrollTop" : "scrollLeft"
  if (!shape.contains(event.target as Node)) {
    const rect = shape.getBoundingClientRect()
    box[key] += (pick(event) - (upright ? rect.top + rect.height / 2 : rect.left + rect.width / 2)) * rate
  }
  const from = pick(event)
  const start = box[key]
  const el = event.currentTarget
  el.setPointerCapture(event.pointerId)
  const move = (e: PointerEvent) => {
    box[key] = start + (pick(e) - from) * rate
  }
  const up = () => {
    el.removeEventListener("pointermove", move)
    el.removeEventListener("pointerup", up)
    el.removeEventListener("pointercancel", up)
  }
  el.addEventListener("pointermove", move)
  el.addEventListener("pointerup", up)
  el.addEventListener("pointercancel", up)
}

/** Where `box`'s scroll events arrive: the window, when the box is the page itself (`document.scrollingElement`). */
const scrollTarget = (box: HTMLElement): HTMLElement | Window => (box === document.scrollingElement ? window : box)

/** A time on `el` in ms, whether the browser gives it in `ms` or `s`. */
const timeOn = (el: HTMLElement, name: string, or: number) => {
  const value = getComputedStyle(el).getPropertyValue(name).trim()
  return value ? parseFloat(value) * (value.endsWith("ms") ? 1 : 1000) : or
}

/** Where each box that scrolls was last seen scrolled to (`progressOf`), and the way it was going: 1 on towards its
 * end, -1 back. A bar is put on the screen by the scroll that shows it, so it reads from here which way that went. */
const lastAt = new WeakMap<HTMLElement, number>()
const lastWay = new WeakMap<HTMLElement, number>()

/** Moves a bar's echoes while what it scrolls moves (see `ScrollBar`): `track` is the bar, `shape` its thumb, and
 * `find` gives, from the bar, the box that scrolls.
 *
 * It also opens and closes the thumb, the way the box is scrolled, by trimming it from one end (`--cut-start`,
 * `--cut-end`). When the bar shows (`data-state`), the thumb springs out from its front edge, the way the scroll goes,
 * its tail growing back, fast at first and slowing as it reaches its length. When it hides, it closes up the same way, as a stretched spring
 * snaps shut: its back edge, slow at first and quicker as it goes, runs on to its front edge, its echoes trailing that
 * edge and closing up after it. */
function useEchoes(
  track: HTMLElement | null,
  shape: HTMLElement | null,
  orientation: "vertical" | "horizontal",
  count: number,
  tapered: React.RefObject<boolean>,
  find: (track: HTMLElement) => HTMLElement | null | undefined
) {
  // Before the bar is first painted, so a thumb that opens is never seen whole first.
  React.useLayoutEffect(() => {
    const viewport = track && find(track)
    if (!track || !shape || !viewport) return
    const upright = orientation === "vertical"
    const sheets = [...track.querySelectorAll<HTMLElement>(':scope > [data-slot="scroll-area-echo"]')]
    const step = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--echo-step")) || 7

    /** Where the thumb is along the bar, and across it, in the bar's own px from its edge, also when it is drawn
     * larger or smaller (zoomed or scaled) than it is laid out. */
    const place = () => {
      const [b, t] = [track.getBoundingClientRect(), shape.getBoundingClientRect()]
      const scale = (upright ? b.height / track.offsetHeight : b.width / track.offsetWidth) || 1
      const [along, over] = upright ? [t.top - b.top, t.left - b.left] : [t.left - b.left, t.top - b.top]
      return [along / scale, over / scale]
    }
    // Where the drawn thumb lies in the room the bar keeps for it, when that is longer (`LONGEST`).
    const carrier = shape.parentElement
    const lay = () => carrier?.style.setProperty("--along", String(progressOf(viewport, upright)))
    // The blend spans the whole bar, so each part shows the colours of where it is.
    const measure = () => {
      lay()
      track.style.setProperty("--track", `${upright ? track.clientHeight : track.clientWidth}px`)
      shape.style.setProperty("--at", `${place()[0]}px`)
    }

    let frame = 0
    let last = 0
    // Where the thumb was when it last stood still, and its echoes, worked out afresh each time it starts to move.
    let rested = 0
    let before = NaN
    let follower = follow({ count: 0, rope: 1, settle: 1 })
    const fresh = () => follow({ count: sheets.length, rope: step * feel.stretch, settle: ms("--time-settle") })

    // The way the box was last scrolled, kept from the scroll that put the bar on the screen.
    const was = lastAt.get(viewport)
    let way = lastWay.get(viewport) ?? 1
    const seen = () => {
      const now = progressOf(viewport, upright)
      const then = lastAt.get(viewport)
      if (then !== undefined && now !== then) lastWay.set(viewport, (way = now > then ? 1 : -1))
      lastAt.set(viewport, now)
    }
    if (was !== undefined) seen()
    else lastAt.set(viewport, progressOf(viewport, upright))

    // How much is trimmed from each end, in px; the thumb's whole length; the edge that moves (1 its start, -1 its
    // end, 0 none); and the trim it is on its way to, how far there, and how long it takes, in ms.
    let cuts = { start: 0, end: 0 }
    let whole = 0
    let edge = 0
    let tween: { from: typeof cuts; to: typeof cuts; done: number; time: number; ease: (t: number) => number } | null = null
    let shown = true
    // Closed right up, so it next opens from whichever end the scroll then comes from.
    let shut = false
    const lengthOf = () => (upright ? shape.offsetHeight : shape.offsetWidth)
    // Its length untrimmed: the room the bar keeps for it, up to the longest it is drawn.
    const full = () => Math.min(longestOn(track), carrier ? (upright ? carrier.offsetHeight : carrier.offsetWidth) : lengthOf())
    const shrink = () => timeOn(track, "--scroll-shrink", ms("--time-arrive"))
    const trim = (next: typeof cuts) => {
      cuts = next
      shape.style.setProperty("--cut-start", `${cuts.start}px`)
      shape.style.setProperty("--cut-end", `${cuts.end}px`)
      // The last few px fade, so it ends in nothing rather than a dot of outline.
      shape.style.opacity = String(Math.max(0, Math.min(1, (whole - cuts.start - cuts.end) / 6)))
    }
    const untrim = () => {
      cuts = { start: 0, end: 0 }
      shape.style.removeProperty("--cut-start")
      shape.style.removeProperty("--cut-end")
      shape.style.opacity = ""
    }

    const draw = (now: number) => {
      const dt = (last ? Math.min(64, now - last) : 1000 / 60) / slowAt(track)
      last = now
      lay()
      if (tween) {
        tween.done += dt
        const { from, to, ease } = tween
        const k = ease(Math.min(1, tween.done / tween.time))
        trim({ start: from.start + (to.start - from.start) * k, end: from.end + (to.end - from.end) * k })
      }
      const [start, over] = place()
      const size = lengthOf()
      const thick = upright ? shape.offsetWidth : shape.offsetHeight
      // The edge that moves: while it opens or closes from its end, its far edge.
      const lead = edge < 0 ? start + size : start
      shape.style.setProperty("--at", `${start}px`)
      const gaps = follower.step(lead, dt)
      gaps.forEach((gap, i) => {
        const sheet = sheets[i]
        const depth = (i + 1) / gaps.length
        const trail = lead - gap
        // While it opens or closes, each echo reaches from where the moving edge was to the edge that stays.
        const [at, length] = edge > 0 ? [trail, start + size - trail] : edge < 0 ? [start, trail - start] : [trail, size]
        // Each fades as it closes up on the one before.
        const clear = Math.min(1, Math.abs(gap - (gaps[i - 1] ?? 0)) / (step / 2))
        Object.assign(sheet.style, {
          width: `${upright ? thick : Math.max(0, length)}px`,
          height: `${upright ? Math.max(0, length) : thick}px`,
          transform: upright ? `translate(${over}px, ${at}px)` : `translate(${at}px, ${over}px)`,
          opacity: String(strength(i, gaps.length) * clear * clear * (3 - 2 * clear)),
          filter: tapered.current && feel.blur ? `blur(${feel.blur * depth}px)` : "",
        })
        sheet.style.setProperty("--at", `${at}px`)
        sheet.style.setProperty("--thin", String(tapered.current ? 1 - feel.taper * depth : 1))
      })
      const tweening = tween !== null && tween.done < tween.time
      if (tween && !tweening) {
        tween = null
        shut = !shown
        // Open: from here its echoes trail it whole again, as it scrolls.
        if (shown) {
          untrim()
          edge = 0
          follower = fresh()
          follower.rest(place()[0])
          before = NaN
        }
      }
      const moving = tweening || lead !== before || gaps.some(gap => Math.abs(gap) > MERGED)
      before = lead
      if (moving || tween) frame = requestAnimationFrame(draw)
      else {
        frame = last = 0
        rested = place()[0]
        if (shown) edge = 0
        for (const sheet of sheets) sheet.style.opacity = "0"
      }
    }
    const run = () => {
      if (frame) return
      before = NaN
      frame = requestAnimationFrame(draw)
    }
    // Opens or closes the thumb to `to`, its edge `moves` leading; the whole way takes `--scroll-shrink`.
    const go = (to: typeof cuts, moves: number, ease: (t: number) => number) => {
      const far = Math.abs(to.start - cuts.start) + Math.abs(to.end - cuts.end)
      if (calm() || far < 0.5) {
        tween = null
        shut = !shown
        return shown ? untrim() : trim(to)
      }
      cancelAnimationFrame(frame)
      frame = last = 0
      edge = moves
      tween = { from: cuts, to, done: 0, time: shrink() * Math.min(1, far / Math.max(1, whole)), ease }
      const [start] = place()
      follower = fresh()
      follower.rest(edge < 0 ? start + lengthOf() : start)
      run()
    }
    // A spring let go when stretched: slow at first, fastest as it shuts. Pushed out from shut: fastest at first.
    const snap = (t: number) => 1 - Math.cos((t * Math.PI) / 2)
    const spring = (t: number) => Math.sin((t * Math.PI) / 2)

    const moved = () => {
      seen()
      if (calm() || !sheets.length) return measure()
      lay()
      if (frame) return
      follower = fresh()
      follower.rest(rested)
      run()
    }
    const resized = () => {
      measure()
      if (!frame && !tween) rested = place()[0]
    }
    const open = () => {
      shown = true
      whole = full()
      if (cuts.start + cuts.end === 0) return untrim()
      // Shut: its front edge, the way the scroll goes, stays, and its tail grows out back from it.
      if (shut) trim(way > 0 ? { start: whole, end: 0 } : { start: 0, end: whole })
      shut = false
      go({ start: 0, end: 0 }, cuts.end >= cuts.start ? -1 : 1, spring)
    }
    const close = () => {
      shown = false
      whole = full()
      // It closes on to the end the scroll went towards.
      go(way > 0 ? { start: whole - cuts.end, end: cuts.end } : { start: cuts.start, end: whole - cuts.start }, way, snap)
    }
    const state = () => (track.dataset.state === "hidden" ? close() : open())

    resized()
    whole = full()
    if (track.dataset.state === "hidden") {
      shown = false
      shut = true
      trim({ start: whole, end: 0 })
    } else if (!calm()) {
      // Put on the screen by a scroll: it opens from shut.
      trim(way > 0 ? { start: whole, end: 0 } : { start: 0, end: whole })
      open()
    }
    const target = scrollTarget(viewport)
    target.addEventListener("scroll", moved, { passive: true })
    const sized = new ResizeObserver(resized)
    sized.observe(track)
    sized.observe(shape)
    const watch = new MutationObserver(state)
    watch.observe(track, { attributes: true, attributeFilter: ["data-state"] })
    return () => {
      target.removeEventListener("scroll", moved)
      sized.disconnect()
      watch.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [track, shape, orientation, count, find, tapered])
}

/** What a ring of the bar is drawn with (`scroll-area.css`): the blend, and the ground over its middle. */
const FILLS = (
  <>
    <span data-fill="blend" />
    <span data-fill="ground" />
  </>
)

/** The thumb as drawn: its outline, hatch and glow, at most `--scroll-thumb-max` long, placed along the room the bar
 * keeps for the thumb as far as the box is scrolled (`--along`), so it reaches each end with the scroll. */
function Shape({ ref }: { ref: React.Ref<HTMLSpanElement> }) {
  return (
    <span ref={ref} data-slot="scroll-area-shape" aria-hidden="true">
      <span data-part="glow">{FILLS}</span>
      <span data-part="line">{FILLS}</span>
      <span data-part="hatch">{FILLS}</span>
    </span>
  )
}

// A bar given as a child (a sideways one) is put inside what scrolls, so its scroll area is found from wherever it is.
const viewportOf = (track: HTMLElement) =>
  track.closest('[data-slot="scroll-area"]')?.querySelector<HTMLElement>(':scope > [data-radix-scroll-area-viewport]')

/** The bar a scroll area scrolls by, its thumb drawn as the main logo draws its letters (`scroll-area.css`): an
 * outline in the logo's blend of the four colours, hatched inside, with a soft glow. While the thumb moves its echoes
 * trail on the side it comes from, outlines in the same blend, and close up into it once it stops (`lib/echo.ts`,
 * `follow`). Under reduced motion it has no echoes. Its look (`Look`) is its scroll area's unless it is given its own. */
function ScrollBar({
  className,
  orientation = "vertical",
  ref,
  style,
  thumb,
  blend,
  glow,
  echoes,
  taper,
  thickness,
  line,
  ...props
}: React.ComponentProps<typeof ScrollAreaPrimitive.ScrollAreaScrollbar> & Look) {
  const look = useLook({ thumb, blend, glow, echoes, taper, thickness, line })
  // The echoes read it as they move, so a change shows on the next move without starting again.
  const tapered = React.useRef(true)
  tapered.current = look.taper ?? true
  // Kept as state: the thumb is put on the screen only once there is something to scroll.
  const [track, setTrack] = React.useState<HTMLDivElement | null>(null)
  const [shape, setShape] = React.useState<HTMLSpanElement | null>(null)
  const count = look.echoes ?? ECHOES
  const upright = orientation === "vertical"
  // Radix drags by the room it keeps for the thumb; the bar drags by the thumb as drawn, which may be shorter.
  const { onPointerDown, ...rest } = props
  const press = (event: React.PointerEvent<HTMLDivElement>) => {
    onPointerDown?.(event)
    const box = track && viewportOf(track)
    if (event.defaultPrevented || !box || !track || !shape) return
    pressBar(event, box, track, shape, upright)
  }
  const own = React.useCallback(
    (el: HTMLDivElement | null) => {
      setTrack(el)
      if (typeof ref === "function") return ref(el)
      if (ref) ref.current = el
    },
    [ref]
  )

  useEchoes(track, shape, orientation, count, tapered, viewportOf)

  return (
    <ScrollAreaPrimitive.ScrollAreaScrollbar
      ref={own}
      data-slot="scroll-area-scrollbar"
      data-orientation={orientation}
      data-thumb={look.thumb ?? "hatched"}
      data-blend={look.blend ?? "along"}
      data-glow={look.glow === false ? "off" : "on"}
      orientation={orientation}
      style={{
        ...(look.thickness !== undefined && { "--scroll-bar": `${look.thickness}px` }),
        ...(look.line !== undefined && { "--scroll-line": `${look.line}px` }),
        ...style,
      } as React.CSSProperties}
      className={cn(
        "flex touch-none p-(--scroll-inset) select-none duration-(--time-quick) data-[state=visible]:animate-in data-[state=visible]:fade-in-0 data-horizontal:h-(--scroll-bar) data-horizontal:flex-col data-vertical:h-full data-vertical:w-(--scroll-bar)",
        className
      )}
      {...rest}
      onPointerDown={press}
    >
      {Array.from({ length: count }, (_, i) => (
        <span key={i} data-slot="scroll-area-echo" aria-hidden="true" style={{ zIndex: count - i }}>
          {FILLS}
        </span>
      ))}
      <ScrollAreaPrimitive.ScrollAreaThumb data-slot="scroll-area-thumb" className="relative flex-1">
        <Shape ref={setShape} />
      </ScrollAreaPrimitive.ScrollAreaThumb>
    </ScrollAreaPrimitive.ScrollAreaScrollbar>
  )
}

/** The same bar on a box that scrolls by itself, for a component whose scrolling box belongs to another library (a
 * message scroller's): `scroller` is that box. Put it beside the box, in a parent that positions it; it lies over the
 * box's edge. It shows only while the box scrolls, closing up as soon as it stops, and can be dragged, clicked to jump, and
 * scrolled over; the box keeps its own scrolling and the browser's own bar is hidden. Its look is as `ScrollBar`'s.
 *
 * The box may be the page itself (`document.scrollingElement`), so a page keeps the browser's own scrolling and wears
 * the brand's bar: then put the bar where it lies over the window's edge (`position: fixed`). */
function ScrollBarOn({
  scroller,
  orientation = "vertical",
  className,
  style,
  thumb,
  blend,
  glow,
  echoes,
  taper,
  thickness,
  line,
  ...props
}: React.ComponentProps<"div"> &
  Look & {
    /** The box that scrolls. */
    scroller: React.RefObject<HTMLElement | null>
    orientation?: "vertical" | "horizontal"
  }) {
  const look = useLook({ thumb, blend, glow, echoes, taper, thickness, line })
  const tapered = React.useRef(true)
  tapered.current = look.taper ?? true
  const [track, setTrack] = React.useState<HTMLDivElement | null>(null)
  const [carrier, setCarrier] = React.useState<HTMLDivElement | null>(null)
  const [shape, setShape] = React.useState<HTMLSpanElement | null>(null)
  const [shown, setShown] = React.useState(false)
  const [room, setRoom] = React.useState(false)
  const count = look.echoes ?? ECHOES
  const upright = orientation === "vertical"
  const find = React.useCallback(() => scroller.current, [scroller])
  useEchoes(track, room ? shape : null, orientation, count, tapered, find)

  React.useEffect(() => {
    const box = scroller.current
    if (!box || !track || !carrier) return
    box.style.scrollbarWidth = "none"
    let hide = 0
    // On the bar itself, to drag it, it stays.
    let over = false
    const later = () => {
      clearTimeout(hide)
      hide = window.setTimeout(() => !over && setShown(false), SCROLL_END + SCROLL_HIDE)
    }
    // The thumb's length and place along the bar, from how far the box is scrolled.
    const measure = () => {
      const [seen, whole, at] = upright ? [box.clientHeight, box.scrollHeight, box.scrollTop] : [box.clientWidth, box.scrollWidth, Math.abs(box.scrollLeft)]
      const pad = parseFloat(getComputedStyle(track).paddingTop) || 0
      const length = (upright ? track.clientHeight : track.clientWidth) - pad * 2
      const fits = whole - seen <= 1
      setRoom(!fits)
      if (fits || length <= 0) return
      const size = Math.min(longestOn(track), Math.max(SHORTEST, (length * seen) / whole))
      const offset = ((length - size) * at) / (whole - seen)
      carrier.style[upright ? "height" : "width"] = `${size}px`
      carrier.style.transform = upright ? `translate3d(0, ${offset}px, 0)` : `translate3d(${offset}px, 0, 0)`
    }
    const scrolled = () => {
      measure()
      setShown(true)
      later()
    }
    const enter = () => {
      over = true
      clearTimeout(hide)
    }
    const leave = () => {
      over = false
      later()
    }
    measure()
    const target = scrollTarget(box)
    target.addEventListener("scroll", scrolled, { passive: true })
    track.addEventListener("pointerenter", enter)
    track.addEventListener("pointerleave", leave)
    const sized = new ResizeObserver(measure)
    sized.observe(box)
    for (const child of box.children) sized.observe(child)
    return () => {
      clearTimeout(hide)
      target.removeEventListener("scroll", scrolled)
      track.removeEventListener("pointerenter", enter)
      track.removeEventListener("pointerleave", leave)
      sized.disconnect()
    }
  }, [scroller, track, carrier, upright])

  const press = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = scroller.current
    if (box && track && shape) pressBar(event, box, track, shape, upright)
  }
  // The bar lies over the box, so a wheel over it scrolls the box.
  const wheel = (event: React.WheelEvent) => scroller.current?.scrollBy({ left: event.deltaX, top: event.deltaY })

  return (
    <div
      ref={setTrack}
      data-slot="scroll-area-scrollbar"
      data-orientation={orientation}
      data-state={shown && room ? "visible" : "hidden"}
      data-thumb={look.thumb ?? "hatched"}
      data-blend={look.blend ?? "along"}
      data-glow={look.glow === false ? "off" : "on"}
      aria-hidden="true"
      onPointerDown={press}
      onWheel={wheel}
      style={{
        ...(look.thickness !== undefined && { "--scroll-bar": `${look.thickness}px` }),
        ...(look.line !== undefined && { "--scroll-line": `${look.line}px` }),
        ...style,
      } as React.CSSProperties}
      className={cn(
        "absolute flex touch-none p-(--scroll-inset) select-none data-[state=hidden]:pointer-events-none",
        upright ? "inset-y-0 end-0 w-(--scroll-bar)" : "inset-x-0 bottom-0 h-(--scroll-bar) flex-col",
        className
      )}
      {...props}
    >
      {Array.from({ length: count }, (_, i) => (
        <span key={i} data-slot="scroll-area-echo" aria-hidden="true" style={{ zIndex: count - i }}>
          {FILLS}
        </span>
      ))}
      <div ref={setCarrier} data-slot="scroll-area-thumb" hidden={!room} className={cn("relative", upright ? "w-full" : "h-full")}>
        <Shape ref={setShape} />
      </div>
    </div>
  )
}

export { ScrollArea, ScrollBar, ScrollBarOn, SCROLL_HIDE, LONGEST }
