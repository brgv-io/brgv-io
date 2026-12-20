/* Made elements, as the lab sees them (W-047): the ones Bhargav approved a build of on the server, each with the build
   that is made. The list is asked for again every little while the lab is in sight, as the elements in progress are,
   so an approval shows in the gallery by itself. A made element's approved build is loaded once for each approval,
   and drawn from at its controls' starting values. A server built before made elements has none: it is asked once
   and then left alone. Approving is here too: his yes, sent with the number of the build the page drew for him. */
import { useCallback, useEffect, useState } from 'react'
import { approve, approved, made, type ElementControls, type ElementMade } from '@brgv/api/elements'
import type { Drawn, Scene3D } from '@brgv/loom'
import { colourOf } from '@brgv/thread'
import { call, isUnreachable } from '../server/index.ts'
import { load, type Draw } from './code.ts'
import { fieldsOf, valuesFor } from './controls.ts'
import { asking } from './in-progress.ts'

/** How often the list of made elements is asked for again, in ms. */
const MADE_EVERY = 3000

const alike = (a: readonly ElementMade[], b: readonly ElementMade[]) => a.length === b.length && a.every((each, i) => each.id === b[i]!.id && each.build === b[i]!.build && each.name === b[i]!.name && each.says === b[i]!.says)

/** The made elements by id, and a way to put one in at once, as an approval answers it. Empty until the server
 * answers, and while it cannot be reached or does not know made elements. */
export function useMade(): { readonly made: ReadonlyMap<string, ElementMade>; readonly put: (one: ElementMade) => void } {
  const [list, setList] = useState<readonly ElementMade[]>([])
  useEffect(() => {
    let gone = false
    const stop = asking(async () => {
      const answer = await call(made, {})
      if (gone) return true
      if (answer.ok) setList(was => (alike(was, answer.made) ? was : answer.made))
      // A server that refuses the list does not know made elements: it is not asked again.
      return !answer.ok && !isUnreachable(answer)
    }, MADE_EVERY)
    return () => {
      gone = true
      stop()
    }
  }, [])
  const put = useCallback((one: ElementMade) => setList(was => (was.some(each => each.id === one.id) ? was.map(each => (each.id === one.id ? one : each)) : [...was, one])), [])
  return { made: new Map(list.map(each => [each.id, each])), put }
}

/** A made element's approved build, loaded: its draw, and the controls that came with it. */
export interface MadeBuild {
  readonly made: ElementMade
  readonly draw: Draw
  readonly controls: ElementControls
}

/** How a made element is drawn where it stands, in a still or a world's plan: its approved build, with every control
 * at the value it starts at. */
export const drawMade = (build: MadeBuild) => (scene: Scene3D): Drawn => build.draw(scene, valuesFor(fieldsOf(build.controls), {}), colourOf)

const builds = new Map<string, Promise<MadeBuild | null>>()

/** The approved build of a made element, loaded once for each approval; null when it cannot be had or loaded. */
export function madeBuildOf(made: ElementMade): Promise<MadeBuild | null> {
  const key = `${made.id}@${made.build}`
  let build = builds.get(key)
  if (!build) {
    build = (async () => {
      const answer = await call(approved, { element: made.id })
      if (!answer.ok) return null
      try {
        return { made: answer.made, draw: await load(answer.code), controls: answer.controls }
      } catch (error) {
        console.error(error)
        return null
      }
    })()
    builds.set(key, build)
    // One that could not be had is asked for again next time.
    void build.then(got => got || builds.delete(key))
  }
  return build
}

/** A made element's approved build: undefined while it loads, null when it cannot be had. */
export function useMadeBuild(made: ElementMade | undefined): MadeBuild | null | undefined {
  const [build, setBuild] = useState<MadeBuild | null | undefined>(undefined)
  useEffect(() => {
    if (!made) return void setBuild(undefined)
    let gone = false
    setBuild(undefined)
    madeBuildOf(made).then(got => void (gone || setBuild(got)))
    return () => void (gone = true)
    // A new answer of the list is a new object for the same approval: only another approval loads again.
  }, [made?.id, made?.build])
  return build
}

/** Approves a build of an element: answers with the made element, or why not, a sentence each. */
export async function approveBuild(element: string, build: number): Promise<{ readonly ok: true; readonly made: ElementMade } | { readonly ok: false; readonly problems: readonly string[] }> {
  const answer = await call(approve, { element, build })
  return answer.ok ? { ok: true, made: answer.made } : { ok: false, problems: answer.problems }
}
