import * as React from "react"
import { cn } from "cn"

/** A card of smooth metal in one of three shapes. At rest its edge is the metal's own; hovered, or focused (itself or
 * anything inside it), the edge turns to the logo's blend running round it, with a soft glow of it
 * (`metal-card.css`). The card takes no focus of its own: give it `tabIndex={0}` when it is one thing to reach, or
 * put a link or button inside it. */
function MetalCard({
  className,
  shape = "portrait",
  turn = 2400,
  line = 1.5,
  glow = true,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  shape?: "square" | "portrait" | "landscape"
  turn?: number
  line?: number
  glow?: boolean
}) {
  return (
    <div
      data-slot="metal-card"
      data-shape={shape}
      data-glow={glow ? "on" : "off"}
      className={cn("metal-card", className)}
      style={{ "--metal-turn": `${turn}ms`, "--metal-line": `${line}px`, ...style } as React.CSSProperties}
      {...props}
    >
      <div data-slot="metal-card-face" className="metal-card-face">
        {children}
      </div>
    </div>
  )
}

export { MetalCard }
