/* Which saved version an element's page shows (see saved.ts): what a saved version sets the page to, held to the
   element's controls and to the families as they are now, and which one the page's own values are. */
import type { ElementSaved } from '@brgv/api/elements'
import type { Field } from '@brgv/item'
import { familyLook, type FamilyLook } from '@brgv/loom'
import { valuesFor, type Values } from './controls.ts'

/** What a saved version sets the page to: a value for every control the element has now, and its look, held to the
 * family as it is now. */
export function settingOf(fields: readonly Field[], version: ElementSaved): { readonly values: Values; readonly look: FamilyLook | null } {
  const held = familyLook(version.look)
  return { values: valuesFor(fields, version.values), look: held.ok ? held.look : null }
}

const same = (a: Readonly<Record<string, unknown>>, b: Readonly<Record<string, unknown>>) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(key => a[key] === b[key])

/** The saved version the page shows now: the first whose values and look are the page's own. None when a control has
 * been moved since. So the name shown always matches what the frame draws. */
export function shownOf(versions: readonly ElementSaved[], fields: readonly Field[], values: Values, look: FamilyLook): ElementSaved | undefined {
  return versions.find(each => {
    const setting = settingOf(fields, each)
    return setting.look !== null && setting.look.family === look.family && same(setting.look.values, look.values) && same(setting.values, values)
  })
}
