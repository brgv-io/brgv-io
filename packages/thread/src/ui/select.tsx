"use client"

import * as React from "react"
import { cn } from "cn"
import { ScrollArea as ScrollAreaPrimitive } from "radix-ui"
import { SCROLL_HIDE, ScrollBar } from "@brgv/thread/ui/scroll-area"
import { Select as SelectPrimitive } from "radix-ui"
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react"
import { unfold } from "@brgv/thread/lib/select"

/* The select, as the select study settled it (2026-12-15, `select.css`, `lib/select.ts`): the button grows into the
   list, which keeps the button's value on top and rows below, a blue dot on the one chosen. */

/** What the parts of one select share: whether it is open, and its button, which the list grows out of. */
const Shared = React.createContext<{ open: boolean; trigger: HTMLButtonElement | null; setTrigger: (trigger: HTMLButtonElement | null) => void }>({
  open: false,
  trigger: null,
  setTrigger: () => {},
})

function Select({
  open: given,
  defaultOpen = false,
  onOpenChange,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Root>) {
  const [own, setOwn] = React.useState(defaultOpen)
  const open = given ?? own
  const change = React.useCallback(
    (next: boolean) => {
      if (given === undefined) setOwn(next)
      onOpenChange?.(next)
    },
    [given, onOpenChange]
  )
  const [trigger, setTrigger] = React.useState<HTMLButtonElement | null>(null)
  const shared = React.useMemo(() => ({ open, trigger, setTrigger }), [open, trigger])
  return (
    <Shared.Provider value={shared}>
      <SelectPrimitive.Root data-slot="select" open={open} onOpenChange={change} {...props} />
    </Shared.Provider>
  )
}

function SelectGroup({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Group>) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={cn("scroll-my-1 p-1", className)}
      {...props}
    />
  )
}

