"use client"

import * as React from "react"
import { Slot } from "radix-ui"

import { startCursor, type CursorLook } from "@brgv/thread/lib/cursor"

// brgv's cursor over everything inside it (lib/cursor.ts): a dot with a comet tail at rest, a blue I-beam over words,
// a blue ring around anything to press, and the system's own cursor over fields. Wrap a page, or one part of it; a
// change to its look shows at once. Its look is the settled one unless it is given its own.
function Cursor({
  dot,
  colour,
  overWhite,
  echoes,
  trail,
  drawn,
  length,
  taper,
  fade,
  echoColour,
  caret,
  caps,
  selection,
  ring,
  gap,
  line,
  shape,
  arrives,
  dotOnRing,
  press,
  asChild = false,
  ...props
}: React.ComponentProps<"div"> & CursorLook & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "div"
  const scope = React.useRef<HTMLDivElement>(null)
  const cursor = React.useRef<ReturnType<typeof startCursor>>(null)
  const look: CursorLook = { dot, colour, overWhite, echoes, trail, drawn, length, taper, fade, echoColour, caret, caps, selection, ring, gap, line, shape, arrives, dotOnRing, press }
  // Only what was given: a prop left out keeps the settled value.
  const given = Object.fromEntries(Object.entries(look).filter(([, value]) => value !== undefined)) as CursorLook
  const key = JSON.stringify(given)

  React.useEffect(() => {
    if (!scope.current) return
    cursor.current = startCursor(scope.current, given)
    return () => {
      cursor.current?.stop()
      cursor.current = null
    }
    // Started once; a new look is handed over below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  React.useEffect(() => {
    cursor.current?.set(given)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const outer = props.ref
  const ref = React.useCallback(
    (node: HTMLDivElement | null) => {
      scope.current = node
      if (typeof outer === "function") outer(node)
      else if (outer) outer.current = node
    },
    [outer],
  )
  return <Comp data-slot="cursor" {...props} ref={ref} />
}

export { Cursor }
