/* An element's saved versions, as its page shows them: the element at one set of control values, in one look, under
   a name. They are kept on brgv.io's server, so every device sees the same ones and an agent can draw one by name.
   The page asks for them when it opens and after each change it makes. A saved version holds values only: the page
   holds them to the element's controls as they are now. */
import { useCallback, useEffect, useState } from 'react'
import { save, saved, unsave, type ElementSaved } from '@brgv/api/elements'
import type { FamilyLook } from '@brgv/loom'
import { call } from '../server/index.ts'
import type { Values } from './controls.ts'

export { settingOf, shownOf } from './shown.ts'

export type { ElementSaved }

/** An element's saved versions: null until the server answers, and while it cannot be asked. `save` and `remove`
 * answer with why they could not, in sentences, or null when they did. */
export function useSaved(element: string) {
  const [versions, setVersions] = useState<readonly ElementSaved[] | null>(null)
  useEffect(() => {
    let gone = false
    setVersions(null)
    const ask = async () => {
      const answer = await call(saved, { element })
      if (!gone && answer.ok) setVersions(answer.saved)
    }
    void ask()
    // Another device may have saved one since: asked again when the lab comes back into sight.
    const back = () => void (document.visibilityState === 'visible' && ask())
    document.addEventListener('visibilitychange', back)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', back)
    }
  }, [element])

  return {
    versions,
    save: useCallback(async (name: string, values: Values, look: FamilyLook): Promise<readonly string[] | null> => {
      const answer = await call(save, { element, name, values: { ...values }, look })
      if (!answer.ok) return answer.problems
      const listed = await call(saved, { element })
      setVersions(was => (listed.ok ? listed.saved : [...(was ?? []).filter(each => each.id !== answer.saved.id), answer.saved]))
      return null
    }, [element]),
    remove: useCallback(async (id: string): Promise<readonly string[] | null> => {
      const answer = await call(unsave, { element, saved: id })
      if (!answer.ok) return answer.problems
      setVersions(answer.saved)
      return null
    }, [element]),
  }
}
