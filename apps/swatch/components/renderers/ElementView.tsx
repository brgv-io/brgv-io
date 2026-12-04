'use client'
import { useEffect, useRef, useState } from 'react'
import { FIELD_OF_VIEW, describe, exposureFor, light, makeElement, openStage, threeQuarterView, type Element3D, type Stage } from '@brgv/loom'
import { colourOf } from '@brgv/thread'

const NO_3D = '3D can’t run in this browser.'

/** One element, filling the canvas area. The stage opens once; a changed element is redrawn on it. Every mount gets
 * its own canvas because a canvas cannot be handed to a second renderer. `?3d=off` forces the no-3D message. */
export function ElementView({ data }: { data: unknown }) {
  const element = data as Element3D
  const host = useRef<HTMLDivElement>(null)
  const [stage, setStage] = useState<Stage | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const box = host.current
    if (!box) return
    if (new URLSearchParams(window.location.search).get('3d') === 'off') {
      setFailed(true)
      return
    }
    const canvas = document.createElement('canvas')
    canvas.style.cssText = 'display:block;width:100%;height:100%'
    box.append(canvas)
    let unmounted = false
    let opened: Stage | null = null
    openStage(canvas, { background: colourOf('world-ground') })
      .then(s => {
        if (unmounted) return s.close()
        opened = s
        box.dataset.backend = s.backend
        setStage(s)
      })
      .catch((error: unknown) => {
        console.error(error)
        if (!unmounted) setFailed(true)
      })
    return () => {
      unmounted = true
      opened?.close()
      canvas.remove()
      delete box.dataset.backend
    }
  }, [])

  useEffect(() => {
    if (!stage) return
    const drawn = makeElement(stage, element, colourOf)
    stage.scene.add(drawn.object)
    const removeLight = light(stage, exposureFor(stage, colourOf(element.surface.colour)))
    const view = threeQuarterView(element, FIELD_OF_VIEW)
    stage.look(view.from, view.at)
    return () => {
      removeLight()
      drawn.dispose()
    }
  }, [stage, element])

  return (
    <div className="absolute inset-0" style={{ background: colourOf('world-ground') }}>
      <div ref={host} role="img" aria-label={`${element.name}: ${describe(element)}`} hidden={failed} className="absolute inset-0" />
      {failed && <p className="absolute inset-0 grid place-items-center p-4 text-center type-body text-foreground">{NO_3D}</p>}
    </div>
  )
}
