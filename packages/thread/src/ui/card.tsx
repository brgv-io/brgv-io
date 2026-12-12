"use client"

import * as React from "react"
import { ArrowRightIcon, ChevronDownIcon } from "lucide-react"
import { Slot } from "radix-ui"
import { cn } from "cn"
import { converge, countUp, onceSeen, open, press } from "@brgv/thread/lib/card"

type Tone = "none" | "blue" | "red" | "green" | "violet"

/** One body: a card's parts are grouped by space alone, with no line or grey wash between header, content and footer.
 * Its corner is its padding plus a control's radius, so a button in its corner runs parallel to it (`card.css`). Its
 * motions are props, its echoes the colour of its use (`lib/card.ts`). */
function Card({
  className,
  size = "default",
  surface = "ground",
  tone,
  layout = "column",
  selected = false,
  stack = false,
  spotlight = false,
  echo = false,
  converge: converging = false,
  asChild = false,
  ref,
  onClick,
  onPointerMove,
  ...props
}: React.ComponentProps<"div"> & {
  size?: "default" | "sm"
  /** The black page inside a quiet edge, or ink: white with black words, the one card on a screen that matters most. */
  surface?: "ground" | "ink"
  /** An edge in one of the letter colours; its label and mark take it too. */
  tone?: Tone
  /** Its parts in a column, or in one row for a list of cards. */
  layout?: "column" | "row"
  /** Chosen: a blue edge, as anything chosen is. */
  selected?: boolean
  /** Three outlines behind it, down and to the right, for a card that stands for a group; they fan out on hover. */
  stack?: boolean
  /** Its edge lights up nearest the pointer or finger. */
  spotlight?: boolean
  /** Outlines trail it when it is pressed, or when it opens (as a Collapsible). */
  echo?: boolean
  /** On first sight, outlines close in to become its edge and its words rise in. */
  converge?: boolean
  asChild?: boolean
}) {
  const Comp = asChild ? Slot.Root : "div"
  const own = React.useRef<HTMLDivElement | null>(null)
  const held = React.useCallback(
    (el: HTMLDivElement | null) => {
      own.current = el
      if (typeof ref === "function") return ref(el)
      if (ref) ref.current = el
    },
    [ref]
  )

  React.useEffect(() => {
    const el = own.current
    if (!el || !converging) return
    return onceSeen(el, () => converge(el))
  }, [converging])

  // A card that is a Collapsible echoes when it opens.
  React.useEffect(() => {
    const el = own.current
    if (!el || !echo) return
    const watcher = new MutationObserver(() => {
      if (el.dataset.state === "open") open(el)
    })
    watcher.observe(el, { attributes: true, attributeFilter: ["data-state"] })
    return () => watcher.disconnect()
  }, [echo])

  return (
    <Comp
      // Its own first, so that a wrapper that lends it props, such as Arrive, cannot take its name away.
      {...props}
      ref={held}
      data-slot="card"
      data-size={size}
      data-surface={surface}
      data-tone={tone === "none" ? undefined : tone}
      data-layout={layout}
      data-selected={selected || undefined}
      data-stack={stack || undefined}
      data-spotlight={spotlight || undefined}
      className={cn(
        "group/card relative flex flex-col gap-(--card-spacing) border border-border bg-background py-(--card-spacing) text-sm text-foreground [--card-spacing:--spacing(4)] has-[>img:first-child]:pt-0 data-[size=sm]:[--card-spacing:--spacing(3)] *:[img:first-child]:rounded-t-[inherit] *:[img:last-child]:rounded-b-[inherit]",
        "data-[layout=row]:flex-row data-[layout=row]:items-center data-[layout=row]:justify-between data-[layout=row]:px-(--card-spacing) data-[layout=row]:*:px-0",
        className
      )}
      onClick={(event: React.MouseEvent<HTMLDivElement>) => {
        onClick?.(event)
        // A card that opens echoes as it opens, not as it is pressed.
        if (echo && own.current && !event.defaultPrevented && own.current.dataset.state === undefined) press(own.current)
      }}
      onPointerMove={(event: React.PointerEvent<HTMLDivElement>) => {
        onPointerMove?.(event)
        if (!spotlight) return
        const box = event.currentTarget.getBoundingClientRect()
        event.currentTarget.style.setProperty("--spot-x", `${event.clientX - box.left}px`)
        event.currentTarget.style.setProperty("--spot-y", `${event.clientY - box.top}px`)
      }}
    />
  )
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "group/card-header @container/card-header grid auto-rows-min items-start gap-1 px-(--card-spacing) has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto]",
        className
      )}
      {...props}
    />
  )
}

