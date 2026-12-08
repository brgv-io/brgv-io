'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { clean } from '@brgv/logo'
import type { Settings } from '@brgv/logo'
import type { LabData } from '@brgv/logo/package'
import { Logo } from '@brgv/logo/react'
import { Button } from '@brgv/thread/ui/button'
import { store } from '@/components/logo-lab/store'
import { useFrame } from '@/lib/frame'

/** The logo lab's way in: the look on its stage when it was last left, live, and the button that opens it. */
export function LabView({ data }: { data: unknown }) {
  const { href } = data as LabData
  const [look, setLook] = useState<Settings | null>(null)
  const { loop } = useFrame()
  useEffect(() => setLook(clean(store.get('current'))), [])
  return (
    <div className="grid h-full grid-rows-[minmax(0,1fr)_auto] gap-6 bg-background p-8">
      {look ? <Logo settings={look} motion={loop ? 'loop' : 'once'} className="h-full w-full" /> : <div />}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button asChild><Link href={href}>Open the logo lab</Link></Button>
        <p className="type-caption text-muted-foreground">The look on its stage when you last left it.</p>
      </div>
    </div>
  )
}
