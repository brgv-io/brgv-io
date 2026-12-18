/* Elements in progress, as the lab sees them (W-036): the ones agents have registered on brgv.io's server, and one
   element's latest code and controls. The lab asks again every little while it is in sight, so a card shows when an
   element is registered and its page follows the agent as it builds, with no reload. A server that does not know
   elements in progress yet is asked once and then left alone. */
import { useEffect, useState } from 'react'
import { list, show, type ElementControls, type ElementInProgress } from '@brgv/api/elements'
import { call, isUnreachable } from '../server/index.ts'
import { load, type Draw } from './code.ts'

/** How often the gallery asks for the list again, and an element's page for its build, in ms. */
const LIST_EVERY = 3000
const BUILD_EVERY = 1000

export type { Draw }

/** One build of an element: its code, loaded, and the controls that came with it. They go together. */
export interface Build {
  readonly number: number
  readonly draw: Draw
  readonly controls: ElementControls
}

/** Runs `ask` now, every `every` ms while the lab is in sight, and when it comes back into sight, until `ask` says
 * it is done (true). One asking at a time. */
export function asking(ask: () => Promise<boolean | void>, every: number): () => void {
  let busy = false
  let done = false
  const tick = async () => {
    if (busy || done || document.visibilityState !== 'visible') return
    busy = true
    try {
      if (await ask()) stop()
    } finally {
      busy = false
    }
  }
  const timer = setInterval(tick, every)
  const stop = () => {
    done = true
    clearInterval(timer)
    removeEventListener('focus', tick)
    document.removeEventListener('visibilitychange', tick)
  }
  addEventListener('focus', tick)
  document.addEventListener('visibilitychange', tick)
  void tick()
  return stop
}

const alike = (a: readonly ElementInProgress[], b: readonly ElementInProgress[]) => a.length === b.length && a.every((each, i) => each.id === b[i]!.id && each.changedAt === b[i]!.changedAt)

/** The elements in progress, the one registered first first. Empty until the server answers, and while it cannot be
 * reached or does not know them. */
export function useInProgress(): readonly ElementInProgress[] {
  const [elements, setElements] = useState<readonly ElementInProgress[]>([])
  useEffect(() => {
    let gone = false
    const stop = asking(async () => {
      const answer = await call(list, {})
      if (gone) return true
      if (answer.ok) setElements(was => (alike(was, answer.elements) ? was : answer.elements))
      // A server that refuses the list does not know elements in progress: it is not asked again.
      return !answer.ok && !isUnreachable(answer)
    }, LIST_EVERY)
    return () => {
      gone = true
      stop()
    }
  }, [])
  return elements
}

/** An element's page, as far as the server has told it: not yet; that there is no such element; that the server
 * cannot be reached; or the element, with its latest build that loaded (none until code is sent), and why the newest
 * code did not load, when it did not. */
export type Building =
  | { readonly state: 'loading' }
  | { readonly state: 'missing' }
  | { readonly state: 'unreachable' }
  | { readonly state: 'shown'; readonly element: ElementInProgress; readonly build: Build | null; readonly problem: string | null }

/** One element in progress, followed as it is built: asked for every second, and its code loaded again when its
 * build has gone up. */
export function useBuilding(id: string): Building {
  const [building, setBuilding] = useState<Building>({ state: 'loading' })
  useEffect(() => {
    let gone = false
    let loaded: number | null = null
    let build: Build | null = null
    setBuilding({ state: 'loading' })
    const stop = asking(async () => {
      const listed = await call(list, {})
      if (gone) return true
      if (!listed.ok) {
        if (loaded === null) setBuilding({ state: isUnreachable(listed) ? 'unreachable' : 'missing' })
        return !isUnreachable(listed)
      }
      const found = listed.elements.find(each => each.id === id)
      if (!found) return void (loaded === null && setBuilding({ state: 'missing' }))
      if (found.build === loaded) return
      const shown = await call(show, { element: id })
      if (gone) return true
      if (!shown.ok) return
      let problem: string | null = null
      if (shown.code) {
        try {
          build = { number: shown.element.build, draw: await load(shown.code), controls: shown.controls }
        } catch (error) {
          console.error(error)
          problem = error instanceof Error ? error.message : String(error)
        }
        if (gone) return true
      }
      loaded = shown.element.build
      setBuilding({ state: 'shown', element: shown.element, build, problem })
    }, BUILD_EVERY)
    return () => {
      gone = true
      stop()
    }
  }, [id])
  return building
}
