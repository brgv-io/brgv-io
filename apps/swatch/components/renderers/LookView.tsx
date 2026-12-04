'use client'
import Link from 'next/link'
import type { LookData } from '@brgv/logo/package'
import { Logo } from '@brgv/logo/react'
import { Button } from '@brgv/thread/ui/button'
import { store } from '@/components/logo-lab/store'

/** One of the kit's looks, drawn live by the logo engine with its own motion and its reactions to the pointer, and a way
 * into the logo lab with it. */
export function LookView({ data }: { data: unknown }) {
  const { look, settings } = data as LookData
  return (
    <div className="relative grid h-full grid-rows-[minmax(0,1fr)] bg-background p-8 pb-20 sm:pb-8">
      <Logo look={look as never} settings={settings} className="h-full w-full" />
      <Button asChild variant="outline" size="sm" className="absolute right-4 bottom-4">
        <Link href="/logo-lab" onClick={() => store.set('current', settings)}>Open in the logo lab</Link>
      </Button>
    </div>
  )
}
