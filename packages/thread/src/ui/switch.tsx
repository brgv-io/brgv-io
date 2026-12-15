"use client"

import * as React from "react"
import { cn } from "cn"
import { Direction, Switch as SwitchPrimitive } from "radix-ui"
import { calm } from "@brgv/thread/lib/arrive"
import { ECHO, MOVED, dragged, landsOn, settle, shows, was } from "@brgv/thread/lib/switch"

type SwitchProps = React.ComponentProps<typeof SwitchPrimitive.Root>

/** What the switch keeps between frames, outside React: where the thumb is and how fast it goes, where it is going,
 * the press that holds it, and where it was a moment ago, for the echoes. */
type Motion = {
  at: number
  speed: number
  goal: number
  held: { id: number; x: number; from: number; moved: boolean } | null
  /** A drag was just let go of: the click that ends it is not a tap. */
  dropped: boolean
  seen: [number, number][]
  moved: number
  last: number
  frame: number
  travel: number
}

/** How long the echoes take to close up into a thumb that has stopped, in ms. */
const CLOSE = ECHO.apart * (ECHO.count + 1)

/** A blue pill with a white thumb, tapped or dragged across, as the switch study settled (2026-12-15): see
 * `switch.css`. The thumb follows the finger, lands with a bump and trails three echoes whenever it moves; the pill
 * turns blue as the thumb crosses it. */
function Switch({
  ref,
  className,
  checked,
  defaultChecked,
  onCheckedChange,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onClick,
  dir,
  ...props
}: SwitchProps) {
  const [own, setOwn] = React.useState(defaultChecked ?? false)
  const on = checked ?? own
  const flip = Direction.useDirection(dir === "rtl" || dir === "ltr" ? dir : undefined) === "rtl"
  const root = React.useRef<HTMLButtonElement | null>(null)
  const echoes = React.useRef<(HTMLSpanElement | null)[]>([])
  const motion = React.useRef<Motion>({ at: on ? 1 : 0, speed: 0, goal: on ? 1 : 0, held: null, dropped: false, seen: [], moved: 0, last: 0, frame: 0, travel: 0 })

  const set = (next: boolean) => {
    if (checked === undefined) setOwn(next)
    onCheckedChange?.(next)
  }

  /** Steps the spring a frame, draws the thumb, the pill's colour and the echoes, and asks for the next frame until the
   * thumb is still and its echoes have closed up into it. */
  const tick = (now: number) => {
    const m = motion.current
    const el = root.current
    m.frame = 0
    if (!el) return
    const dt = Math.min(0.05, (now - (m.last || now)) / 1000)
    m.last = now
    const still = calm()
    if (!m.held?.moved) [m.at, m.speed] = still ? [m.goal, 0] : settle(m.at, m.speed, m.goal, dt)
    if (m.seen.length === 0 || m.seen[m.seen.length - 1][1] !== m.at) m.moved = now
    m.seen.push([now, m.at])
    while (m.seen.length > 1 && now - m.seen[1][0] > CLOSE) m.seen.shift()

    el.style.setProperty("--switch-at", String(m.at))
    echoes.current.forEach((echo, i) => {
      if (!echo) return
      const then = was(m.seen, now - (i + 1) * ECHO.apart) ?? m.at
      echo.style.setProperty("--switch-at", String(then))
      echo.style.opacity = still ? "0" : String(shows((then - m.at) * m.travel, i, ECHO.count))
    })

    const resting = (m.held !== null || (m.at === m.goal && m.speed === 0)) && now - m.moved > CLOSE
    if (!resting) {
      m.frame = requestAnimationFrame(tick)
      return
    }
    m.last = 0
    m.seen = []
    echoes.current.forEach(echo => echo && (echo.style.opacity = "0"))
    // At rest the pill's own state places the thumb (`switch.css`), as it did before it first moved.
    if (!m.held) el.style.removeProperty("--switch-at")
  }

  const wake = () => {
    const m = motion.current
    const el = root.current
    if (el) m.travel = el.offsetWidth - el.offsetHeight
    if (m.frame) return
    // The echoes start from where the thumb stood.
    if (m.seen.length === 0) m.seen.push([performance.now(), m.at])
    m.frame = requestAnimationFrame(tick)
  }

  // Where the thumb is going follows the state as React has it, before the frame is drawn: on the first render it is
  // there already, and after that it travels.
  const goal = on ? 1 : 0
  const mounted = React.useRef(false)
  React.useLayoutEffect(() => {
    const m = motion.current
    m.goal = goal
    if (!mounted.current) {
      mounted.current = true
      m.at = goal
    } else if (!m.held?.moved) wake()
  }, [goal])

  React.useEffect(() => () => {
    cancelAnimationFrame(motion.current.frame)
    motion.current.frame = 0
  }, [])

  const letGo = (event: React.PointerEvent<HTMLButtonElement>, up: boolean) => {
    const m = motion.current
    if (!m.held || m.held.id !== event.pointerId) return
    const { moved } = m.held
    m.held = null
    if (!moved) return
    m.dropped = up
    // Past halfway it lands on the other side; the spring takes it the rest of the way, or back if it was not.
    const next = landsOn(m.at)
    if (next !== on) set(next)
    wake()
  }

  return (
    <SwitchPrimitive.Root
      ref={el => {
        root.current = el
        if (typeof ref === "function") return ref(el)
        if (ref) ref.current = el
      }}
      data-slot="switch"
      data-flip={flip || undefined}
      checked={on}
      onCheckedChange={set}
      dir={dir}
      onPointerDown={event => {
        onPointerDown?.(event)
        const m = motion.current
        m.dropped = false
        if (event.defaultPrevented || props.disabled || event.button !== 0) return
        // Held, the switch keeps the pointer when it strays off the pill, so the thumb goes on following it.
        try {
          event.currentTarget.setPointerCapture(event.pointerId)
        } catch {}
        m.held = { id: event.pointerId, x: event.clientX, from: m.at, moved: false }
        m.travel = event.currentTarget.offsetWidth - event.currentTarget.offsetHeight
      }}
      onPointerMove={event => {
        onPointerMove?.(event)
        const m = motion.current
        const held = m.held
        if (!held || held.id !== event.pointerId) return
        const dx = (event.clientX - held.x) * (flip ? -1 : 1)
        if (!held.moved && Math.abs(dx) <= MOVED) return
        held.moved = true
        m.at = dragged(held.from, dx, m.travel)
        m.speed = 0
        wake()
      }}
      onPointerUp={event => {
        onPointerUp?.(event)
        letGo(event, true)
      }}
      onPointerCancel={event => {
        onPointerCancel?.(event)
        letGo(event, false)
      }}
      onClick={event => {
        onClick?.(event)
        if (motion.current.dropped) {
          motion.current.dropped = false
          event.preventDefault()
        }
      }}
      className={cn(
        "peer relative inline-flex shrink-0 touch-pan-y rounded-full outline-[1.5px] outline-offset-3 outline-transparent select-none",
        "after:absolute after:-inset-x-2 after:-inset-y-1",
        "hover:outline-selected focus-visible:outline-selected group-has-[:focus-visible]/field-label:outline-transparent",
        "aria-invalid:outline-destructive data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className
      )}
      {...props}
    >
      {Array.from({ length: ECHO.count }, (_, i) => (
        <span key={i} aria-hidden="true" data-slot="switch-echo" ref={el => { echoes.current[i] = el }} />
      ))}
      <SwitchPrimitive.Thumb data-slot="switch-thumb" />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
export type { SwitchProps }
