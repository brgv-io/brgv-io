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
  /** How many echoes trail the thumb while it moves; 0 for none. The design system's count if left out. */
  echoes?: number
  /** Whether each echo further back is thinner and softer, as the menu's are; otherwise all have the thumb's line. On
   * if left out. */
  taper?: boolean
  /** The bar's thickness, in px. 12 if left out. */
  thickness?: number
  /** The thumb's outline, in px. 1.5 if left out. */
  line?: number
}

const LookContext = React.createContext<Look>({})

/** The look given here over the one around it: what is left out is kept. */
function useLook(own: Look) {
  const around = React.useContext(LookContext)
  const given = Object.fromEntries(Object.entries(own).filter(([, value]) => value !== undefined))
  return { ...around, ...given } as Look
}

function ScrollArea({
  className,
  children,
  thumb,
  blend,
  glow,
  echoes,
  taper,
  thickness,
  line,
  ...props
}: React.ComponentProps<typeof ScrollAreaPrimitive.Root> & Look) {
  const look = useLook({ thumb, blend, glow, echoes, taper, thickness, line })
  return (
    <LookContext.Provider value={look}>
      <ScrollAreaPrimitive.Root
        data-slot="scroll-area"
        className={cn("relative", className)}
        {...props}
      >
        <ScrollAreaPrimitive.Viewport
          data-slot="scroll-area-viewport"
          className="size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-1"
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
  const [shape, setShape] = React.useState<HTMLDivElement | null>(null)
  const count = look.echoes ?? feel.count
  const own = React.useCallback(
    (el: HTMLDivElement | null) => {
      setTrack(el)
      if (typeof ref === "function") return ref(el)
      if (ref) ref.current = el
    },
    [ref]
  )

  React.useEffect(() => {
    // A bar given as a child (a sideways one) is put inside what scrolls, so its scroll area is found from wherever it is.
    const viewport = track?.closest('[data-slot="scroll-area"]')?.querySelector<HTMLElement>(':scope > [data-slot="scroll-area-viewport"]')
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
    // The blend spans the whole bar, so each part shows the colours of where it is.
    const measure = () => {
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
  }, [track, shape, orientation, count])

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
        "flex touch-none p-(--scroll-inset) select-none data-horizontal:h-(--scroll-bar) data-horizontal:flex-col data-vertical:h-full data-vertical:w-(--scroll-bar)",
        className
      )}
      {...props}
    >
      {Array.from({ length: count }, (_, i) => (
        <span key={i} data-slot="scroll-area-echo" aria-hidden="true" />
      ))}
      <ScrollAreaPrimitive.ScrollAreaThumb
        ref={setShape}
        data-slot="scroll-area-thumb"
        className="relative flex-1 rounded-full"
      >
        <span data-part="glow" aria-hidden="true" />
        <span data-part="hatch" aria-hidden="true" />
        <span data-part="line" aria-hidden="true" />
      </ScrollAreaPrimitive.ScrollAreaThumb>
    </ScrollAreaPrimitive.ScrollAreaScrollbar>
  )
}

export { ScrollArea, ScrollBar }
