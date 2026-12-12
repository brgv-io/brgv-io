import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-(--control-radius) border border-transparent bg-clip-padding font-(family-name:--font-label) text-xs font-medium tracking-(--label-tracking) whitespace-nowrap uppercase outline-1 outline-offset-3 outline-transparent outline-solid transition-all select-none focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        // Filled: white with black words. Hovered, a thin white edge stands 3 px off it: it lifts by a line, not a shadow.
        default: "border-foreground bg-foreground text-on-bright hover:outline-foreground",
        outline:
          "border-line bg-transparent text-foreground hover:border-foreground aria-expanded:border-foreground",
        secondary:
          "border-border bg-card text-foreground hover:border-line aria-expanded:border-line",
        ghost:
          "hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground dark:hover:bg-muted/50",
        destructive:
          // A red edge with the error red's words, never a red fill that reads as the letter r.
          "border-red bg-transparent text-text-red hover:bg-red/15",
        link: "text-text-blue underline-offset-4 hover:underline",
      },
      size: {
        default:
          "h-(--control-height) gap-1.5 px-(--control-padding) has-data-[icon=inline-end]:pr-[calc(var(--control-padding)_-_2px)] has-data-[icon=inline-start]:pl-[calc(var(--control-padding)_-_2px)]",
        // The smaller sizes are for buttons inside other components, such as a dialog's close.
        xs: "h-6 gap-1 px-2 text-[0.6875rem] has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1 px-2.5 has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&_svg:not([class*='size-'])]:size-3.5",
        icon: "size-(--control-height)",
        "icon-xs": "size-6 [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
