"use client"

import * as React from "react"
import { cn } from "cn"
import { Direction, Slider as SliderPrimitive } from "radix-ui"
import { calm, chaser, dress, feel, gradient, ms, showing, slowAt, type Side } from "@brgv/thread/lib/echo"
import { span, stops } from "../lib/slider.ts"

type SliderProps = React.ComponentProps<typeof SliderPrimitive.Root> & {
  /** A name to write above the pill, in label type, with the value inside riding the fill. Also names the thumbs when
   * there is no `aria-label`. Left out, the pill has no words. */
  label?: string
  /** How the value is written inside the pill and read out; left out, the number as it is. */
  format?: (value: number) => string
}

/** A smear shorter than this, in px, has drawn in. */
const DRAWN_IN = 0.3
/** The fill is watched for this many frames after it was last seen to move, then left alone. */
const PATIENCE = 8
const ENDS = ["to", "from"] as const

/** The fill's smear, as the echo study settled it (2026-12-15, `lib/echo.ts`): the fill is a shape that grows, so it
 * smears on its own face. An end that moves out over the grey goes soft while it moves, the grey showing through it,
 * and sharpens as it stops; an end that pulls back leaves a streak of the fill on the grey it uncovers. Either draws
 * in a moment after the end stops. `from` and `to` are where the fill starts and ends; the smear follows where it is
 * drawn, so it trails a fill that glides between steps too. Under reduced motion there is none. */
function useSmear(root: React.RefObject<HTMLSpanElement | null>, from: number, to: number, across: boolean, flip: boolean) {
  const kept = React.useRef({ from, to, frame: 0 })
  React.useLayoutEffect(() => {
    const el = root.current
    const was = { from: kept.current.from, to: kept.current.to }
    kept.current.from = from
    kept.current.to = to
    if (!el || kept.current.frame || (was.from === from && was.to === to) || calm()) return
    const size = across ? el.offsetHeight : el.offsetWidth
    const run = (across ? el.offsetWidth : el.offsetHeight) - size
    const slow = slowAt(el)
    const chase = ms("--time-chase")
    // The side higher values lie on, and the other.
    const up: Side = across ? (flip ? "left" : "right") : "top"
    const down: Side = across ? (flip ? "right" : "left") : "bottom"
    const ground = getComputedStyle(el).backgroundColor
    const long = across ? "width" : "height"
    const ends = ENDS.map(end => {
      const soft = el.querySelector<HTMLElement>(`[data-slot="slider-soft"][data-end="${end}"]`)
      const tail = el.querySelector<HTMLElement>(`[data-slot="slider-smear"][data-end="${end}"] > span`)
      const out = end === "to" ? up : down
      // The soft end lies on the fill, against its edge, the grey strongest at the edge.
      if (soft) Object.assign(soft.style, { left: "", right: "", top: "", bottom: "", [out]: "0", [across ? "top" : "left"]: "0", [across ? "height" : "width"]: "100%", background: gradient(ground, out, feel.peak) })
      const far = chaser(chase)
      far.rest(was[end] * run)
      return { end, soft, tail, out, far, lead: was[end] * run, drawn: null as ReturnType<typeof dress> | null, colour: "" }
    })
    const range = el.querySelector<HTMLElement>('[data-slot="slider-range"]')
    let then = 0
    let still = 0
    const look = (now: number) => {
      const box = getComputedStyle(el)
      // The fill's colour as it is now: it turns blue while it is held, and its streak turns with it.
      const colour = range ? getComputedStyle(range).backgroundColor : "var(--slider-fill)"
      const dt = (then ? Math.min(Math.max(now - then, 0), 64) : 1000 / 60) / slow
      then = now
      let showsAny = false
      for (const e of ends) {
        const lead = (parseFloat(box.getPropertyValue(`--slider-${e.end}`)) || 0) * run
        if (Math.abs(lead - e.lead) > 0.01) still = 0
        e.lead = lead
        // Positive when the end has come from lower values.
        const gap = e.far.step(lead, dt)
        const length = Math.abs(gap)
        const on = length > DRAWN_IN
        const grows = e.end === "to" ? gap > 0 : gap < 0
        if (on) showsAny = true
        if (e.soft) {
          e.soft.style[long] = `${on && grows ? length : 0}px`
          e.soft.style.opacity = on && grows ? String(showing(length)) : "0"
        }
        if (!e.tail) continue
        if (on && !grows) {
          if (!e.drawn || e.colour !== colour) e.drawn = dress(e.tail, e.out, { width: size, height: size, corner: size / 2 }, { colour: (e.colour = colour), peak: feel.peak, taper: feel.taper })
          e.tail.style[e.drawn.size] = e.drawn.length(length)
          e.tail.style.opacity = String(showing(length))
        } else e.tail.style.opacity = "0"
      }
      still++
      kept.current.frame = showsAny || still < PATIENCE ? requestAnimationFrame(look) : 0
    }
    kept.current.frame = requestAnimationFrame(look)
  }, [from, to])
  React.useEffect(
    () => () => {
      cancelAnimationFrame(kept.current.frame)
      kept.current.frame = 0
    },
    []
  )
}

