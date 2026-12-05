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

/** How long the bar stays after scrolling stops, in ms, before its thumb shrinks away along the bar
 * (`--scroll-shrink`). It shows only while its box scrolls (or while the pointer is on the bar itself, to drag it). */
const SCROLL_HIDE = 1000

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
const LONGEST = 150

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

/** Moves a bar's echoes while what it scrolls moves (see `ScrollBar`): `track` is the bar, `shape` its thumb, and
 * `find` gives, from the bar, the box that scrolls. */
function useEchoes(
  track: HTMLElement | null,
  shape: HTMLElement | null,
  orientation: "vertical" | "horizontal",
  count: number,
  tapered: React.RefObject<boolean>,
  find: (track: HTMLElement) => HTMLElement | null | undefined
) {
  React.useEffect(() => {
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
    const draw = (now: number) => {
      const dt = (last ? Math.min(64, now - last) : 1000 / 60) / slowAt(track)
      last = now
      lay()
      const [lead, over] = place()
      shape.style.setProperty("--at", `${lead}px`)
      const gaps = follower.step(lead, dt)
      gaps.forEach((gap, i) => {
        const sheet = sheets[i]
        const depth = (i + 1) / gaps.length
        const at = lead - gap
        // Each fades as it closes up on the one before.
        const clear = Math.min(1, Math.abs(gap - (gaps[i - 1] ?? 0)) / (step / 2))
        Object.assign(sheet.style, {
          width: `${shape.offsetWidth}px`,
          height: `${shape.offsetHeight}px`,
          transform: upright ? `translate(${over}px, ${at}px)` : `translate(${at}px, ${over}px)`,
          opacity: String(strength(i, gaps.length) * clear * clear * (3 - 2 * clear)),
          filter: tapered.current && feel.blur ? `blur(${feel.blur * depth}px)` : "",
        })
        sheet.style.setProperty("--at", `${at}px`)
        sheet.style.setProperty("--thin", String(tapered.current ? 1 - feel.taper * depth : 1))
      })
      const moving = lead !== before || gaps.some(gap => Math.abs(gap) > MERGED)
      before = lead
      if (moving) frame = requestAnimationFrame(draw)
      else {
        frame = last = 0
        rested = lead
        for (const sheet of sheets) sheet.style.opacity = "0"
      }
    }
    const moved = () => {
      if (calm() || !sheets.length) return measure()
      lay()
      if (frame) return
      follower = follow({ count: sheets.length, rope: step * feel.stretch, settle: ms("--time-settle") })
      follower.rest(rested)
      before = NaN
      frame = requestAnimationFrame(draw)
    }
    const resized = () => {
      measure()
      if (!frame) rested = place()[0]
    }

    resized()
    viewport.addEventListener("scroll", moved, { passive: true })
    const sized = new ResizeObserver(resized)
    sized.observe(track)
    sized.observe(shape)
    return () => {
      viewport.removeEventListener("scroll", moved)
      sized.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [track, shape, orientation, count, find, tapered])
}

/** The thumb as drawn: its outline, hatch and glow, at most `--scroll-thumb-max` long, placed along the room the bar
 * keeps for the thumb as far as the box is scrolled (`--along`), so it reaches each end with the scroll. */
function Shape({ ref }: { ref: React.Ref<HTMLSpanElement> }) {
  return (
    <span ref={ref} data-slot="scroll-area-shape" aria-hidden="true">
      <span data-part="glow" />
      <span data-part="hatch" />
      <span data-part="line" />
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
        <span key={i} data-slot="scroll-area-echo" aria-hidden="true" />
      ))}
      <ScrollAreaPrimitive.ScrollAreaThumb data-slot="scroll-area-thumb" className="relative flex-1">
        <Shape ref={setShape} />
      </ScrollAreaPrimitive.ScrollAreaThumb>
    </ScrollAreaPrimitive.ScrollAreaScrollbar>
  )
}

/** The same bar on a box that scrolls by itself, for a component whose scrolling box belongs to another library (a
 * message scroller's): `scroller` is that box. Put it beside the box, in a parent that positions it; it lies over the
 * box's edge. It shows only while the box scrolls, shrinking away a second after it stops, and can be dragged, clicked to jump, and
 * scrolled over; the box keeps its own scrolling and the browser's own bar is hidden. Its look is as `ScrollBar`'s. */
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
      hide = window.setTimeout(() => !over && setShown(false), SCROLL_HIDE)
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
    box.addEventListener("scroll", scrolled, { passive: true })
    track.addEventListener("pointerenter", enter)
    track.addEventListener("pointerleave", leave)
    const sized = new ResizeObserver(measure)
    sized.observe(box)
    for (const child of box.children) sized.observe(child)
    return () => {
      clearTimeout(hide)
      box.removeEventListener("scroll", scrolled)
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
        <span key={i} data-slot="scroll-area-echo" aria-hidden="true" />
      ))}
      <div ref={setCarrier} data-slot="scroll-area-thumb" hidden={!room} className={cn("relative", upright ? "w-full" : "h-full")}>
        <Shape ref={setShape} />
      </div>
    </div>
  )
}

export { ScrollArea, ScrollBar, ScrollBarOn, SCROLL_HIDE, LONGEST }
