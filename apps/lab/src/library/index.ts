/* The library the lab builds with: the element versions it can place, check and draw, which are motifs' own. This is
   the one place the lab takes them from. */
import { LIBRARY } from '@brgv/motifs'
import { find, isPruned, versionsOf, type ElementVersion, type Placed } from '@brgv/world'

export { LIBRARY }

/** The version a placed element names, when the library holds it whole. */
export function versionOf(placed: Placed): ElementVersion | undefined {
  const version = find(LIBRARY, placed.element, placed.version)
  return version && !isPruned(version) ? version : undefined
}

/** What "+ Add element" offers: each element's latest whole version that can go in Terrain, by name. */
export function addable(): ElementVersion[] {
  const ids = [...new Set(LIBRARY.map(each => each.id))]
  return ids
    .map(id => versionsOf(LIBRARY, id).filter((each): each is ElementVersion => !isPruned(each)).at(-1))
    .filter((each): each is ElementVersion => !!each && each.places.includes('terrain'))
    .sort((a, b) => a.name.localeCompare(b.name))
}
