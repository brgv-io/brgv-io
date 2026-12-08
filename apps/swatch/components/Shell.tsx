'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { WheelMenu } from '@brgv/thread/ui/wheel-menu'
import { Search } from '@/components/Search'
import { pathTo, treeOf } from '@/lib/tree'
import { PACKAGES } from '@/packages'

const TREE = treeOf(PACKAGES)

/** Marks a screen that covers the wheel menu, such as a loading screen: while one is in the page, the menu is hidden
 * and waits, and it arrives once the last has gone. Read from the page itself, so a screen drawn on the server holds
 * the menu before any of the page has hydrated. */
export const HOLDS_MENU = 'data-hold-menu'

/** Whether a screen in the page holds the menu, kept up to date. Until the frame has hydrated, it does. */
function useHeld() {
  const [held, setHeld] = useState(true)
  useEffect(() => {
    const look = () => setHeld(document.querySelector(`[${HOLDS_MENU}]`) !== null)
    look()
    const watcher = new MutationObserver(look)
    watcher.observe(document.body, { childList: true, subtree: true, attributeFilter: [HOLDS_MENU] })
    return () => watcher.disconnect()
  }, [])
  return held
}

/** The frame around every page: the page, thread's wheel menu lying over its left edge, and the search over every
 * item. The menu stays in place while pages change; `--bar` gives pages the room its bar covers. The frame clips
 * what reaches past the screen and cannot itself be scrolled, so nothing in it can push the page aside. A loading
 * screen holds the menu (`HOLDS_MENU`), so it arrives once the screen has gone. */
export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const selected = useMemo(() => pathTo(TREE, pathname), [pathname])
  const [searching, setSearching] = useState(false)
  const held = useHeld()
  return (
    <div className="wheel-room relative flex h-dvh overflow-clip">
      <a
        href="#main"
        className="sr-only z-30 rounded-(--control-radius) bg-background px-(--control-padding) py-2 type-body focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:ring-3 focus:ring-ring/50"
      >
        Skip to content
      </a>
      <WheelMenu tree={TREE} selected={selected} onGo={href => router.push(href)} link={Link} home="/" onSearch={() => setSearching(true)} held={held} />
      {/* Its own stacking layer, so nothing a page raises (a pinned frame) can stand over the menu. */}
      <div className="isolate min-h-0 min-w-0 flex-1">{children}</div>
      <Search tree={TREE} open={searching} onOpenChange={setSearching} />
    </div>
  )
}
