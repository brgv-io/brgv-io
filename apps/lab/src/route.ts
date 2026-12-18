/* Where the lab is, kept in the address's hash, so a reload, or the app opened again, comes back to the same page:
   #/ is the Gallery, #/elements its Elements tab, #/elements/tile the tile's own page, #/new a new world, and
   #/world/dunes/terrain/0 the first element in Dunes' Terrain, and #/world/dunes/plan its plan. Inside the
   control center the same addresses follow its base for the lab: #/world-lab/ is the Gallery, #/world-lab/new a new
   world (`host.ts`). */
import { useMemo, useSyncExternalStore } from 'react'
import { STEP_NAMES, type StepName } from '@brgv/world'
import { hostOf } from './host.ts'

export type Route =
  | { readonly page: 'gallery' }
  | { readonly page: 'elements' }
  | { readonly page: 'element'; readonly element: string }
  | { readonly page: 'new' }
  | { readonly page: 'world'; readonly world: string; readonly step?: StepName; readonly element?: number; readonly plan?: true }

/** Where the lab's part of the hash starts: "#/" when the lab is the whole page. */
const baseOf = () => hostOf()?.base ?? '#/'

/** A part of the hash as written, or as it came when it is not well-formed. */
const decoded = (part: string) => {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}

export function routeOf(hash: string, base = baseOf()): Route {
  // The base with no slash at its end, so "#/world-lab" opens the Gallery as "#/world-lab/" does.
  const start = base.replace(/\/$/, '')
  const rest = hash.startsWith(start) ? hash.slice(start.length).replace(/^\//, '') : ''
  const [page, world, step, element] = rest.split('/').map(decoded)
  if (page === 'new') return { page: 'new' }
  if (page === 'elements') return world ? { page: 'element', element: world } : { page: 'elements' }
  if (page === 'world' && world) {
    if (step === 'plan') return { page: 'world', world, plan: true }
    const known = STEP_NAMES.find(each => each === step)
    const at = known === 'terrain' && element && /^\d+$/.test(element) ? Number(element) : undefined
    return { page: 'world', world, ...(known ? { step: known } : {}), ...(at !== undefined ? { element: at } : {}) }
  }
  return { page: 'gallery' }
}

export function hashOf(route: Route, base = baseOf()): string {
  if (route.page === 'gallery') return base
  if (route.page === 'new') return `${base}new`
  if (route.page === 'elements') return `${base}elements`
  if (route.page === 'element') return `${base}elements/${encodeURIComponent(route.element)}`
  if (route.plan) return `${base}world/${encodeURIComponent(route.world)}/plan`
  return `${base}${['world', route.world, route.step, route.element].filter(part => part !== undefined).map(part => encodeURIComponent(String(part))).join('/')}`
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
