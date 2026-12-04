'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useMemo, useState, type ReactNode } from 'react'
import { WheelMenu } from '@brgv/thread/ui/wheel-menu'
import { Search } from '@/components/Search'
import { pathTo, treeOf } from '@/lib/tree'
import { PACKAGES } from '@/packages'

const TREE = treeOf(PACKAGES)

/** The frame around every page: the page, thread's wheel menu lying over its left edge, and the search over every
 * item. The menu stays in place while pages change; `--bar` gives pages the room its bar covers. The frame clips
 * what reaches past the screen and cannot itself be scrolled, so nothing in it can push the page aside. */
export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const selected = useMemo(() => pathTo(TREE, pathname), [pathname])
  const [searching, setSearching] = useState(false)
  return (
    <div className="wheel-room relative flex h-dvh overflow-clip">
      <a
        href="#main"
        className="sr-only z-30 rounded-(--control-radius) bg-background px-(--control-padding) py-2 type-body focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:ring-3 focus:ring-ring/50"
      >
        Skip to content
      </a>
      <WheelMenu tree={TREE} selected={selected} onGo={href => router.push(href)} link={Link} onSearch={() => setSearching(true)} />
      <div className="min-h-0 min-w-0 flex-1">{children}</div>
      <Search tree={TREE} open={searching} onOpenChange={setSearching} />
    </div>
  )
}