/** A short label above the title, in the label type. */
function CardLabel({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-label"
      className={cn(
        "[font:var(--type-label)] tracking-(--label-tracking) text-muted-foreground uppercase",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn(
        "font-(family-name:--font-title) text-2xl leading-tight group-data-[size=sm]/card:text-xl",
        className
      )}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-(--card-spacing)", className)}
      {...props}
    />
  )
}

/** Actions at the bottom of the card, set off by space alone. */
function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn(
        "mt-auto flex items-center gap-2 px-(--card-spacing)",
        className
      )}
      {...props}
    />
  )
}

/** A picture across the top of the card, edge to edge: a drawing, an image or a scene. */
function CardPicture({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-picture"
      className={cn(
        "-mt-(--card-spacing) h-30 overflow-hidden rounded-t-[inherit] bg-[#050505] *:size-full *:object-cover",
        className
      )}
      {...props}
    />
  )
}

/** One big number, in the title face. Given `count`, it counts up to it the first time it is seen. */
function CardValue({
  className,
  count,
  format = (n: number) => n.toLocaleString(),
  children,
  ...props
}: React.ComponentProps<"div"> & {
  count?: number
  format?: (n: number) => string
}) {
  const own = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const el = own.current
    if (!el || count === undefined) return
    el.textContent = format(0)
    return onceSeen(el, () => countUp(el, count, format))
  }, [count, format])
  return (
    <div
      ref={own}
      data-slot="card-value"
      className={cn(
        "font-(family-name:--font-title) text-[3.5rem] leading-none tracking-tight tabular-nums",
        className
      )}
      {...props}
    >
      {count === undefined ? children : format(count)}
    </div>
  )
}

/** A mark in the card's top right corner in its tone, such as the letter that goes with its colour. */
function CardMark({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="card-mark"
      aria-hidden="true"
      className={cn(
        "absolute top-(--card-spacing) right-(--card-spacing) font-(family-name:--font-title) text-[1.75rem] leading-none",
        className
      )}
      {...props}
    />
  )
}

/** The arrow of a card that is a link: it moves on when the card is hovered or focused. */
function CardArrow({ className, ...props }: React.ComponentProps<typeof ArrowRightIcon>) {
  return (
    <ArrowRightIcon
      data-slot="card-arrow"
      aria-hidden="true"
      className={cn(
        "size-5 shrink-0 transition-transform duration-(--time-arrive) ease-(--ease-out) group-hover/card:translate-x-1.5 group-focus-visible/card:translate-x-1.5",
        className
      )}
      {...props}
    />
  )
}

/** The chevron of a card that opens: it turns over when the card is open. */
function CardChevron({ className, ...props }: React.ComponentProps<typeof ChevronDownIcon>) {
  return (
    <ChevronDownIcon
      data-slot="card-chevron"
      aria-hidden="true"
      className={cn(
        "size-4 shrink-0 transition-transform duration-(--time-arrive) ease-(--ease-out) group-data-[state=open]/card:rotate-180",
        className
      )}
      {...props}
    />
  )
}

export {
  Card,
  CardHeader,
  CardLabel,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
  CardPicture,
  CardValue,
  CardMark,
  CardArrow,
  CardChevron,
}
