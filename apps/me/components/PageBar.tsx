'use client'

import { useRef } from 'react'
import { ScrollBarOn } from '@brgv/thread/ui/scroll-area'
import '@brgv/thread/scroll-area.css'

/** The design system's scroll bar on the page itself: the browser keeps scrolling the page, and its own bar is hidden
 * for the brand's, which shows while the page scrolls, its thumb in the logo's blend trailing echoes, and closes up
 * once it stops. Laid out in `page.css` (`.page-bar`), since this page has no Tailwind for the bar's own classes. */
export function PageBar() {
  // Set while rendering, on the client: the bar reads it in its own effect, which runs before this one's would.
  const page = useRef<HTMLElement | null>(null)
  if (typeof document !== 'undefined') page.current = document.scrollingElement as HTMLElement | null
  return <ScrollBarOn scroller={page} className="page-bar" />
}