function SelectValue({
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />
}

/** Both refs, as one. */
function both<T>(a: React.Ref<T> | undefined, b: (node: T | null) => void) {
  return (node: T | null) => {
    b(node)
    if (typeof a === "function") a(node)
    else if (a) a.current = node
  }
}

/** The button: a grey line on the raised grey, at the control size, like the outline button. */
function SelectTrigger({
  className,
  children,
  ref,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger>) {
  const { setTrigger } = React.useContext(Shared)
  const refs = React.useMemo(() => both(ref, setTrigger), [ref, setTrigger])
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      ref={refs}
      className={cn(
        "flex h-(--control-height) w-fit items-center justify-between gap-1.5 rounded-(--control-radius) border border-line bg-card pr-3.5 pl-(--control-padding) text-sm whitespace-nowrap transition-colors outline-none select-none hover:border-foreground focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 data-placeholder:text-muted-foreground *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDownIcon className="pointer-events-none size-4 text-muted-foreground" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

/** The scroll area's box as Select's viewport. Select's own `overflow` is left out: the scroll area sets which ways it
 * scrolls, and the shorthand would fight it. */
function SelectScroller({ style, ...props }: React.ComponentProps<typeof ScrollAreaPrimitive.Viewport>) {
  const { overflow: _overflow, ...rest } = style ?? {}
  return <ScrollAreaPrimitive.Viewport data-slot="scroll-area-viewport" style={rest} {...props} />
}

/** The button's value, copied into the top of the list, where the button was: a picture of it, kept up to date. */
function useValueCopy(trigger: HTMLButtonElement | null, into: HTMLElement | null) {
  React.useLayoutEffect(() => {
    if (!trigger || !into) return
    const value = trigger.querySelector('[data-slot="select-value"]')
    const copy = () => {
      into.replaceChildren(...Array.from(value?.childNodes ?? [], node => node.cloneNode(true)))
      into.toggleAttribute("data-placeholder", trigger.hasAttribute("data-placeholder"))
    }
    copy()
    const watch = new MutationObserver(copy)
    if (value) watch.observe(value, { childList: true, subtree: true, characterData: true })
    watch.observe(trigger, { attributes: true, attributeFilter: ["data-placeholder"] })
    return () => watch.disconnect()
  }, [trigger, into])
}

/** The list: the button grown into it. It stands over the button, as wide, with the button's value on top (or at the
 * bottom, when there is only room above), and folds back into it on closing. Where it goes is not a choice. */
function SelectContent({
  className,
  children,
  style,
  ref,
  ...props
}: Omit<React.ComponentProps<typeof SelectPrimitive.Content>, "position" | "side" | "sideOffset" | "align" | "alignOffset">) {
  const { open, trigger } = React.useContext(Shared)
  const [list, setList] = React.useState<HTMLDivElement | null>(null)
  const [value, setValue] = React.useState<HTMLSpanElement | null>(null)
  const refs = React.useMemo(() => both(ref, setList), [ref])
  useValueCopy(trigger, value)
  React.useLayoutEffect(() => {
    // Closed, Select keeps the rows in a box off the page to know their words; only the list on the screen moves.
    if (!list?.isConnected || list.dataset.slot !== "select-content") return
    if (!open) {
      unfold(list, { opening: false, button: trigger })
      return
    }
    // Once it is placed, which is by the next frame.
    const frame = requestAnimationFrame(() => unfold(list, { opening: true, button: trigger }))
    return () => cancelAnimationFrame(frame)
  }, [list, open, trigger])
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        ref={refs}
        position="popper"
        side="bottom"
        align="start"
        sideOffset={-(trigger?.offsetHeight ?? 0)}
        // The ring is an outline, which Select would otherwise take away.
        style={{ outline: "", ...style }}
        className={cn(
          "group/select-content relative z-50 flex max-h-(--radix-select-content-available-height) w-(--radix-select-trigger-width) flex-col overflow-hidden rounded-(--control-radius) border border-line bg-card text-card-foreground shadow-lg outline-[1.5px] outline-offset-3 outline-transparent outline-solid data-[state=open]:outline-selected",
          className
        )}
        {...props}
      >
        {/* Where the button was: its value, and the chevron turned over. Pressing it is pressing outside the list. */}
        <div
          data-slot="select-heading"
          aria-hidden="true"
          className="pointer-events-none flex h-[calc(var(--radix-select-trigger-height)_-_2px)] shrink-0 items-center justify-between gap-1.5 pr-3.5 pl-(--control-padding) text-sm whitespace-nowrap group-data-[side=top]/select-content:order-last"
        >
          <span ref={setValue} className="line-clamp-1 flex items-center gap-1.5 data-placeholder:text-muted-foreground" />
          <ChevronUpIcon className="size-4 shrink-0 text-muted-foreground" />
        </div>
        {/* Select's own viewport is the scroll area's, so it scrolls behind the design system's bar. */}
        <ScrollAreaPrimitive.Root data-slot="scroll-area" type="scroll" scrollHideDelay={SCROLL_HIDE} className="relative flex min-h-0 flex-1 flex-col">
          <SelectPrimitive.Viewport asChild>
            <SelectScroller className="min-h-0 w-full flex-1 px-1 pb-1 outline-none group-data-[side=top]/select-content:pt-1 group-data-[side=top]/select-content:pb-0">
              {children}
            </SelectScroller>
          </SelectPrimitive.Viewport>
          <ScrollBar />
        </ScrollAreaPrimitive.Root>
        <span data-slot="select-smear" aria-hidden="true" />
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

function SelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Label>) {
  return (
    <SelectPrimitive.Label
      data-slot="select-label"
      className={cn("py-1 pr-(--row-padding) pl-7 text-xs text-muted-foreground", className)}
      {...props}
    />
  )
}

/** A row: its words, and a blue dot at the left when it is the one chosen. */
function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex w-full cursor-default items-center gap-1.5 min-h-(--row-height) rounded-(--row-radius) py-1 pr-(--row-padding) pl-7 text-sm outline-hidden select-none focus:bg-accent focus:text-accent-foreground not-data-[variant=destructive]:focus:**:text-accent-foreground data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 *:[span]:last:flex *:[span]:last:items-center *:[span]:last:gap-2",
        className
      )}
      {...props}
    >
      <SelectPrimitive.ItemIndicator
        data-slot="select-dot"
        className="pointer-events-none absolute top-1/2 left-2.5 size-2 -translate-y-1/2 rounded-full bg-selected"
      />
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  )
}

function SelectSeparator({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Separator>) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("pointer-events-none -mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  )
}

function SelectScrollUpButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollUpButton>) {
  return (
    <SelectPrimitive.ScrollUpButton
      data-slot="select-scroll-up-button"
      className={cn(
        "z-10 flex cursor-default items-center justify-center bg-card py-1 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <ChevronUpIcon
      />
    </SelectPrimitive.ScrollUpButton>
  )
}

function SelectScrollDownButton({
  className,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.ScrollDownButton>) {
  return (
    <SelectPrimitive.ScrollDownButton
      data-slot="select-scroll-down-button"
      className={cn(
        "z-10 flex cursor-default items-center justify-center bg-card py-1 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    >
      <ChevronDownIcon
      />
    </SelectPrimitive.ScrollDownButton>
  )
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
