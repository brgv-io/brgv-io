/* An element in progress's code, as a page runs it (W-036): one JavaScript module, as text, which exports draw. The
   element's page in the lab and the server's drawing page both load and run it through here, so a still an agent
   asks for shows what the page shows. */
import type { ColourOf, Drawn, Scene3D } from '@brgv/loom'
import type { Values } from './controls.ts'

/** How an element's code draws it: with the stage's three.js, from the controls' values. */
export type Draw = (scene: Scene3D, values: Values, colourOf: ColourOf) => Drawn

/** Loads an element's code: one JavaScript module, as text, which exports `draw`. */
export async function load(code: string): Promise<Draw> {
  const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
  try {
    const module = (await import(/* @vite-ignore */ url)) as { draw?: unknown }
    if (typeof module.draw !== 'function') throw new Error('The code exports no draw.')
    return module.draw as Draw
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** What a draw gave back, once it is what a page can show: the three.js object, and how to free what it made. */
export function held(drawn: Drawn): Drawn {
  if (!(drawn as { object?: { isObject3D?: boolean } } | undefined)?.object?.isObject3D || typeof drawn.dispose !== 'function') {
    throw new Error('draw must return { object, dispose }: the three.js object to show, and how to free what it made.')
  }
  return drawn
}

/** How many triangles a drawn thing is made of: every mesh under it, an instanced one once for each of its copies. */
export function trianglesOf(object: Drawn['object']): number {
  let triangles = 0
  object.traverse(each => {
    const mesh = each as { isMesh?: boolean; isInstancedMesh?: boolean; count?: number; geometry?: { index?: { count: number } | null; attributes?: { position?: { count: number } } } }
    if (!mesh.isMesh || !mesh.geometry) return
    const corners = mesh.geometry.index?.count ?? mesh.geometry.attributes?.position?.count ?? 0
    triangles += Math.floor(corners / 3) * (mesh.isInstancedMesh ? (mesh.count ?? 1) : 1)
  })
  return triangles
}
