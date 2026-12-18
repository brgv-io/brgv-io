"use client"

import * as React from "react"
import { Slot } from "radix-ui"

import { useTrail, type Trailing } from "@brgv/thread/lib/trail"

// The smear of anything that is moved about (lib/trail.ts): none at rest, a streak in its colour on the side it
// comes from while it moves, drawn in a moment after it stops. It is the brand's unless it is given its own, and a
// change to it shows the next time it moves.
function Trail({
  length,
  strength,
  taper,
  colour,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & Trailing & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div"
  const trailed = useTrail(props.ref, {
    length,
    strength,
    taper,
    colour,
  })
  return <Comp data-slot="trail" {...props} ref={trailed} />
}

export { Trail }
