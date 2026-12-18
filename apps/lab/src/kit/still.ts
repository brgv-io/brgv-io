/* A still of one of the kit's elements, for its card in the gallery: the element alone, from the front left and above,
   drawn by loom as the frame draws it, in the family it starts in, once, on a stage of its own off the screen, and kept as a picture for the rest of
   the session. The gallery shows pictures, never live 3D, so a page of cards costs nothing to keep open. */
import { useEffect, useState } from 'react'
import { FIELD_OF_VIEW, LIGHT, THREE_QUARTER, dress, light, makeElement, openStage, viewAt, type Element3D } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import { STARTS_IN } from './family.ts'

/** The still's size in pixels: the card's picture is 16 to 10. */
const STILL = { width: 800, height: 500 } as const
/** Frames drawn before the picture is taken, while the drawing's shaders are made. */
const WARM = 3

const frame = () => new Promise<number>(done => requestAnimationFrame(done))

const taken = new Map<string, Promise<string | null>>()
/** One still at a time: each opens a stage of its own. */
let queue: Promise<unknown> = Promise.resolve()

async function take(element: Element3D): Promise<string | null> {
  const box = document.createElement('div')
  box.setAttribute('aria-hidden', 'true')
  Object.assign(box.style, { position: 'fixed', left: '-100000px', top: '0', width: `${STILL.width}px`, height: `${STILL.height}px`, pointerEvents: 'none' })
  const canvas = document.createElement('canvas')
  Object.assign(canvas.style, { display: 'block', width: '100%', height: '100%' })
  box.append(canvas)
  document.body.append(box)
  try {
    const stage = await openStage(canvas, { background: colourOf('world-ground') })
    try {
      const drawn = makeElement(stage, element, colourOf)
      stage.scene.add(drawn.object)
      const dressed = dress(stage, drawn.object, STARTS_IN, colourOf)
      const removeLight = light(stage, 1, LIGHT.bounce)
      const view = viewAt(element, FIELD_OF_VIEW, THREE_QUARTER)
      stage.look(view.from, view.at)
      // The picture is copied in the frame it was drawn in, while the canvas still holds it.
      const copy = document.createElement('canvas')
      Object.assign(copy, { width: STILL.width, height: STILL.height })
      for (let i = 0; i <= WARM; i++) {
        stage.render()
        await frame()
      }
      copy.getContext('2d')?.drawImage(canvas, 0, 0, STILL.width, STILL.height)
      removeLight()
      dressed.undress()
      drawn.dispose()
      // A copy that came out empty means this engine would not hand over what the stage drew.
      const pixels = copy.getContext('2d')?.getImageData(0, 0, STILL.width, STILL.height).data
      if (!pixels || !pixels.some((value, i) => i % 4 === 3 && value > 0)) return null
      const blob = await new Promise<Blob | null>(done => copy.toBlob(done, 'image/png'))
      return blob ? URL.createObjectURL(blob) : null
    } finally {
      stage.close()
    }
  } catch (error) {
    console.error(error)
    return null
  } finally {
    box.remove()
  }
}

/** The still of an element, as an address a picture can show; null when this device could not draw it. */
export function stillOf(element: Element3D): Promise<string | null> {
  let still = taken.get(element.id)
  if (!still) {
    still = queue.then(() => take(element))
    queue = still
    taken.set(element.id, still)
  }
  return still
}

/** An element's still: undefined while it is being drawn, null when it could not be. */
export function useStill(element: Element3D): string | null | undefined {
  const [url, setUrl] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    let gone = false
    setUrl(undefined)
    stillOf(element).then(still => void (gone || setUrl(still)))
    return () => void (gone = true)
  }, [element])
  return url
}
