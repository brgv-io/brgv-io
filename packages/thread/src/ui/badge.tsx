import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

const badgeVariants = cva(
  "group/badge inline-flex h-5 w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-[6px] border border-transparent px-1.5 py-0.5 font-(family-name:--font-label) text-[0.6875rem] font-medium tracking-(--label-tracking) whitespace-nowrap uppercase [--tone:var(--foreground)] data-[tone=blue]:[--tone:var(--blue)] data-[tone=green]:[--tone:var(--green)] data-[tone=red]:[--tone:var(--red)] data-[tone=violet]:[--tone:var(--violet)] transition-all focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&>svg]:pointer-events-none [&>svg]:size-3!",
  {
    variants: {
      variant: {
        // A tag: the tone filled, with black words, or its edge and words in the tone.
        default: "border-(--tone) bg-(--tone) text-on-bright [a]:hover:outline-1 [a]:hover:outline-offset-2 [a]:hover:outline-(--tone) [a]:hover:outline-solid",
        secondary:
          "border-border bg-card text-muted-foreground [a]:hover:border-line",
        destructive:
          "border-red text-text-red [a]:hover:bg-red/15",
        outline:
          "border-(--tone) text-(--tone) data-[tone=blue]:text-text-blue [a]:hover:bg-muted",
        ghost:
          "text-muted-foreground hover:bg-muted",
        link: "text-text-blue underline-offset-4 hover:underline",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant = "default",
  asChild = false,
  tone = "white",
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    asChild?: boolean
    /** Its colour: white, or one of the four letter colours, which carry no meaning outside the logo. */
    tone?: "white" | "blue" | "red" | "green" | "violet"
  }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      data-tone={tone}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
