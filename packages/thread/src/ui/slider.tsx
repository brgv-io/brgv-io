"use client"

import * as React from "react"
import { cn } from "cn"
import { Direction, Slider as SliderPrimitive } from "radix-ui"
import { span, stops } from "../lib/slider.ts"

type SliderProps = React.ComponentProps<typeof SliderPrimitive.Root> & {
  /** A name to write above the pill, in label type, with the value inside riding the fill. Also names the thumbs when
   * there is no `aria-label`. Left out, the pill has no words. */
  label?: string
  /** How the value is written inside the pill and read out; left out, the number as it is. */
  format?: (value: number) => string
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
        <SliderPrimitive.Range data-slot="slider-range" className="absolute rounded-full data-horizontal:inset-y-0 data-vertical:inset-x-0" />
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
