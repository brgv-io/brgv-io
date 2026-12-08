'use client'
import Link from 'next/link'
import { useEffect, useRef } from 'react'
import { clean, surprise } from '@brgv/logo'
import type { LookData } from '@brgv/logo/package'
import { Logo } from '@brgv/logo/react'
import { Button } from '@brgv/thread/ui/button'
import { store } from '@/components/logo-lab/store'
import { useFrame } from '@/lib/frame'

/** One of the kit's looks, drawn live by the logo engine with its own motion and its reactions to the pointer. A new
 * seed for the frame draws a new look from it and hands it to the page, so the controls show it, and blends to it as
 * the logo lab does; Surprise me is the frame taking another seed. A change from the controls shows at once. With the
 * frame's loop off, its motion plays once and ends at rest. Open in the logo lab takes the look on. */
export function LookView({ data, set }: { data: unknown; set?: (data: unknown) => void }) {
  const { look, settings } = data as LookData
  const seeded = JSON.stringify(clean(surprise(settings.seed))) === JSON.stringify(settings)
  const { loop, seed, reseed } = useFrame()
  const blend = useRef(0)                                  // 500 for the one render after a new seed, as in the lab
  useEffect(() => { blend.current = 0 })
  // The look is its own until the frame's seed changes; from then on it is the one that seed draws.
  const drawn = useRef(seed)
  useEffect(() => {
    if (drawn.current === seed || !set) return
    drawn.current = seed
    blend.current = 500
    set({ look, settings: surprise(seed) })
  }, [seed, set, look])
  return (
    <div className="relative grid h-full grid-rows-[minmax(0,1fr)] bg-background p-8 pb-20">
      <Logo look={look as never} settings={settings} blend={blend.current} motion={loop ? 'loop' : 'once'} className="h-full w-full" />
      {seeded && <p className="absolute bottom-6 left-4 type-mono text-muted-foreground">Seed {settings.seed}</p>}
      <div className="absolute right-4 bottom-4 flex flex-wrap justify-end gap-2">
        {set && <Button size="sm" onClick={() => reseed()}>Surprise me</Button>}
        <Button asChild variant="outline" size="sm">
          <Link href="/logo-lab" onClick={() => store.set('current', settings)}>Open in the logo lab</Link>
        </Button>
      </div>
    </div>
  )
}