/** A white pill that fills as it is dragged, as the slider study settled (2026-12-13): see `slider.css`. */
function Slider({
  className,
  defaultValue,
  value,
  min = 0,
  max = 100,
  step = 1,
  orientation = "horizontal",
  dir,
  inverted,
  label,
  format = String,
  onValueChange,
  onPointerDown,
  style,
  ref,
  "aria-label": ariaLabel,
  "aria-valuetext": valueText,
  ...props
}: SliderProps) {
  const [own, setOwn] = React.useState<number[]>(() => value ?? defaultValue ?? [min])
  const values = value ?? own
  const [dragging, setDragging] = React.useState(false)
  const direction = Direction.useDirection(dir)
  const across = orientation === "horizontal"
  const flip = across && (direction === "rtl") !== Boolean(inverted)
  const [from, to] = span(values, min, max)
  const steps = stops(min, max, step)
  const name = ariaLabel ?? label
  const written = values.map(v => format(v)).join(" – ")
  const root = React.useRef<HTMLSpanElement | null>(null)
  useSmear(root, from, to, across, flip)

  React.useEffect(() => {
    if (!dragging) return
    const end = () => setDragging(false)
    window.addEventListener("pointerup", end)
    window.addEventListener("pointercancel", end)
    return () => {
      window.removeEventListener("pointerup", end)
      window.removeEventListener("pointercancel", end)
    }
  }, [dragging])

  const words = (ink: boolean) => (
    <div
      aria-hidden="true"
      data-slot={ink ? "slider-ink" : undefined}
      data-flip={flip || undefined}
      className={cn("pointer-events-none absolute inset-0 overflow-hidden", !ink && "text-muted-foreground")}
    >
      <div data-slot="slider-words" data-flip={flip || undefined} className="flex h-full items-center justify-end px-(--control-padding) [font:var(--type-label)] tracking-(--label-tracking) uppercase">
        <span className={cn("tabular-nums", !ink && "text-foreground")}>{written}</span>
      </div>
    </div>
  )

  const named = Boolean(label) && across
  const pill = (
    <SliderPrimitive.Root
      ref={el => {
        root.current = el
        if (typeof ref === "function") return ref(el)
        if (ref) ref.current = el
      }}
      data-slot="slider"
      data-dragging={dragging || undefined}
      data-steps={steps || undefined}
      data-flip={flip || undefined}
      defaultValue={defaultValue}
      value={value}
      min={min}
      max={max}
      step={step}
      orientation={orientation}
      dir={dir}
      inverted={inverted}
      onValueChange={next => {
        if (value === undefined) setOwn(next)
        onValueChange?.(next)
      }}
      onPointerDown={event => {
        onPointerDown?.(event)
        if (!props.disabled) setDragging(true)
      }}
      style={{ "--slider-from": from, "--slider-to": to, ...style } as React.CSSProperties}
      className={cn(
        "relative flex touch-none rounded-full bg-card outline-[1.5px] outline-offset-3 outline-transparent select-none",
        "data-dragging:outline-selected has-[[data-slot=slider-thumb]:focus-visible]:outline-selected",
        "data-disabled:opacity-50",
        "data-horizontal:h-(--slider-size) data-horizontal:w-full data-horizontal:items-center",
        "data-vertical:h-full data-vertical:min-h-40 data-vertical:w-(--slider-size) data-vertical:flex-col data-vertical:justify-center",
        !named && className
      )}
      {...props}
    >
      <SliderPrimitive.Track
        data-slot="slider-track"
        className={cn(
          "absolute",
          across ? (flip ? "inset-y-0 right-0 left-(--slider-size)" : "inset-y-0 right-(--slider-size) left-0") : "inset-x-0 top-(--slider-size) bottom-0"
        )}
      >
        {steps > 0 && (
          <span aria-hidden="true" data-slot="slider-steps" className="pointer-events-none absolute inset-0">
            {Array.from({ length: steps + 1 }, (_, i) => (
              <span
                key={i}
                className="absolute size-1 rounded-full bg-muted-foreground/60"
                style={
                  across
                    ? { [flip ? "right" : "left"]: `calc(${(i / steps) * 100}% + var(--slider-size) / 2 - 2px)`, top: "calc(50% - 2px)" }
                    : { bottom: `calc(${(i / steps) * 100}% + var(--slider-size) / 2 - 2px)`, left: "calc(50% - 2px)" }
                }
              />
            ))}
          </span>
        )}
        {ENDS.map(end => (
          <span key={end} aria-hidden="true" data-slot="slider-smear" data-end={end}>
            <span />
          </span>
        ))}
        <SliderPrimitive.Range data-slot="slider-range" className="absolute overflow-hidden rounded-full data-horizontal:inset-y-0 data-vertical:inset-x-0">
          {ENDS.map(end => (
            <span key={end} aria-hidden="true" data-slot="slider-soft" data-end={end} />
          ))}
        </SliderPrimitive.Range>
      </SliderPrimitive.Track>
      {named && words(false)}
      {named && words(true)}
      {values.map((v, index) => (
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          key={index}
          aria-label={name}
          aria-valuetext={valueText ?? (format === String ? undefined : format(v))}
          className="block size-(--slider-size) shrink-0 rounded-full outline-none select-none disabled:pointer-events-none"
        />
      ))}
    </SliderPrimitive.Root>
  )

  if (!named) return pill
  return (
    <div data-slot="slider-field" className={cn("grid w-full gap-2", className)}>
      <span aria-hidden="true" className="text-muted-foreground [font:var(--type-label)] tracking-(--label-tracking) uppercase">
        {label}
      </span>
      {pill}
    </div>
  )
}

export { Slider }
export type { SliderProps }
