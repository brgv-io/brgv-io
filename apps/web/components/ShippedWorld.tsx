'use client'
/* One shipped world version, drawn: what a world's unlisted page shows (app/worlds/[world]/page.tsx). It draws with
   @brgv/world/draw and motifs' library on loom's stage, the code the lab and brgv.io's still renderer draw with, seen
   across its land from the side it asks to be seen from. It has no controls. Where 3D can't run, it says so. */
import { useEffect, useRef, useState } from 'react'
import { openStage, type Stage } from '@brgv/loom'
import { LIBRARY } from '@brgv/motifs'
import { colourOf } from '@brgv/thread'
import type { WorldRecord } from '@brgv/world'
import { drawWorld, type DrawnWorld } from '@brgv/world/draw'

export function ShippedWorld({ record }: { record: WorldRecord }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [state, setState] = useState<'drawing' | 'drawn' | 'failed'>('drawing')

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    let stage: Stage | undefined
    let world: DrawnWorld | undefined
    let gone = false
    void (async () => {
      try {
        stage = await openStage(element, { background: colourOf('world-ground') })
        if (gone) return stage.close()
        const drew = await drawWorld(stage, record, LIBRARY, { colourOf })
        if (!drew.ok) return setState('failed')
        if (gone) return drew.world.dispose()
        world = drew.world
        stage.render()
        setState('drawn')
      } catch {
        if (!gone) setState('failed')
      }
    })()
    return () => {
      gone = true
      world?.dispose()
      stage?.close()
    }
  }, [record])

  return (
    <div className="shipped-stage" data-state={state}>
      <canvas ref={canvas} className="shipped-canvas" aria-hidden="true" />
      {state === 'failed' && <p className="shipped-note">3D can&apos;t run in this browser.</p>}
    </div>
  )
}
