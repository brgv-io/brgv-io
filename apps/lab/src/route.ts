/* Where the lab is, kept in the address's hash, so a reload, or the app opened again, comes back to the same page:
   #/ is the Gallery, #/new a new world, and #/world/dunes/terrain/0 the first element in Dunes' Terrain. */
import { useMemo, useSyncExternalStore } from 'react'
import { STEP_NAMES, type StepName } from '@brgv/world'

export type Route =
  | { readonly page: 'gallery' }
  | { readonly page: 'new' }
  | { readonly page: 'world'; readonly world: string; readonly step?: StepName; readonly element?: number }

/** A part of the hash as written, or as it came when it is not well-formed. */
const decoded = (part: string) => {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}

export function routeOf(hash: string): Route {
  const [page, world, step, element] = hash.replace(/^#\/?/, '').split('/').map(decoded)
  if (page === 'new') return { page: 'new' }
  if (page === 'world' && world) {
    const known = STEP_NAMES.find(each => each === step)
    const at = known === 'terrain' && element && /^\d+$/.test(element) ? Number(element) : undefined
    return { page: 'world', world, ...(known ? { step: known } : {}), ...(at !== undefined ? { element: at } : {}) }
  }
  return { page: 'gallery' }
}

export function hashOf(route: Route): string {
  if (route.page === 'gallery') return '#/'
  if (route.page === 'new') return '#/new'
  return `#/${['world', route.world, route.step, route.element].filter(part => part !== undefined).map(part => encodeURIComponent(String(part))).join('/')}`
}

export const go = (route: Route) => void (location.hash = hashOf(route))

const subscribe = (changed: () => void) => {
  addEventListener('hashchange', changed)
  return () => removeEventListener('hashchange', changed)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => location.hash)
  return useMemo(() => routeOf(hash), [hash])
}
