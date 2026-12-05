"use client"

import * as React from "react"
import { Slot } from "radix-ui"

import { arrive, ms, type Arrival, type Side } from "@brgv/thread/lib/arrive"

type When = "shown" | "seen"

// Hands a layer to the stagger around it, which plays it in its turn. Returns a function that takes it back.
type Join = (layer: HTMLElement, arrival: Arrival) => () => void

const StaggerContext = React.createContext<Join | null>(null)

const played = new WeakSet<HTMLElement>()

// An arrival is played once: a layer that has arrived is not brought in again.
function play(layer: HTMLElement, arrival: Arrival) {
  if (played.has(layer)) return
  played.add(layer)
  arrive(layer, arrival)
}

// Calls `go` once `layer` is on the screen: at once, or when it first scrolls into view. Returns a function that
// stops waiting.
function upon(layer: HTMLElement, when: When, go: () => void) {
  if (when === "shown") {
    go()
    return () => {}
  }
  const watcher = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return
    watcher.disconnect()
    go()
  })
  watcher.observe(layer)
  return () => watcher.disconnect()
}

// The brand's arrival (lib/arrive.ts) around anything: it travels in from the side it comes from, trailing echoes
// that merge into it. It plays once, when it appears. Its times, its easing and its echoes are the brand's unless it
// is given its own.
function Arrive({
  from = "bottom",
  distance,
  time,
  ease,
  delay,
  fade,
  contours,
  settle,
  echoes,
  spacing,
  taper,
  blur,
  line,
  colour,
  when = "shown",
  asChild = false,
  ...props
}: React.ComponentProps<"div"> &
  Omit<Arrival, "from"> & {
    from?: Side
    when?: When
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "div"
  const join = React.useContext(StaggerContext)
  const layer = React.useRef<HTMLDivElement | null>(null)
  const { ref } = props
  const held = React.useCallback(
    (el: HTMLDivElement | null) => {
      layer.current = el
      if (typeof ref === "function") return ref(el)
      if (ref) ref.current = el
    },
    [ref]
  )
  // Before the first paint, so that it is never seen at rest first. What it was given when it appeared is what it
  // plays: an arrival is not played again.
  React.useLayoutEffect(() => {
    const el = layer.current
    if (!el) return
    const arrival = {
      from,
      distance,
      time,
      ease,
      delay,
      fade,
      contours,
      settle,
      echoes,
      spacing,
      taper,
      blur,
      line,
      colour,
    }
    if (join) return join(el, { ...arrival, fade: fade ?? true })
    return upon(el, when, () => play(el, arrival))
  }, [])
  return <Comp data-slot="arrive" {...props} ref={held} />
}

// Gives each Arrive inside it its turn: in the order they stand on the page, a stagger after the one before.
function Stagger({
  when = "shown",
  gap,
  children,
}: {
  when?: When
  gap?: number
  children?: React.ReactNode
}) {
  const waiting = React.useRef(new Map<HTMLElement, Arrival>())
  const stops = React.useRef(new Set<() => void>())
  const join = React.useCallback<Join>(
    (layer, arrival) => {
      // Those that appear together take their turns together: after the commit that put them on the page, before
      // it is painted.
      if (!waiting.current.size) {
        queueMicrotask(() => {
          const turns = [...waiting.current].sort(([a], [b]) =>
            a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
              ? -1
              : 1
          )
          waiting.current.clear()
          if (!turns.length) return
          const apart = gap ?? ms("--time-stagger")
          stops.current.add(
            upon(turns[0][0], when, () =>
              turns.forEach(([el, turn], i) =>
                play(el, { ...turn, delay: (turn.delay ?? 0) + i * apart })
              )
            )
          )
        })
      }
      waiting.current.set(layer, arrival)
      return () => void waiting.current.delete(layer)
    },
    [when, gap]
  )
  React.useEffect(() => {
    const waits = stops.current
    return () => waits.forEach((stop) => stop())
  }, [])
  return <StaggerContext value={join}>{children}</StaggerContext>
}

export { Arrive, Stagger }
