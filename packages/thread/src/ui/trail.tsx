"use client"

import * as React from "react"
import { Slot } from "radix-ui"

import { useTrail, type Trailing } from "@brgv/thread/lib/trail"

// Echoes for anything that is moved about (lib/trail.ts): none at rest, outlines of it trailing on the side it
// comes from while it moves, merged into it once it stops. They are the brand's unless it is given its own, and a
// change to them shows the next time it moves.
function Trail({
  echoes,
  spacing,
  taper,
  blur,
  line,
  colour,
  settle,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & Trailing & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div"
  const trailed = useTrail(props.ref, {
    echoes,
    spacing,
    taper,
    blur,
    line,
    colour,
    settle,
  })
  return <Comp data-slot="trail" {...props} ref={trailed} />
}

export { Trail }
