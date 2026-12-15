"use client"

import * as React from "react"
import { cn } from "cn"
import { Direction, Switch as SwitchPrimitive } from "radix-ui"
import { calm, chaser, dress, feel, ms, paint, showing, slowAt, type Chaser, type Side } from "@brgv/thread/lib/echo"
import { MOVED, dragged, landsOn, settle } from "@brgv/thread/lib/switch"

type SwitchProps = React.ComponentProps<typeof SwitchPrimitive.Root>

/** What the switch keeps between frames, outside React: where the thumb is and how fast it goes, where it is going,
 * the press that holds it, and the far end of its smear. */
type Motion = {
  at: number
  speed: number
  goal: number
  held: { id: number; x: number; from: number; moved: boolean } | null
  /** A drag was just let go of: the click that ends it is not a tap. */
  dropped: boolean
  last: number
  frame: number
  travel: number
  /** How many times slower it plays, in a frame that slows what it shows. */
  slow: number
  /** The far end of the smear, in px along the pill, and the side the smear was last drawn on. */
  chase: Chaser | null
  from: Side | null
  drawn: ReturnType<typeof dress> | null
}

/** A smear shorter than this, in px, has drawn in. */
const DRAWN_IN = 0.3

/** A blue pill with a white thumb, tapped or dragged across, as the switch study settled (2026-12-15): see
 * `switch.css`. The thumb follows the finger, lands with a bump and smears whenever it moves (the echo study,
 * 2026-12-15); the pill turns blue as the thumb crosses it. */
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
  const tail = React.useRef<HTMLSpanElement | null>(null)
  const motion = React.useRef<Motion>({ at: on ? 1 : 0, speed: 0, goal: on ? 1 : 0, held: null, dropped: false, last: 0, frame: 0, travel: 0, slow: 1, chase: null, from: null, drawn: null })

  const set = (next: boolean) => {
    if (checked === undefined) setOwn(next)
    onCheckedChange?.(next)
  }

  /** Steps the spring a frame, draws the thumb, the pill's colour and the smear, and asks for the next frame until the
   * thumb is still and its smear has drawn in. */
  const tick = (now: number) => {
    const m = motion.current
    const el = root.current
    m.frame = 0
    if (!el) return
    const dt = Math.min(0.05, (now - (m.last || now)) / 1000) / m.slow
    m.last = now
    const still = calm()
    if (!m.held?.moved) [m.at, m.speed] = still ? [m.goal, 0] : settle(m.at, m.speed, m.goal, dt)
    el.style.setProperty("--switch-at", String(m.at))

    // The smear: from where its far end has got to, up to the thumb, on the side the thumb comes from.
    const streak = tail.current
    const gap = still || !m.chase ? 0 : m.chase.step((flip ? 1 - m.at : m.at) * m.travel, dt * 1000)
    if (streak && Math.abs(gap) > DRAWN_IN) {
      const from: Side = gap > 0 ? "left" : "right"
      if (m.from !== from || !m.drawn) {
        const thumb = streak.parentElement!
        const size = thumb.offsetHeight
        m.drawn = dress(streak, from, { width: size, height: size, corner: size / 2 }, { ...paint(getComputedStyle(thumb.nextElementSibling ?? thumb)), taper: feel.taper })
        m.from = from
      }
      streak.style[m.drawn.size] = m.drawn.length(Math.abs(gap))
      streak.style.opacity = String(showing(gap))
    } else if (streak) streak.style.opacity = "0"

    const resting = (m.held !== null || (m.at === m.goal && m.speed === 0)) && Math.abs(gap) <= DRAWN_IN
    if (!resting) {
      m.frame = requestAnimationFrame(tick)
      return
    }
    m.last = 0
    m.chase = null
    // At rest the pill's own state places the thumb (`switch.css`), as it did before it first moved.
    if (!m.held) el.style.removeProperty("--switch-at")
  }

  const wake = () => {
    const m = motion.current
    const el = root.current
    if (el) m.travel = el.offsetWidth - el.offsetHeight
    if (m.frame) return
    // The smear starts from where the thumb stands.
    if (!m.chase && el) {
      m.slow = slowAt(el)
      m.chase = chaser(ms("--time-chase"))
      m.chase.rest((flip ? 1 - m.at : m.at) * m.travel)
      m.from = null
    }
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
      <span aria-hidden="true" data-slot="switch-smear">
        <span ref={tail} />
      </span>
      <SwitchPrimitive.Thumb data-slot="switch-thumb" />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
export type { SwitchProps }
