'use client'
import Link from 'next/link'
import { clean, surprise } from '@brgv/logo'
import type { LookData } from '@brgv/logo/package'
import { Logo } from '@brgv/logo/react'
import { Button } from '@brgv/thread/ui/button'
import { store } from '@/components/logo-lab/store'

/** One of the kit's looks, drawn live by the logo engine with its own motion and its reactions to the pointer. Surprise me
 * draws a new look from a seed and hands it to the page, so the controls show it; Open in the logo lab takes the look on. */
export function LookView({ data, set }: { data: unknown; set?: (data: unknown) => void }) {
  const { look, settings } = data as LookData
  const seeded = JSON.stringify(clean(surprise(settings.seed))) === JSON.stringify(settings)
  return (
    <div className="relative grid h-full grid-rows-[minmax(0,1fr)] bg-background p-8 pb-20">
      <Logo look={look as never} settings={settings} className="h-full w-full" />
      {seeded && <p className="absolute bottom-6 left-4 type-mono text-muted-foreground">Seed {settings.seed}</p>}
      <div className="absolute right-4 bottom-4 flex flex-wrap justify-end gap-2">
        {set && <Button size="sm" onClick={() => set({ look, settings: surprise(1 + Math.floor(Math.random() * 999999)) })}>Surprise me</Button>}
        <Button asChild variant="outline" size="sm">
          <Link href="/logo-lab" onClick={() => store.set('current', settings)}>Open in the logo lab</Link>
        </Button>
      </div>
    </div>
  )
}
